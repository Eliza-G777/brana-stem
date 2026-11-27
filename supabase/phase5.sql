-- =====================================================================
-- Brana STEM — Phase 5: teacher sign-up with approval, ratings, likes, class leaderboard
-- Run AFTER phase4.sql (or just run ALL_IN_ONE.sql). Safe to run again.
-- =====================================================================

-- ---------- Teachers who signed up wait for approval ('pending') ----------
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('student','teacher','admin','pending'));

-- The school teacher code: a teacher who signs up with it is approved at once.
-- Only the admin can read it (it is hidden from everyone else).
insert into public.app_settings (key, value)
values ('teacher_code', jsonb_build_object('enabled', true, 'code', upper(substr(md5(gen_random_uuid()::text), 1, 8))))
on conflict (key) do nothing;
drop policy if exists "settings read" on public.app_settings;
create policy "settings read" on public.app_settings for select
  using (key = 'about' or (auth.uid() is not null and (key <> 'teacher_code' or public.is_admin())));

-- A teacher waiting for approval cannot join classes yet
create or replace function public.join_class(p_code text) returns public.classes
language plpgsql security definer set search_path = public as $$
declare c classes;
begin
  if auth.uid() is null then raise exception 'Please log in'; end if;
  if (select role from profiles where id = auth.uid()) = 'pending' then raise exception 'Your teacher account is waiting for the admin to approve it.'; end if;
  select * into c from classes where code = upper(trim(p_code)) and not archived;
  if c.id is null then raise exception 'No class has that code. Check it with your teacher.'; end if;
  insert into class_members (class_id, user_id, role) values (c.id, auth.uid(), case when is_staff() then 'teacher' else 'student' end) on conflict do nothing;
  return c;
end $$;

-- ---------- Likes on class posts ----------
create table if not exists public.post_likes (
  post_id    uuid not null references public.class_posts on delete cascade,
  user_id    uuid not null references public.profiles on delete cascade default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
alter table public.post_likes enable row level security;
drop policy if exists "likes read" on public.post_likes;
create policy "likes read" on public.post_likes for select
  using (public.is_staff() or exists (select 1 from class_posts p where p.id = post_id and public.is_class_member(p.class_id)));
drop policy if exists "likes add" on public.post_likes;
create policy "likes add" on public.post_likes for insert
  with check (user_id = auth.uid() and (public.is_staff() or exists (select 1 from class_posts p where p.id = post_id and public.is_class_member(p.class_id))));
drop policy if exists "likes remove" on public.post_likes;
create policy "likes remove" on public.post_likes for delete using (user_id = auth.uid());

-- ---------- Star ratings (1–5) for classes, labs and courses ----------
create table if not exists public.ratings (
  id          uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('class','lab','course')),
  target_id   text not null,
  user_id     uuid not null references public.profiles on delete cascade default auth.uid(),
  stars       int  not null check (stars between 1 and 5),
  comment     text not null default '' check (length(comment) <= 1000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (target_type, target_id, user_id)
);
create index if not exists ratings_target on public.ratings (target_type, target_id);
alter table public.ratings enable row level security;
-- people see their own ratings; teachers see all (with comments). Writing goes through rate().
drop policy if exists "ratings read" on public.ratings;
create policy "ratings read" on public.ratings for select using (user_id = auth.uid() or public.is_staff());
drop policy if exists "ratings remove" on public.ratings;
create policy "ratings remove" on public.ratings for delete using (user_id = auth.uid() or public.is_admin());

create or replace function public.rate(p_type text, p_target text, p_stars int, p_comment text default '') returns public.ratings
language plpgsql security definer set search_path = public as $$
declare me profiles; r ratings;
begin
  select * into me from profiles where id = auth.uid();
  if me.id is null then raise exception 'Please log in to rate'; end if;
  if me.role = 'pending' then raise exception 'Your account is waiting for approval'; end if;
  if p_stars is null or p_stars < 1 or p_stars > 5 then raise exception 'Choose 1 to 5 stars'; end if;
  if p_type = 'class' then
    if not exists (select 1 from class_members where class_id::text = p_target and user_id = me.id and role = 'student') then
      raise exception 'Only students in this class can rate it';
    end if;
  elsif p_type = 'lab' then
    if not exists (select 1 from labs where id = p_target) then raise exception 'Unknown lab'; end if;
  elsif p_type = 'course' then
    if not exists (select 1 from courses where id::text = p_target and (published or is_staff())) then raise exception 'Unknown course'; end if;
  else raise exception 'Unknown rating type';
  end if;
  insert into ratings (target_type, target_id, user_id, stars, comment)
  values (p_type, p_target, me.id, p_stars, left(coalesce(trim(p_comment), ''), 1000))
  on conflict (target_type, target_id, user_id) do update set stars = excluded.stars, comment = excluded.comment, updated_at = now()
  returning * into r;
  return r;
end $$;

-- Average stars for many items at once (no names, so anyone logged in may read it)
create or replace function public.rating_summary(p_type text, p_ids text[] default null)
returns table (target_id text, average numeric, total int, mine int)
language sql stable security definer set search_path = public as $$
  select r.target_id, round(avg(r.stars)::numeric, 1), count(*)::int,
         max(case when r.user_id = auth.uid() then r.stars end)::int
  from ratings r
  where auth.uid() is not null and r.target_type = p_type and (p_ids is null or r.target_id = any (p_ids))
  group by r.target_id
$$;

-- Who said what (teachers only)
create or replace function public.rating_details(p_type text, p_target text)
returns table (full_name text, grade text, stars int, comment text, updated_at timestamptz)
language sql stable security definer set search_path = public as $$
  select p.full_name, p.grade, r.stars, r.comment, r.updated_at
  from ratings r join profiles p on p.id = r.user_id
  where is_staff() and r.target_type = p_type and r.target_id = p_target
  order by r.updated_at desc
$$;

-- ---------- Class leaderboard ----------
alter table public.classes add column if not exists leaderboard boolean not null default true;

-- Points: each completed lab 10, each exam passed 20, each certificate 30, each lesson finished 5.
create or replace function public.class_leaderboard(p_class uuid)
returns table (user_id uuid, full_name text, labs int, exams int, certificates int, lessons int, points int)
language sql stable security definer set search_path = public as $$
  with allowed as (
    select 1 from classes c
    where c.id = p_class and (is_staff() or (is_class_member(p_class) and c.leaderboard))
  ), kids as (
    select m.user_id, p.full_name from class_members m join profiles p on p.id = m.user_id
    where m.class_id = p_class and m.role = 'student' and exists (select 1 from allowed)
  ), s as (
    select k.user_id, k.full_name,
      (select count(*) from lab_progress lp where lp.user_id = k.user_id and lp.completed)::int as labs,
      (select count(distinct a.exam_id) from attempts a where a.user_id = k.user_id and a.passed)::int as exams,
      (select count(*) from certificates ce where ce.user_id = k.user_id)::int as certificates,
      (select count(*) from lesson_progress l where l.user_id = k.user_id)::int as lessons
    from kids k
  )
  select user_id, full_name, labs, exams, certificates, lessons,
         labs * 10 + exams * 20 + certificates * 30 + lessons * 5 as points
  from s order by points desc, full_name
$$;

-- ---------- Permissions for the new tables ----------
grant select, insert, update, delete on public.post_likes, public.ratings to anon, authenticated, service_role;
grant execute on function public.rate(text, text, int, text), public.rating_summary(text, text[]), public.rating_details(text, text), public.class_leaderboard(uuid) to authenticated, service_role;
notify pgrst, 'reload schema';
