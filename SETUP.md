# Going live: setup guide

The site runs in **demo mode** until it is connected to a database. Demo mode saves everything in one browser only. You need three free accounts: **GitHub**, **Netlify** and **Supabase**.

You never need to edit `assets/js/config.js`. All settings go into Netlify.

---

## 1. Put the code on GitHub

1. Use your repository (for example `dangila-stem`).
2. Unzip the project, then **Add file → Upload files**, drag in **everything** from inside the folder, and **Commit changes**.

## 2. Prepare the database (Supabase)

1. In your Supabase project open **SQL Editor → New query**. Paste **all** of `supabase/ALL_IN_ONE.sql` and click **Run**. The last result must say **club_tables_found = 32**.
   It is safe to run again. Run it again after every update that changes the database. It contains `schema.sql`, `phase2.sql` … `phase7.sql` and `permissions.sql`.
   Already set up before? Running `ALL_IN_ONE.sql` again is enough: it keeps all your data and adds what is new (Phase 5: ratings, likes, leaderboard, teacher sign-up. Phase 6: About & team page, class and course logos, project studios, student CVs. Phase 7: Site & Branding, lab reports, teacher challenges and badges, blog, Google sign-in, new labs).
   Seeing **Electricity** as its own subject next to Physics? That comes from an old setup file. Run `supabase/fix_electricity.sql` once (or `ALL_IN_ONE.sql` again): Electricity's labs, exams and courses move into Physics.

2. **Authentication → Sign In / Providers**: under **Email**, turn **off** "Confirm email". Leave "Allow new users to sign up" **off**, unless you want *Sign in with Google* (see below): then it must be **on**. That is safe: anyone who signs themselves up waits as "pending" until they type a class code or you approve them.
3. **Project Settings → API Keys → Legacy API keys** (and **Data API** for the URL): keep this page open for step 3.

You do **not** need to create users in Supabase. The site does that.

## 3. Netlify settings

In Netlify, open your site **dangila-stem** → **Project configuration → Environment variables**. Add these five variables:

| Key | Value | Secret? |
|---|---|---|
| `SUPABASE_URL` | Project URL, e.g. `https://abcd1234.supabase.co` (nothing after `.co`) | no |
| `SUPABASE_ANON_KEY` | the **anon public** key (starts with `eyJ`) | no |
| `SUPABASE_SERVICE_ROLE_KEY` | the **service_role** key (starts with `eyJ`) | **yes** |
| `LOGIN_DOMAIN` | `dangila-stem.netlify.app` | no |
| `SETUP_CODE` | a secret word you choose, e.g. `Tana-Lake-2026` | **yes** |

Then:
- **Project configuration → Build & deploy**: the repository is linked, the build command is empty, and the publish directory is `.`.
- **Access & security → Visitor access**: turn **off** any team-login or password protection, so students can open the site.
- **Deploys → Trigger deploy → Deploy site**, and wait for **Published**.

## 4. Check everything and create your admin account

1. Open **https://branastudio.com/#setup**. Before any admin exists, this page is open so you can create the first admin. After that, only a logged-in admin can open it (the link appears at the bottom of the page for admins only).
2. Every line should show a green ✓. Each red ✗ says exactly what to fix.
3. Use the form **Create or repair the admin account**: enter your `SETUP_CODE`, username `elizabeth`, your name and a new password. If an old account is broken, the same form repairs it.
4. Go to **Log in** and log in as `elizabeth`. The yellow "Demo mode" bar should be gone.

## 5. Add people and try the features

1. **Admin → Users → Add teachers**. Teachers use **Students → Add students** to create student logins and print the slips.
2. **Courses**: open "Electricity basics", or build your own with **+ New course**.
3. **Exam builder**: create and publish an exam.
4. **AI tutor and AI Studio**: these need Netlify's AI Gateway, which switches on after a production deploy on a **credit-based plan** (Free, Personal or Pro; check under **Billing**). Set daily limits and allowed models in **Admin → AI tutor**.
5. **Coding**: open the Coding lab and press **Run**. Python downloads (about 10 MB) the first time.

---

## Everyday tasks

| Task | Where |
|---|---|
| Create a class and get its join code | Classes → + New class |
| Post an announcement, add classwork with a due date | Class → Stream / Classwork |
| See a class gradebook | Class → Grades (Download CSV) |
| Let students sign up themselves (on/off) | Admin → Users (tick box at the top) |
| Switch language English ↔ Amharic | **አማርኛ / English** button at the top |
| Day or night mode | ☾ / ☀ button at the top |
| Create a course with lessons, videos, labs, exams and assignments | Courses → + New course |
| Mark assignments, see course progress | Course page → Progress report / an assignment |
| Add a lab without code (PhET, GeoGebra, hands-on guide, Python exercise) | Admin → Labs → Add a lab |
| Add a subject | Admin → Subjects |
| Post a notice | Admin → Notices (teachers: Notices) |
| Create, publish or copy an exam; write questions with AI | Exam builder |
| Class progress, CSV download | Students |
| Reset a forgotten password | Students → the student → Reset password |
| Make someone a teacher or admin | Admin → Users → Role |
| AI limits, models, AI on or off per subject | Admin → AI tutor, Admin → Subjects |
| Locked out of the admin account | Ask another admin to reset your password (Admin → Users), or in Supabase open Authentication → Users, find your login, and send a password reset or set a new password. The /#setup page only opens for a logged-in admin. |
| Check a certificate | Footer → Check a certificate |

## Improving the Amharic

All Amharic text is in `assets/js/i18n.js`, in the list called `AM`, as `'English on screen': 'Amharic'`. Edit any line on GitHub to improve a translation, or add new lines. Text people type (notices, course and lab titles) shows as it was written. To show something in both languages, write it in both.

## About page, team and footer

**Admin → About & team**: write the club's mission, where and when you meet, an email and a phone number, and add your leaders, teacher advisors and members with their photos. Photos are made small automatically, so pages stay fast. Everything appears on the **About** page and in the footer.

## Project studios and student CVs

Five studios let students make real work and save it as a **project**: the Circuit designer (Physics → Electricity), Mini CAD (Physics → Mechanics, exports STL for 3D printing), the Hydrocarbon and reaction builder (Chemistry), the Virtual dissection (Biology) and the Calculus solver with gradient descent (Mathematics).

Each student has **My profile**: photo, headline, about, skills and links. They choose which projects to show. Their CV is private until they tick “Make my CV public”; then anyone with the link (`/#u-username`) can see it, and it prints as a one-page CV. Teachers can always see their students' profiles and projects.

## Teachers signing up

Teachers can create their own account at **Log in → Teacher sign-up** (`/#signup-teacher`).

- **With the school teacher code** they become teachers at once. The code is in **Admin → Users** (only you, the admin, can see it). Give it only to real teachers, and press **New code** if it leaks.
- **Without the code** their account waits for you. You will see "teachers waiting for your approval" on your overview page and at the top of **Admin → Users**: press **Approve** or **Reject**.
- To stop teacher sign-up completely, untick "Teachers may sign up" in **Admin → Users**.

## The app (phones and computers)

Brana STEM installs as an app on Android, iPhone, Windows, Mac and Chromebook, straight from the website: no store needed. Students can follow the steps at **Get the app** (`/#app`, in the footer). See [APP.md](APP.md) for Google Play / Microsoft Store packaging.

## Students signing up

Students open the login page and choose **Create an account with your class code**. They type the class code, their name, grade, a username and a password, and they are added to that class straight away. Teachers can still create accounts in bulk (Students → Add students). To stop self sign-up, untick the box in Admin → Users.

## Sign in with Google (Gmail)

Students and teachers can log in with their Google account. It takes about 10 minutes to turn on:

1. Go to **console.cloud.google.com** → make a project (e.g. "Brana STEM") → **APIs & Services → OAuth consent screen**: choose *External*, app name "Brana STEM", your email, then **Publish app**.
2. **APIs & Services → Credentials → Create credentials → OAuth client ID** → *Web application*. Under **Authorised redirect URIs** add: `https://YOUR-PROJECT.supabase.co/auth/v1/callback` (your Supabase URL + `/auth/v1/callback`). Copy the **Client ID** and **Client secret**.
3. In Supabase: **Authentication → Sign In / Providers → Google**: turn it on, paste the Client ID and secret, Save. On the same page turn **on** "Allow new users to sign up".
4. **Authentication → URL Configuration**: Site URL = `https://dangila-stem.netlify.app`, and add `https://dangila-stem.netlify.app/**` under Redirect URLs.
5. Done: the login page shows **Continue with Google**. A new Google user is asked for their **class code** (they join that class as a student) or the **teacher code** (they become a teacher). Without a code they wait in **Admin → Users → Waiting for approval**, where you can approve them as a student or a teacher.

## Site & Branding

**Admin → Site & Branding**: change the name (English and Amharic), tagline, brand colour, logo and the certificate issuer line. The header, footer, About page, page titles and certificates change for everyone at once. "Back to Brana STEM" undoes it. (The name under the app icon on phones stays "Brana STEM".)

## Lab reports, challenges and badges

- Under every lab there is a **📝 Lab report** drawer: hypothesis, method, snapshots of the simulation, the data table, conclusion. Print it as a PDF, save it to the profile, or hand it in. Drafts stay in the browser, even offline.
- **Class → Challenges** (teachers): make a challenge from a lab. *Number answers* (e.g. "volume of revolution of y = x² from 0 to 1" = 0.628) and *lab missions* are graded automatically; *lab reports* you mark yourself. Passing gives the badge you chose; badges show on the student's CV. The table at the bottom is the class progress: print it as a grade sheet or download CSV.

## Blog

Everyone with an account can write posts (**Blog → Write a post**) with a cover picture and tags; anyone can read published posts, and logged-in users can like and comment. Teachers and the admin can hide or delete any post or comment.

## Simulation library and bulk import

- **Simulations → Simulation library**: 37 free simulations from PhET and Falstad. The admin can add any of them to a subject with one click. They need the internet; our own labs work offline.
- **Admin → Users → Import students (CSV)**: a whole class at once. Columns `full_name, username, password, grade, class_code` (only the name is needed). Print the login slips at the end.
- Shared computers with bad internet: lab time that cannot be saved waits in the browser and is sent later. Students can also use **My profile → Progress file** to carry it on a USB stick.

## If something goes wrong

**"The server did not answer", "error 401", or students cannot open the site:** Netlify's *Visitor access* is locking the site to your Netlify team. Open Netlify → your project → **Project configuration → Access & security → Visitor access**, and set **Team login protection** to **Non-production deploys only** (or turn it off). Then reload the site. The live site must be open to everyone, because students log in with the club's own accounts.

- **A button does nothing after an update**: the browser is still using old files. Press **Ctrl + Shift + R** (or clear the browser cache) once.

Log in as an admin and open **/#setup** first: it checks every connection.
- **Website mode: DEMO**: `SUPABASE_URL` or `SUPABASE_ANON_KEY` is missing in Netlify, or you didn't redeploy after adding them.
- **"Wrong username or password"**: before the first admin exists, create the admin on /#setup. After that, another admin (or Supabase → Authentication → Users) resets the password.
- **"The setup code is wrong"**: type exactly the `SETUP_CODE` value from Netlify (it is case-sensitive).
- **"The AI service is not active yet"**: do one production deploy and check the plan has AI features.
- **Python never finishes loading**: the network may block cdn.jsdelivr.net. Try another network once.
- **Backups**: Supabase → Database → Backups. Also download CSVs from the Students page now and then.

## Keeping it safe

- Students see only their own progress, results and submissions. Teachers see everyone's.
- Exam answers never reach students' browsers. Students cannot give themselves grades.
- The service_role key and SETUP_CODE live only in Netlify (marked secret). The /#setup page never shows keys, names or emails, and the server only answers it for a logged-in admin (or before the first admin exists).
- If a secret key leaks, create a new one in Supabase, update Netlify and redeploy.
