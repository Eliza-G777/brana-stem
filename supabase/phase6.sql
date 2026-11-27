-- =====================================================================
-- Brana STEM — Phase 6: About & Team page, class and course logos, four new labs
-- Run AFTER phase5.sql (or just run ALL_IN_ONE.sql). Safe to run again.
-- =====================================================================

-- ---------- About the club (shown to everyone, also visitors who are not logged in) ----------
insert into public.app_settings (key, value) values ('about', jsonb_build_object(
  'mission', 'Brana STEM is the STEM Club of Dangila General Secondary School. We learn science, technology, engineering and mathematics by doing: real experiments, simulations, coding and projects.',
  'school', 'Dangila General Secondary School',
  'place', 'Dangila, Ethiopia',
  'meets', '',
  'email', '',
  'phone', '',
  'founded', ''
)) on conflict (key) do nothing;

drop policy if exists "settings read" on public.app_settings;
create policy "settings read" on public.app_settings for select
  using (key = 'about' or (auth.uid() is not null and (key <> 'teacher_code' or public.is_admin())));

-- ---------- Team: leaders, teacher advisors and members (with photos) ----------
create table if not exists public.team_members (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (length(name) between 1 and 80),
  title      text not null default '' check (length(title) <= 80),     -- e.g. Club president, Physics advisor
  grp        text not null default 'member' check (grp in ('leader','advisor','member')),
  grade      text not null default '' check (length(grade) <= 40),
  bio        text not null default '' check (length(bio) <= 400),
  photo      text not null default '' check (length(photo) <= 300000), -- small picture saved as text (made smaller in the browser)
  position   int  not null default 0,
  published  boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.team_members enable row level security;
drop policy if exists "team read" on public.team_members;
create policy "team read" on public.team_members for select using (published or public.is_admin());
drop policy if exists "team admin" on public.team_members;
create policy "team admin" on public.team_members for all using (public.is_admin()) with check (public.is_admin());

-- ---------- A logo for every class and course ----------
alter table public.classes add column if not exists logo text not null default '';
alter table public.courses add column if not exists logo text not null default '';
do $$ begin
  alter table public.classes add constraint classes_logo_len check (length(logo) <= 200000);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.courses add constraint courses_logo_len check (length(logo) <= 200000);
exception when duplicate_object then null; end $$;

-- ---------- Four new labs ----------
insert into public.labs (id, subject_id, kind, title, level, blurb, position) values
  ('enzyme-lab',      'biology',   'builtin', 'Enzymes: catalysis and denaturation', 'Grade 10–12', 'Heat, cool and change the pH around catalase. Watch oxygen bubbles, zoom in to the molecules, and see the enzyme unfold when it gets too hot.', 0),
  ('titration-lab',   'chemistry', 'builtin', 'Acid–base titration', 'Grade 10–12', 'Drip a base into an acid, watch the indicator change colour and the pH curve rise. Hit the equivalence point and find an unknown concentration.', 0),
  ('calculus-motion', 'math',      'builtin', 'Calculus in motion', 'Grade 11–12', 'Drag a tangent along a curve, shade the area with Riemann rectangles, and drive a car whose position, speed and acceleration come from f, f′ and f″.', 0)
on conflict (id) do nothing;
update public.labs set title = 'Projectile range: Earth, Moon and Mars', level = 'Grade 9–12',
  blurb = 'Aim a cannon, switch planets and air resistance, and see velocity and energy as the ball flies. Log every shot and hit the targets.'
where id = 'projectile-motion' and title = 'Projectile motion: launch and land';

-- ---------- Lab branches (e.g. Physics → Electricity / Mechanics) ----------
alter table public.labs add column if not exists branch text not null default '';
insert into public.labs (id, subject_id, kind, title, level, blurb, position, branch) values
  ('circuit-studio',  'physics',   'builtin', 'Circuit designer studio', 'Grade 9–12', 'Design your own circuit like an engineer: place batteries, resistors, bulbs, LEDs, switches and meters on a breadboard grid, wire them, and see every current and voltage. Save it as a project.', 10, 'Electricity'),
  ('cad-studio',      'physics',   'builtin', 'Mini CAD: design a 3D part', 'Grade 9–12', 'Build a part from boxes, cylinders and extruded sketches, turn it in 3D, choose a material and get its volume and mass. Save it as a project.', 11, 'Mechanics'),
  ('molecule-studio', 'chemistry', 'builtin', 'Hydrocarbon and reaction builder', 'Grade 10–12', 'Build alkanes, alkenes and alkynes with branches and halogens. Get the name, formula and mass, then brainstorm reactions: combustion, addition and substitution, balanced for you.', 10, 'Organic chemistry'),
  ('dissection-lab',  'biology',   'builtin', 'Virtual dissection: organ to molecule', 'Grade 9–12', 'Peel back skin and muscle, pick an organ, and zoom in level by level: organ, tissue, cell and molecule, with what each part does.', 10, 'Human body'),
  ('math-studio',     'math',      'builtin', 'Calculus solver and gradient descent', 'Grade 11–12', 'Type any function and get its derivative step by step, the integral area, and a gradient-descent run on a 3D-style contour map.', 10, 'Calculus')
on conflict (id) do nothing;
update public.labs set branch = 'Electricity' where branch = '' and id in ('circuit-builder', 'ohms-law', 'phet-circuit-kit', 'circuit-studio');
update public.labs set branch = 'Mechanics' where branch = '' and id in ('projectile-motion', 'pendulum-energy', 'forces-motion', 'cad-studio');
update public.labs set branch = 'Reactions' where branch = '' and id in ('reaction-mixer', 'collision-theory', 'balance-equations', 'hands-on-fizz');
update public.labs set branch = 'Acids and bases' where branch = '' and id in ('ph-scale', 'titration-lab');
update public.labs set branch = 'Organic chemistry' where branch = '' and id in ('molecule-studio');
update public.labs set branch = 'Human body' where branch = '' and id in ('body-explorer', 'heart-detail', 'dissection-lab');
update public.labs set branch = 'Cells and molecules' where branch = '' and id in ('cell-explorer', 'membrane-diffusion', 'enzyme-lab');
update public.labs set branch = 'Ecology' where branch = '' and id in ('predator-prey');
update public.labs set branch = 'Functions' where branch = '' and id in ('graph-transformer');
update public.labs set branch = 'Trigonometry' where branch = '' and id in ('unit-circle');
update public.labs set branch = 'Probability' where branch = '' and id in ('dice-probability');
update public.labs set branch = 'Calculus' where branch = '' and id in ('calculus-motion', 'math-studio');

-- ---------- Student projects (made in the studios) ----------
create table if not exists public.projects (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles on delete cascade default auth.uid(),
  kind       text not null check (kind in ('circuit','cad','molecule','dissection','math','other')),
  title      text not null default 'My project' check (length(title) between 1 and 100),
  notes      text not null default '' check (length(notes) <= 2000),
  data       jsonb not null default '{}'::jsonb check (pg_column_size(data) <= 200000),
  is_public  boolean not null default false,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists projects_user on public.projects (user_id);
alter table public.projects enable row level security;
drop policy if exists "projects read" on public.projects;
create policy "projects read" on public.projects for select using (user_id = auth.uid() or public.is_staff());
drop policy if exists "projects own" on public.projects;
create policy "projects own" on public.projects for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- Student profile / CV ----------
create table if not exists public.cv_profiles (
  user_id    uuid primary key references public.profiles on delete cascade default auth.uid(),
  headline   text not null default '' check (length(headline) <= 120),
  bio        text not null default '' check (length(bio) <= 1500),
  photo      text not null default '' check (length(photo) <= 300000),
  skills     text[] not null default '{}',
  interests  text not null default '' check (length(interests) <= 300),
  links      jsonb not null default '[]'::jsonb check (pg_column_size(links) <= 4000),
  is_public  boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.cv_profiles enable row level security;
drop policy if exists "cv read" on public.cv_profiles;
create policy "cv read" on public.cv_profiles for select using (user_id = auth.uid() or public.is_staff());
drop policy if exists "cv own" on public.cv_profiles;
create policy "cv own" on public.cv_profiles for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- A shared CV: anyone with the link can see it, but only when the student made it public
create or replace function public.public_cv(p_username text) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when cv.is_public or p.id = auth.uid() or is_staff() then jsonb_build_object(
    'username', p.username, 'full_name', p.full_name, 'grade', p.grade, 'role', p.role, 'member_since', p.created_at,
    'headline', cv.headline, 'bio', cv.bio, 'photo', cv.photo, 'skills', to_jsonb(cv.skills), 'interests', cv.interests,
    'links', cv.links, 'is_public', cv.is_public,
    'labs_completed', (select count(*) from lab_progress lp where lp.user_id = p.id and lp.completed),
    'exams_passed', (select count(distinct a.exam_id) from attempts a where a.user_id = p.id and a.passed),
    'certificates', coalesce((select jsonb_agg(jsonb_build_object('code', c.code, 'level', c.level, 'subject_id', c.subject_id, 'issued_at', c.issued_at) order by c.issued_at desc) from certificates c where c.user_id = p.id), '[]'::jsonb),
    'projects', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'kind', x.kind, 'title', x.title, 'notes', x.notes, 'updated_at', x.updated_at) order by x.updated_at desc) from projects x where x.user_id = p.id and (x.is_public or p.id = auth.uid())), '[]'::jsonb)
  ) end
  from profiles p join cv_profiles cv on cv.user_id = p.id
  where p.username = lower(trim(p_username))
$$;

-- A shared project: visible when public, to its owner, or to teachers
create or replace function public.public_project(p_id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', x.id, 'kind', x.kind, 'title', x.title, 'notes', x.notes, 'data', x.data, 'is_public', x.is_public,
    'updated_at', x.updated_at, 'owner', p.full_name, 'username', p.username, 'mine', x.user_id = auth.uid())
  from projects x join profiles p on p.id = x.user_id
  where x.id = p_id and (x.is_public or x.user_id = auth.uid() or is_staff())
$$;

grant select, insert, update, delete on public.projects, public.cv_profiles to anon, authenticated, service_role;
grant execute on function public.public_cv(text), public.public_project(uuid) to anon, authenticated, service_role;

grant select, insert, update, delete on public.team_members to anon, authenticated, service_role;
notify pgrst, 'reload schema';
