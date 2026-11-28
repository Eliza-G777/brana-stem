# Brana STEM platform

The learning website of Brana STEM, the STEM Club at Dangila General Secondary School: interactive chemistry, physics, biology, maths and coding labs, with classes (like Google Classroom), courses, exams, certificates, an AI tutor, and an installable app for phones and computers that works offline. See [APP.md](APP.md).

**To go live, follow [SETUP.md](SETUP.md). Then log in as admin and open /#setup to check everything.** Demo mode (everything saved in one browser) only runs on your own computer (localhost), never on the live site. Demo accounts: `elizabeth / admin123`, `teacher / teacher123` and `abebe / student123`.

## What it does

| Students | Teachers | Admin |
|---|---|---|
| Use labs; time and activity are tracked automatically | Create student logins in bulk and print login slips | Everything teachers can do, plus: |
| See progress per subject and what to do next | Build exams (or paste questions from text), publish, copy | Add labs with no code: outside simulations (PhET, GeoGebra) or hands-on guides |
| Take timed exams, marked straight away | Results per exam with question analysis, CSV download | Add, hide and reorder subjects and labs |
| Earn certificates: Explorer, Investigator, Scientist, STEM Scholar | Class progress table and a report for each student | Manage teacher accounts and roles |
| Print certificates; anyone can verify the code | Post notices | |
| Join classes, like and comment on posts, see the class leaderboard | Sign up themselves (school teacher code, or admin approval) and create classes | Approve teacher sign-ups; keep the school teacher code |
| Rate classes, labs and courses with 1–5 stars | Read class feedback and ratings; show or hide the leaderboard | See ratings for every lab |
| Make projects in 5 studios (circuits, 3D CAD, hydrocarbons, dissection, calculus) | See students' projects | Edit the About page, team members and photos |
| Keep a profile and share it as a CV | Give classes and courses a logo | Group labs into branches (e.g. Electricity, Mechanics) |

## Certificate levels (per subject)

1. **Explorer**: open every lab
2. **Investigator**: complete every lab and pass at least one exam
3. **Scientist**: pass at least two exams with a best-score average of 85% or more
4. **STEM Scholar**: Investigator in every subject

A lab counts as completed after 2 minutes of active use (and 10 actions in built-in simulations). You can change the rules in `supabase/schema.sql` (functions `track_lab` and `certificate_status`) and in `assets/js/store.js` for demo mode.

## How it is built

- Plain HTML, CSS and JavaScript, with no build step. Hosted on **Netlify**.
- **Supabase** (Postgres) stores accounts, progress, exams and certificates. Row-level security means students only ever see their own data. Exam marking and certificates are issued inside the database.
- One **Netlify Function** (`netlify/functions/users.mjs`) creates accounts, because that needs the secret service key.

```
index.html                    page shell, home, club and guide pages
assets/css/style.css          all styles
assets/js/core.js             shared helpers
assets/js/config.js           SETTINGS: Supabase keys, certificate level names
assets/js/sims/*.js           one file per built-in simulation
assets/js/store.js            data layer (Supabase, or demo mode in the browser)
assets/js/ui.js               UI helpers (tables, dialogs, toasts)
assets/js/ratings.js          star ratings for classes, labs and courses
assets/js/pwa.js              the app: install button, phone bottom menu, offline and update bars
manifest.webmanifest          app name, icons and shortcuts
sw.template.js → sw.js        offline support (run python3 tools_build_sw.py after changing files)
assets/icons/                 app icons and logo
assets/js/pages/labs.js       lab pages and automatic progress tracking
assets/js/pages/account.js    login, dashboard, certificates, verification
assets/js/pages/exams.js      taking exams, exam builder, results
assets/js/pages/staff.js      teacher overview, students, student reports
assets/js/pages/admin.js      labs, subjects, users, notices
assets/js/app.js              menus, router, start-up
assets/js/i18n.js             English/Amharic translations, day/night mode
assets/js/pages/setup.js      setup check page
assets/js/pages/studio.js     AI Studio
assets/js/pages/learn.js      courses, lessons, assignments
netlify/functions/config.mjs  public settings from Netlify
netlify/functions/setup.mjs   setup checks, admin account
supabase/phase3.sql           Phase 3 database changes
assets/js/python.js           Python runner (Pyodide in a Web Worker) and code editor
assets/js/pages/code.js       coding exercises and the Python playground
assets/js/pages/tutor.js      AI tutor chat panel
netlify/functions/tutor.mjs   AI tutor server (Netlify AI Gateway)
supabase/phase2.sql           Phase 2 database changes
content/quizzes.json          "Check yourself" practice questions on lab pages
netlify/functions/users.mjs   account creation (server side)
supabase/schema.sql           database, security rules and starting content
```

## Adding a coded simulation

Copy a file in `assets/js/sims/`, change its `id`, `subject`, `title` and `mount` code, add its `<script>` line to `index.html` before `store.js`, and commit. Then open **Admin → Labs** and press **Add them to the site**.

## Phase 7: branding, reports, challenges, blog, Google sign-in

- **Admin → Site & Branding**: platform name (English/Amharic), tagline, colour, logo, certificate issuer. Saved in `app_settings.brand`, cached in the browser.
- **New labs**: Ray optics bench (lenses, mirrors, prism, critical angle), Genetics (DNA → protein, mutations, Punnett squares up to 3 traits), Advanced calculus (area and volume of revolution, Taylor series, slope fields with Euler), Applied maths (3D nets, probability and line fitting, vectors and wave interference).
- **Upgrades**: Mini CAD exports STL with the holes really cut out (solid geometry); the hydrocarbon builder names rings (cyclo-), alcohols and carboxylic acids; optional lab sounds and effects (drops and colour flashes in titration, sparks and smoke in the circuit designer, strobe trails and landing dust in projectiles).
- **Lab reports** (`assets/js/pages/reports.js`), **teacher challenges, badges and grade sheets** (`challenges.js`), **blog** (`blog.js`), **simulation library** (`library.js`), **CSV student import** (Admin → Users), **offline progress file**.
- **Speed**: pages show at once from the last saved copy while the database loads; database calls give up after 15 s; a stuck page offers “Try again / Go home”; menu links reload the current page.
- Database: `supabase/phase7.sql` (in `ALL_IN_ONE.sql`, now 32 tables).

## Phase 4: Physics, anatomy and reaction labs, classroom, sign-up

- **Physics** now contains electricity and mechanics: circuit builder, Ohm's law, PhET circuit kit, **projectile motion** (planets, target game), **pendulum and energy** (KE/PE bars, measured vs formula period, damping) and **forces and motion** (F = m × a with friction and a velocity graph).
- **Biology anatomy**: **human body explorer** (clickable organs with English and Amharic names; animated blood flow, breathing, digestion and nerve signals; exercise mode), **inside the heart** (four chambers, valves opening and closing, blood flow through each phase, slow motion), **cell explorer** (animal and plant cells, clickable organelles, quiz).
- **Chemistry**: **collision theory** (particles react only with enough energy; temperature, concentration and catalyst; rate graph with earlier runs kept for comparison) and a **balancing equations** game with atom counts and molecule pictures.
- **Classroom** (`assets/js/pages/classes.js`): classes with a join code; Stream (announcements and comments); Classwork (courses, labs, exams, assignments, materials with due dates and each student's status); People; Grades (gradebook with CSV); a "To do" list on the student dashboard.
- **Student sign-up** with a class code (`netlify/functions/signup.mjs`), which the admin can switch off.
- Database changes: `supabase/phase4.sql` (all included in `supabase/ALL_IN_ONE.sql`).

## Phase 3: easier setup, Amharic, night mode, AI Studio, e-learning

- **Settings from Netlify** (`netlify/functions/config.mjs`): the site reads its Supabase URL and anon key from Netlify environment variables, so `config.js` stays empty.
- **Setup page** `/#setup` (`netlify/functions/setup.mjs`, `assets/js/pages/setup.js`): checks every connection and creates or repairs the admin account. Only a logged-in admin can use it (checked on the server), except before the first admin exists; repairs also need `SETUP_CODE`.
- **English ↔ Amharic** (`assets/js/i18n.js`): one button translates menus, buttons and pages. The translations are an editable list.
- **Day / night mode**: one button, remembered on each device.
- **AI Studio** `/#ai` (`assets/js/pages/studio.js`): Claude, ChatGPT and Gemini through Netlify AI Gateway, with seven tools (ask, explain simply, step-by-step solver, English↔Amharic translation, flashcards, practice quiz, writing feedback) and side-by-side model comparison. The admin manages the model list and limits.
- **E-learning** `/#learn` (`assets/js/pages/learn.js`, `supabase/phase3.sql`): courses with lessons (text, video, links, a lab, an exam), lesson completion, assignments with teacher marking and feedback, and course progress reports.

## Phase 2: AI tutor and coding lab

- **AI tutor** (`netlify/functions/tutor.mjs`, `assets/js/pages/tutor.js`): a chat panel on every lab page that knows the subject and lab, teaches with hints, and answers in Amharic or English. It runs through Netlify AI Gateway, with daily limits per student and teacher stored in Supabase (`ai_usage`, `app_settings`). The admin can switch it on or off per subject and add subject instructions. Teachers can draft exam questions with it.
- **Coding lab** (`assets/js/python.js`, `assets/js/pages/code.js`): Python (Pyodide) runs in a Web Worker in the browser, with an editor, program input, matplotlib graphs, a 20-second stop for endless loops, automatic checks, and a playground with examples. Coding exercises are a fourth lab kind (`code`) and count towards certificates.
- Database changes: `supabase/phase2.sql`.
