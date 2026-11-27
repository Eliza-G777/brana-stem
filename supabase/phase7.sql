-- =====================================================================
-- Brana STEM — Phase 7: Site & Branding, Lab Reports, Teacher Challenges, badges, gradebook, blog,
-- bulk student import support. Run AFTER phase6.sql (or just run ALL_IN_ONE.sql). Safe to run again:
-- it only adds tables, columns and functions; no existing data is changed or removed.
-- =====================================================================

-- ---------- Site & Branding (Admin → Site & Branding) ----------
-- Everyone, even visitors who are not logged in, may read the branding so the right name shows at once.
insert into public.app_settings (key, value) values ('brand', '{}'::jsonb) on conflict (key) do nothing;
drop policy if exists "settings read" on public.app_settings;
create policy "settings read" on public.app_settings for select
  using (key in ('about', 'brand') or (auth.uid() is not null and (key <> 'teacher_code' or public.is_admin())));

-- ---------- New labs ----------
insert into public.labs (id, subject_id, kind, title, level, blurb, position, branch) values
  ('optics-bench',      'physics', 'builtin', 'Ray optics bench: lenses, mirrors and prisms', 'Grade 10–12', 'Move an object in front of lenses and mirrors and watch the rays find the image. Split white light with a prism, and find the critical angle where light is totally reflected.', 12, 'Waves and optics'),
  ('genetics-lab',      'biology', 'builtin', 'Genetics: DNA to protein and Punnett squares', 'Grade 10–12', 'Transcribe DNA into mRNA, translate it into a protein, and see what different mutations do. Then cross parents in Punnett squares with up to three traits and test the ratios by breeding.', 1, 'Genetics'),
  ('advanced-calculus', 'math',    'builtin', 'Advanced calculus: integrals, series and slope fields', 'Grade 12+', 'Find areas under curves and spin them into solids (volume of revolution). Watch polynomials wrap around sin x, cos x and eˣ term by term. Draw slope fields and trace solutions to differential equations.', 2, 'Calculus'),
  ('applied-math',      'math',    'builtin', 'Applied maths: 3D shapes, chance and vectors', 'Grade 9–12', '3D Geometry & Surface Area Explorer (unfold solids into nets), Probability & Statistics Sandbox (dice, coins, live distributions and line fitting), and Vectors & Trigonometry Visualizer (forces and waves).', 3, 'Modelling')
on conflict (id) do nothing;
update public.labs set blurb = 'Build chains and rings (cyclohexane), alkenes, alkynes, alcohols and carboxylic acids, with branches and halogens. Get the IUPAC name, formula and mass, then brainstorm reactions, balanced for you.'
  where id = 'molecule-studio' and blurb like 'Build alkanes, alkenes and alkynes%';

-- ---------- Sign in with Google ----------
-- Accounts made by this website (class-code sign-up, teachers adding students, the setup page) carry app_metadata.brana = true,
-- which only the server can set. Anyone else who signs themselves up (Google, or the Supabase sign-up API) starts as 'pending'
-- until they enter a class code (→ student), the teacher code (→ teacher), or the admin approves them.
alter table public.profiles add column if not exists via text not null default '';
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare base text; uname text; n int := 1; prov text := coalesce(new.raw_app_meta_data->>'provider', 'email');
begin
  base := lower(coalesce(nullif(new.raw_user_meta_data->>'username', ''), split_part(coalesce(new.email, ''), '@', 1)));
  base := regexp_replace(base, '[^a-z0-9._-]', '', 'g');
  if length(base) < 3 then base := 'user' || base; end if;
  base := left(base, 30); uname := base;
  while exists (select 1 from profiles where username = uname) loop n := n + 1; uname := base || n; end loop;
  insert into profiles (id, username, full_name, grade, role, via)
  values (
    new.id, uname,
    left(coalesce(nullif(new.raw_user_meta_data->>'full_name', ''), nullif(new.raw_user_meta_data->>'name', ''), uname), 80),
    coalesce(new.raw_user_meta_data->>'grade', ''),
    case when not exists (select 1 from profiles where role = 'admin') then 'admin'
         when coalesce(new.raw_app_meta_data->>'brana', '') = 'true' then 'student'
         else 'pending' end,
    case when coalesce(new.raw_app_meta_data->>'brana', '') = 'true' then '' else prov end
  );
  return new;
end $$;
-- roles may also change inside finish_signup below
create or replace function public.protect_role() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role
     and not public.is_admin()
     and coalesce(auth.jwt()->>'role', '') <> 'service_role'
     and coalesce(current_setting('brana.role_ok', true), '') <> '1' then
    raise exception 'Only an admin can change roles';
  end if;
  return new;
end $$;
-- A self-signed-up account (e.g. Google) finishes with a class code (becomes a student in that class) or the teacher code
create or replace function public.finish_signup(p_code text) returns text
language plpgsql security definer set search_path = public as $$
declare me profiles; c classes; tcode text;
begin
  select * into me from profiles where id = auth.uid();
  if me.id is null then raise exception 'Log in first'; end if;
  if me.role <> 'pending' then return me.role; end if;
  select * into c from classes where upper(code) = upper(trim(p_code)) and not archived;
  if c.id is not null then
    perform set_config('brana.role_ok', '1', true);
    update profiles set role = 'student' where id = me.id;
    insert into class_members (class_id, user_id, role) values (c.id, me.id, 'student') on conflict do nothing;
    return 'student';
  end if;
  select value->>'code' into tcode from app_settings where key = 'teacher_code' and coalesce((value->>'enabled')::boolean, true);
  if coalesce(tcode, '') <> '' and upper(trim(p_code)) = upper(tcode) then
    perform set_config('brana.role_ok', '1', true);
    update profiles set role = 'teacher' where id = me.id;
    return 'teacher';
  end if;
  raise exception 'That code is not right. Ask your teacher for your class code.';
end $$;
grant execute on function public.finish_signup(text) to authenticated, service_role;

-- ---------- Profile: profession and LinkedIn ----------
alter table public.cv_profiles add column if not exists profession text not null default '';
alter table public.cv_profiles add column if not exists linkedin text not null default '';
do $$ begin
  alter table public.cv_profiles add constraint cv_profession_len check (length(profession) <= 80);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.cv_profiles add constraint cv_linkedin_url check (linkedin = '' or linkedin ~* '^https://([a-z]+\.)?linkedin\.com/');
exception when duplicate_object then null; end $$;

-- ---------- Lab reports (the "Lab report" drawer in every lab) ----------
create table if not exists public.lab_reports (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles on delete cascade default auth.uid(),
  lab_id      text not null default '',
  title       text not null default '' check (length(title) <= 150),
  hypothesis  text not null default '' check (length(hypothesis) <= 4000),
  method      text not null default '' check (length(method) <= 4000),
  results     jsonb not null default '[]'::jsonb check (pg_column_size(results) <= 1200000),
  conclusion  text not null default '' check (length(conclusion) <= 4000),
  shared      boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
alter table public.lab_reports enable row level security;
drop policy if exists "reports read" on public.lab_reports;
create policy "reports read" on public.lab_reports for select using (user_id = auth.uid() or public.is_staff());
drop policy if exists "reports own" on public.lab_reports;
create policy "reports own" on public.lab_reports for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- Teacher lab challenges, auto-grading and badges ----------
create table if not exists public.challenges (
  id           uuid primary key default gen_random_uuid(),
  class_id     uuid not null references public.classes on delete cascade,
  lab_id       text not null default '',
  title        text not null check (length(title) between 1 and 150),
  instructions text not null default '' check (length(instructions) <= 3000),
  kind         text not null default 'number' check (kind in ('number', 'mission', 'report')),
  unit         text not null default '' check (length(unit) <= 20),
  points       int  not null default 10 check (points between 0 and 1000),
  badge        text not null default '' check (length(badge) <= 60),
  target       text not null default '' check (length(target) <= 60), -- for 'mission' challenges: which lab mission to complete
  due_date     date,
  created_by   uuid references public.profiles on delete set null default auth.uid(),
  created_at   timestamptz not null default now()
);
alter table public.challenges add column if not exists target text not null default '';
-- The answer key is kept apart so students can never read it.
create table if not exists public.challenge_keys (
  challenge_id uuid primary key references public.challenges on delete cascade,
  answer       numeric,
  tolerance    numeric not null default 0,
  mission      text not null default ''
);
create table if not exists public.challenge_submissions (
  id           uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges on delete cascade,
  user_id      uuid not null references public.profiles on delete cascade default auth.uid(),
  value        text not null default '' check (length(value) <= 200),
  report_id    uuid references public.lab_reports on delete set null,
  passed       boolean,
  score        numeric,
  feedback     text not null default '' check (length(feedback) <= 2000),
  created_at   timestamptz not null default now()
);
create index if not exists challenge_subs_ch on public.challenge_submissions (challenge_id, user_id);
create table if not exists public.badges (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles on delete cascade,
  name         text not null,
  challenge_id uuid references public.challenges on delete set null,
  class_id     uuid references public.classes on delete set null,
  awarded_at   timestamptz not null default now(),
  unique (user_id, challenge_id)
);
alter table public.challenges            enable row level security;
alter table public.challenge_keys        enable row level security;
alter table public.challenge_submissions enable row level security;
alter table public.badges                enable row level security;
drop policy if exists "challenges read" on public.challenges;
create policy "challenges read" on public.challenges for select using (public.is_staff() or public.is_class_member(class_id));
drop policy if exists "challenges staff" on public.challenges;
create policy "challenges staff" on public.challenges for all using (public.is_staff()) with check (public.is_staff());
drop policy if exists "keys staff" on public.challenge_keys;
create policy "keys staff" on public.challenge_keys for all using (public.is_staff()) with check (public.is_staff());
drop policy if exists "subs read" on public.challenge_submissions;
create policy "subs read" on public.challenge_submissions for select using (user_id = auth.uid() or public.is_staff());
drop policy if exists "subs staff" on public.challenge_submissions;
create policy "subs staff" on public.challenge_submissions for update using (public.is_staff()) with check (public.is_staff());
drop policy if exists "subs staff delete" on public.challenge_submissions;
create policy "subs staff delete" on public.challenge_submissions for delete using (public.is_staff());
drop policy if exists "badges read" on public.badges;
create policy "badges read" on public.badges for select using (user_id = auth.uid() or public.is_staff());
drop policy if exists "badges staff" on public.badges;
create policy "badges staff" on public.badges for all using (public.is_staff()) with check (public.is_staff());

-- A student hands in an answer: graded on the server against the hidden key. Returns {passed, score, badge}.
create or replace function public.submit_challenge(p_challenge uuid, p_value text default '', p_report uuid default null, p_mission text default '')
returns jsonb language plpgsql security definer set search_path = public as $$
declare ch challenges; k challenge_keys; v numeric; ok boolean; sc numeric; me uuid := auth.uid();
begin
  if me is null then raise exception 'Log in first'; end if;
  select * into ch from challenges where id = p_challenge;
  if ch.id is null then raise exception 'Challenge not found'; end if;
  if not is_class_member(ch.class_id) and not is_staff() then raise exception 'You are not in this class'; end if;
  select * into k from challenge_keys where challenge_id = ch.id;
  if ch.kind = 'number' then
    begin v := replace(trim(p_value), ',', '.')::numeric; exception when others then raise exception 'Type a number'; end;
    ok := k.answer is not null and abs(v - k.answer) <= greatest(coalesce(k.tolerance, 0), 1e-9);
    sc := case when ok then ch.points else 0 end;
  elsif ch.kind = 'mission' then
    ok := coalesce(nullif(k.mission, ''), ch.target, '') <> '' and p_mission = coalesce(nullif(k.mission, ''), ch.target); sc := case when ok then ch.points else 0 end;
  else
    if p_report is null or not exists (select 1 from lab_reports where id = p_report and user_id = me) then raise exception 'Attach one of your lab reports'; end if;
    ok := null; sc := null; -- the teacher marks reports
  end if;
  insert into challenge_submissions (challenge_id, user_id, value, report_id, passed, score)
  values (ch.id, me, left(coalesce(p_value, p_mission, ''), 200), p_report, ok, sc);
  if ok and ch.badge <> '' then
    insert into badges (user_id, name, challenge_id, class_id) values (me, ch.badge, ch.id, ch.class_id) on conflict (user_id, challenge_id) do nothing;
  end if;
  return jsonb_build_object('passed', ok, 'score', sc, 'badge', case when ok then ch.badge else '' end);
end $$;

-- A teacher marks a lab report handed in for a challenge (and gives the badge if it passes)
create or replace function public.mark_submission(p_id uuid, p_score numeric, p_passed boolean, p_feedback text default '')
returns void language plpgsql security definer set search_path = public as $$
declare s challenge_submissions; ch challenges;
begin
  if not is_staff() then raise exception 'Only teachers can mark'; end if;
  update challenge_submissions set score = p_score, passed = p_passed, feedback = left(coalesce(p_feedback, ''), 2000) where id = p_id returning * into s;
  select * into ch from challenges where id = s.challenge_id;
  if p_passed and ch.badge <> '' then insert into badges (user_id, name, challenge_id, class_id) values (s.user_id, ch.badge, ch.id, ch.class_id) on conflict (user_id, challenge_id) do nothing; end if;
end $$;

-- ---------- Blog: every user can write posts; everyone can read published ones ----------
create table if not exists public.blog_posts (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles on delete cascade default auth.uid(),
  title       text not null check (length(title) between 1 and 150),
  body        text not null default '' check (length(body) <= 20000),
  cover       text not null default '' check (length(cover) <= 300000),
  tags        text[] not null default '{}',
  published   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create table if not exists public.blog_comments (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references public.blog_posts on delete cascade,
  user_id    uuid not null references public.profiles on delete cascade default auth.uid(),
  body       text not null check (length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
create table if not exists public.blog_likes (
  post_id uuid not null references public.blog_posts on delete cascade,
  user_id uuid not null references public.profiles on delete cascade default auth.uid(),
  primary key (post_id, user_id)
);
alter table public.blog_posts    enable row level security;
alter table public.blog_comments enable row level security;
alter table public.blog_likes    enable row level security;
drop policy if exists "blog read" on public.blog_posts;
create policy "blog read" on public.blog_posts for select using (published or user_id = auth.uid() or public.is_staff());
drop policy if exists "blog own" on public.blog_posts;
create policy "blog own" on public.blog_posts for all using (user_id = auth.uid()) with check (user_id = auth.uid() and (select role from profiles where id = auth.uid()) <> 'pending');
drop policy if exists "blog staff hide" on public.blog_posts;
create policy "blog staff hide" on public.blog_posts for update using (public.is_staff());
drop policy if exists "blog staff delete" on public.blog_posts;
create policy "blog staff delete" on public.blog_posts for delete using (public.is_staff());
drop policy if exists "blogc read" on public.blog_comments;
create policy "blogc read" on public.blog_comments for select using (exists (select 1 from blog_posts b where b.id = post_id and (b.published or b.user_id = auth.uid() or public.is_staff())));
drop policy if exists "blogc add" on public.blog_comments;
create policy "blogc add" on public.blog_comments for insert with check (user_id = auth.uid() and exists (select 1 from blog_posts b where b.id = post_id and b.published));
drop policy if exists "blogc del" on public.blog_comments;
create policy "blogc del" on public.blog_comments for delete using (user_id = auth.uid() or public.is_staff());
drop policy if exists "blogl read" on public.blog_likes;
create policy "blogl read" on public.blog_likes for select using (true);
drop policy if exists "blogl own" on public.blog_likes;
create policy "blogl own" on public.blog_likes for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Blog lists and pages with author names (profiles are private, so these run with definer rights)
create or replace function public.blog_list(p_username text default null) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by x->>'created_at' desc), '[]'::jsonb) from (
    select jsonb_build_object('id', b.id, 'title', b.title, 'excerpt', left(regexp_replace(b.body, '\s+', ' ', 'g'), 220), 'cover', b.cover, 'tags', to_jsonb(b.tags),
      'published', b.published, 'created_at', b.created_at, 'user_id', b.user_id, 'author_username', p.username, 'author_name', p.full_name,
      'likes', (select count(*) from blog_likes l where l.post_id = b.id), 'comments', (select count(*) from blog_comments c where c.post_id = b.id)) as x
    from blog_posts b join profiles p on p.id = b.user_id
    where (b.published or b.user_id = auth.uid() or is_staff()) and (p_username is null or p.username = lower(trim(p_username)))
    order by b.created_at desc limit 200) s
$$;
create or replace function public.blog_get(p_id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', b.id, 'title', b.title, 'body', b.body, 'cover', b.cover, 'tags', to_jsonb(b.tags), 'published', b.published,
    'created_at', b.created_at, 'updated_at', b.updated_at, 'user_id', b.user_id, 'author_username', p.username, 'author_name', p.full_name,
    'author_photo', coalesce((select cv.photo from cv_profiles cv where cv.user_id = p.id and cv.is_public), ''),
    'likes', (select count(*) from blog_likes l where l.post_id = b.id),
    'liked', exists (select 1 from blog_likes l where l.post_id = b.id and l.user_id = auth.uid()),
    'comments', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'body', c.body, 'created_at', c.created_at, 'user_id', c.user_id, 'author_name', q.full_name, 'author_username', q.username) order by c.created_at)
      from blog_comments c join profiles q on q.id = c.user_id where c.post_id = b.id), '[]'::jsonb))
  from blog_posts b join profiles p on p.id = b.user_id
  where b.id = p_id and (b.published or b.user_id = auth.uid() or is_staff())
$$;

-- ---------- Shared CV now shows profession, LinkedIn, badges, shared lab reports and blog posts ----------
create or replace function public.public_cv(p_username text) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when cv.is_public or p.id = auth.uid() or is_staff() then jsonb_build_object(
    'username', p.username, 'full_name', p.full_name, 'grade', p.grade, 'role', p.role, 'member_since', p.created_at,
    'headline', cv.headline, 'bio', cv.bio, 'photo', cv.photo, 'skills', to_jsonb(cv.skills), 'interests', cv.interests,
    'links', cv.links, 'is_public', cv.is_public, 'profession', cv.profession, 'linkedin', cv.linkedin,
    'labs_completed', (select count(*) from lab_progress lp where lp.user_id = p.id and lp.completed),
    'exams_passed', (select count(distinct a.exam_id) from attempts a where a.user_id = p.id and a.passed),
    'certificates', coalesce((select jsonb_agg(jsonb_build_object('code', c.code, 'level', c.level, 'subject_id', c.subject_id, 'issued_at', c.issued_at) order by c.issued_at desc) from certificates c where c.user_id = p.id), '[]'::jsonb),
    'projects', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'kind', x.kind, 'title', x.title, 'notes', x.notes, 'updated_at', x.updated_at) order by x.updated_at desc) from projects x where x.user_id = p.id and (x.is_public or p.id = auth.uid())), '[]'::jsonb),
    'badges', coalesce((select jsonb_agg(jsonb_build_object('name', bd.name, 'awarded_at', bd.awarded_at) order by bd.awarded_at desc) from badges bd where bd.user_id = p.id), '[]'::jsonb),
    'reports', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'title', r.title, 'lab_id', r.lab_id, 'updated_at', r.updated_at) order by r.updated_at desc) from lab_reports r where r.user_id = p.id and (r.shared or p.id = auth.uid())), '[]'::jsonb),
    'blog', (select count(*) from blog_posts bp where bp.user_id = p.id and bp.published)
  ) end
  from profiles p join cv_profiles cv on cv.user_id = p.id
  where p.username = lower(trim(p_username))
$$;
-- A shared lab report: visible when shared, to its owner, or to teachers
create or replace function public.public_report(p_id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select to_jsonb(r) || jsonb_build_object('author_name', p.full_name, 'author_username', p.username)
  from lab_reports r join profiles p on p.id = r.user_id
  where r.id = p_id and (r.shared or r.user_id = auth.uid() or is_staff())
$$;

grant select, insert, update, delete on public.lab_reports, public.challenges, public.challenge_keys, public.challenge_submissions, public.badges,
  public.blog_posts, public.blog_comments, public.blog_likes to anon, authenticated, service_role;
grant execute on function public.submit_challenge(uuid, text, uuid, text), public.mark_submission(uuid, numeric, boolean, text),
  public.blog_list(text), public.blog_get(uuid), public.public_cv(text), public.public_report(uuid) to anon, authenticated, service_role;
