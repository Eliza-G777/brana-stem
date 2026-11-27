-- Brana STEM: put "Electricity" back inside Physics (one-off fix). Safe to run more than once.
-- Supabase → SQL Editor → New query → paste all of this → Run.
insert into public.subjects (id, name, am, color, description, position) values
  ('physics', 'Physics', 'ፊዚክስ', '#e9a400', 'Electricity and mechanics: build circuits, launch projectiles, swing pendulums and push boxes to discover the laws of motion and energy.', 2)
on conflict (id) do nothing;
update public.labs          set subject_id = 'physics' where subject_id = 'electricity';
update public.exams         set subject_id = 'physics' where subject_id = 'electricity';
update public.lab_progress  set subject_id = 'physics' where subject_id = 'electricity';
delete from public.certificates e where e.subject_id = 'electricity'
  and exists (select 1 from public.certificates p where p.user_id = e.user_id and p.subject_id = 'physics' and p.level = e.level);
update public.certificates  set subject_id = 'physics' where subject_id = 'electricity';
update public.courses       set subject_id = 'physics' where subject_id = 'electricity';
do $$ begin
  if to_regclass('public.classes') is not null then update public.classes set subject_id = 'physics' where subject_id = 'electricity'; end if;
end $$;
delete from public.subjects where id = 'electricity';
select string_agg(name, ', ' order by position) as subjects_now from public.subjects;
