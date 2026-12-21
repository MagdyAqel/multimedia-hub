# Multimedia Hub — مُلتقى الوسائط المتعددة

An educational platform for university students: courses organized by academic year and
semester, chapters, lectures, summaries, previous exams, PDF/PowerPoint preview and download,
interactive quizzes (practice and timed exam modes) with **server-side grading**, bookmarks,
mistakes review and a personal progress dashboard. Administrators manage all content, question
banks (with CSV/JSON import), publication and user roles.

منصة تعليمية لطلاب الجامعة: مقررات مرتبة حسب السنة والفصل، محاضرات وملخصات وامتحانات سابقة،
معاينة وتنزيل ملفات PDF و PowerPoint، اختبارات تفاعلية بوضعي التدريب والامتحان الموقوت مع تصحيح على
الخادم، ولوحة تحكم للمشرفين. الواجهة بالعربية (افتراضيًا، من اليمين لليسار) وبالإنجليزية.

| | |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4, TanStack Query, React Router |
| Backend | Supabase (PostgreSQL, Auth, Storage, Row Level Security, RPC functions) |
| Hosting | Vercel (static SPA) |
| Tests | Vitest + Testing Library (unit/component), SQL tests on PostgreSQL, Playwright e2e smoke test |

See **[PLAN.md](PLAN.md)** for the architecture and implementation plan, and
**[docs/CODEX_PROMPT.md](docs/CODEX_PROMPT.md)** for a ready-to-use prompt to continue development with Codex.

---

## Features

**Students**
- Browse courses by academic year and semester; course pages with chapters, resources, previous exams and quizzes.
- Preview PDFs in the browser; PowerPoint/Word previews via Office Online (opt-in, see *Privacy notes*); download any file.
- Search published resources by English title, Arabic title, or description. Filter by type and course, and load more results as needed. Course resources and saved resources also load in pages.
- Quizzes with multiple-choice and true/false questions:
  - **Practice mode**: immediate feedback and explanation after each answer (answer locks after feedback).
  - **Exam mode**: countdown timer synced to the server clock, answers saved progressively, auto-submit at 0, deadline enforced by the database.
  - Randomized question order / random subset per attempt / shuffled options.
  - Automatic server-side grading and full answer review with explanations.
- Bookmarks (questions and resources), incorrect-answer review, “practice my mistakes”.
- Dashboard: attempts, average/best score, score trend, in-progress attempts, progress per course calculated by the database.
- Edit your full name and preferred language in your profile. Your saved language is applied after sign-in.

**Administrators** (`/admin`)
- Create, edit, delete, publish/unpublish courses, chapters, resources (lectures, summaries, previous exams) and quizzes.
- Upload files to Supabase Storage (PDF, PPT/PPTX, DOC/DOCX, images; 50 MB max).
- Question bank editor (MCQ with 2–8 options, true/false, points, explanation).
- Quiz analytics count finalized attempts that presented each question and show the percentage correct, including unanswered questions in the denominator. The quiz editor also lists individual attempts.
- Attach private PNG, JPEG, or WebP images up to 5 MB to quiz questions.
- Reorder chapters, resources, and questions. Select courses or course items for bulk publication, filter the question bank, and duplicate quizzes as drafts with their question images.
- Import questions from **CSV** or **JSON** (validated in the browser *and* again in the database; all-or-nothing).
- Manage user roles (student ↔ admin).

**Platform**
- Arabic (default, RTL) and English (LTR) with logical CSS properties; light and dark mode.
- Responsive from 320 px phones to desktops.
- Low bandwidth: system fonts only, route-level code splitting, cached queries, debounced search, ~20 KB gzip app shell + shared vendor chunks.
- After the production app loads online once, the app shell and public demo files can load from cache. Private Supabase data, signed files, and live quizzes require a connection.
- Accessibility: skip link, landmarks, labelled form controls, native `<dialog>`, ARIA tabs with keyboard navigation, progress bars, live regions, visible focus, reduced-motion support.
- Loading, empty and error states on every data view.

---

## Project structure

```
├── PLAN.md                     implementation plan
├── src/
│   ├── App.tsx                 providers + routes (lazy-loaded pages)
│   ├── api/                    data access (Supabase queries/RPC + TanStack Query hooks)
│   ├── components/ui/          reusable UI kit (Button, Card, Badge, Field, Dialog, states…)
│   ├── components/             layout, guards, course/quiz/resource components, preview
│   ├── lib/                    supabase client, env, auth, i18n (ar/en), theme, import parsers, stats…
│   ├── pages/                  student pages
│   ├── pages/admin/            admin pages and forms
│   └── test/                   test setup and helpers
├── supabase/
│   ├── migrations/             SQL migrations (schema, RLS, quiz RPCs, storage, reference data)
│   ├── seed.sql                clearly-labelled DEMO data
│   ├── config.jsonc            Supabase CLI config for the local stack
│   └── tests/                  database test runner + SQL tests
├── e2e/smoke.mjs               end-to-end smoke test (Playwright, local Supabase)
├── public/demo/                DEMO files used by the seed data
├── scripts/                    helper scripts (demo file generator)
├── .env.example                public environment variables
└── vercel.json                 SPA rewrites + security/cache headers
```

---

## Database & security design

Tables (all in `public`, all with **RLS enabled**): `profiles`, `academic_years`, `courses`, `chapters`,
`resources`, `quizzes`, `questions`, `question_options`, `quiz_attempts`, `attempt_answers`,
`question_bookmarks`, `resource_bookmarks`, `resource_progress`.

- **Roles**: `profiles.role` is `student` (default for every sign-up) or `admin`. Students can only update
  `full_name` and `preferred_locale` (column-level privileges), so they cannot promote themselves.
  Admins change roles through `set_user_role()`, which refuses to change the caller's own role.
- **Published content**: anonymous visitors and students see only published courses/chapters/resources/quizzes;
  drafts are visible to admins only.
- **Answer keys**: `questions` and `question_options` are readable by admins only. Students receive questions
  exclusively through `SECURITY DEFINER` RPCs that strip `is_correct` and `explanation`.
- **Server-side quiz engine** (`supabase/migrations/*_quiz_functions.sql`):
  `start_quiz_attempt`, `get_attempt`, `answer_question`, `submit_quiz_attempt`, `get_attempt_review`,
  `start_mistakes_practice`, `get_incorrect_answers`, `get_bookmarked_questions`.
  Exam answers are stored without correctness until submission; grading, scoring and deadline enforcement
  (30 s grace window) happen in Postgres. Restarting an unfinished exam resumes it instead of re-rolling questions.
- **Private data**: attempts, answers, bookmarks and progress are visible only to their owner (admins can audit).
- **Storage**: private bucket `course-files` (50 MB, PDF/Office/image MIME allow-list). Signed-in users can read
  an object only if it belongs to a published resource; uploads/updates/deletes are admin-only. Files are served
  via short-lived signed URLs.
- **Keys**: the browser uses only the public anon/publishable key. No service-role/secret key exists anywhere in
  the frontend (a unit test enforces this).

---

## Local development

Requirements: Node.js 20+, and for the local database either Docker (Supabase CLI) or PostgreSQL 15+ binaries (DB tests only).

```bash
npm install
```

### Option A — full local Supabase stack (recommended)

```bash
npx supabase start          # starts Postgres, Auth, REST, Storage in Docker; applies migrations + seed
```

Copy the printed **API URL** and **publishable/anon key** into `.env.local`:

```bash
cp .env.example .env.local   # then edit the two values
```

```bash
npm run dev                  # http://localhost:5173
```

Email confirmation is disabled for the local stack, so sign-ups log in immediately. Make yourself an
administrator (see “Promote the first administrator” below, using `npx supabase db` or `psql` on port 54322).

Within Codex Cloud, open **Desktop** in the side panel and use Chromium at `http://localhost:5173/`.
For Codex Local, run the same commands from the project folder on your machine. Use the API URL
and public anon/publishable key printed by your own local Supabase instance in `.env.local`.
See [SECURITY.md](SECURITY.md) and [PRIVACY.md](PRIVACY.md) for the current access model and
privacy work required before publication.

### Option B — use your hosted Supabase project

Put your project's URL and anon key in `.env.local` and run `npm run dev`.

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server |
| `npm run build` | Type-check + production build into `dist/` |
| `npm run preview` | Serve the production build |
| `npm run lint` | oxlint |
| `npm run typecheck` | TypeScript project build (no emit) |
| `npm test` | Unit + component tests (Vitest, jsdom) |
| `npm run test:db` | Applies all migrations + seed to a throw-away PostgreSQL cluster and runs the SQL security/grading tests |
| `npm run test:e2e` | Playwright smoke test against `npm run preview` + local Supabase (install Chromium with `npx playwright install chromium`) (see header of `e2e/smoke.mjs`) |
| `npm run db:types` | Regenerate the checked-in TypeScript database types from the running local Supabase stack after applying migrations |
| `npm run db:start` / `npm run db:reset` | Start the local Supabase stack / re-apply migrations + seed |
| `npm run demo:files` | Regenerate the demo PDF/PPTX files in `public/demo` (needs `reportlab`, `python-pptx`) |

---

## Demonstration data

`supabase/seed.sql` contains **fictional demo content**, clearly labelled:
- every demo course has `is_demo = true` and titles prefixed with `[DEMO]` / `[تجريبي]` (the UI shows a “Demo” badge);
- 5 courses across years 1–4 (one unpublished to demonstrate drafts), chapters, lectures, summaries, previous exams
  (files in `public/demo/`), and 2 quizzes (one draws 4 random questions from a bank of 6).

Remove all demo content at any time:

```sql
delete from public.courses where is_demo;
```

---

## Setup that requires your action

These steps need your accounts and cannot be done from the repository.

### 1. Create the Supabase project
1. Create a project at <https://supabase.com/dashboard> (choose a region close to your students).
2. **Apply the migrations** — either:
   - with the CLI: `npx supabase login`, `npx supabase link --project-ref <your-ref>`, `npx supabase db push`; or
   - in the dashboard **SQL Editor**, run each file in `supabase/migrations/` **in filename order**.
3. *(Optional)* load the demo data: run `supabase/seed.sql` in the SQL Editor (or `npx supabase db push --include-seed`).
4. Check **Storage**: the bucket `course-files` is created by the migration (private, 50 MB limit). If your plan's
   global upload limit is lower than 50 MB, raise it under *Storage → Settings* or lower the bucket limit.

### Optional quiz maintenance schedule

New quiz starts are limited to 20 per account in a rolling hour. An existing exam can
still be resumed. With `pg_cron` enabled, the migration schedules hourly maintenance
to grade and expire overdue exams after the existing grace period and remove practice
attempts older than 90 days. If scheduling was unavailable during migration, enable
`pg_cron` and schedule `select public.maintain_quiz_attempts()` as the database owner.

### Optional question images

The question image bucket is created by the migration. To enable signed image URLs, add
a Supabase Vault entry named `question_media_storage_url` with the trusted Storage API
base URL. Use `https://<project-ref>.supabase.co/storage/v1` in hosted Supabase and
`http://supabase_storage_multimedia-hub:5000` in the local Docker stack. The database
forwards the requesting user's authorization to this endpoint, so use only the Storage
API for the same project. Keep `http` enabled in Supabase. The frontend needs no
additional environment variables. If a quiz uses images without this configuration,
questions still load and display an image-unavailable message.

### 2. Configure Authentication
In *Authentication → URL Configuration*:
- **Site URL**: your production URL, e.g. `https://multimedia-hub.vercel.app`
- **Redirect URLs**: add `https://<your-domain>/**` and `http://localhost:5173/**` (needed for email confirmation and password reset).

In *Authentication → Providers → Email*: keep **Confirm email** enabled for production. For real email
delivery at scale, configure a custom SMTP server (*Authentication → Emails → SMTP*); Supabase's built-in
sender is rate-limited and meant for testing.

### 3. Promote the first administrator
Sign up in the app, then run in the SQL Editor (it runs as the database owner, which bypasses the
column restriction that stops students from promoting themselves):

```sql
update public.profiles set role = 'admin' where email = 'you@university.edu';
```

Further admins can be managed from **Admin → Users**.

### 4. Deploy to Vercel
1. Import the GitHub repository in Vercel (*Add New → Project*). Framework preset: **Vite** (also set in `vercel.json`).
2. Add the environment variables (Production + Preview):
   - `VITE_SUPABASE_URL` = *Project Settings → API → Project URL*
   - `VITE_SUPABASE_ANON_KEY` = the **anon / publishable** key (**never** the `service_role` / secret key)
3. Deploy. `vercel.json` provides SPA rewrites, long-term caching for hashed assets and security headers.
4. Add the Vercel domain to the Supabase Auth URLs (step 2).

### 5. GitHub
- CI (`.github/workflows/ci.yml`) runs lint, type-check, unit tests, build, database tests, and the Playwright smoke test against local Supabase on every PR.
- Recommended: protect `main` and require the CI checks.

---

## CSV / JSON question import

CSV header (columns `option_a` … `option_h` are optional; use as many as needed):

```csv
type,prompt,option_a,option_b,option_c,option_d,correct,explanation,points
mcq,"Which of these is a continuous medium?",Text,Image,Video,Vector graphic,C,"Video changes over time.",1
true_false,"JPEG is a lossless format.",,,,,false,"Baseline JPEG is lossy.",1
```

- `type`: `mcq` or `true_false` (aliases: `multiple_choice`, `tf`).
- `correct`: for MCQ a letter (`A`–`H`), a 1-based number, or the exact option text; for true/false `true`/`false` (also `صح`/`خطأ`).
- `points`: 1–100 (default 1).

JSON: an array (or `{ "questions": [...] }`) of

```json
{ "type": "mcq", "prompt": "2 + 2 = ?", "options": [{ "label": "3" }, { "label": "4", "is_correct": true }], "explanation": "", "points": 1 }
```

Options may also be plain strings with `"correct": "B"`; true/false questions may omit options and give `"correct": true`.
The admin UI offers a downloadable CSV template.

---

## Privacy notes

- PowerPoint/Word previews use Microsoft Office Online, which receives a temporary (signed) link to the file.
  The preview only loads after the user clicks *Preview with Office Online*; downloading never involves a third party.
- Theme and language choices are stored in `localStorage` (UI preferences only). All educational data, accounts,
  attempts, bookmarks and progress live in the Supabase database.

---

## Testing summary

- `npm test` — 52 unit/component tests (import parsing & validation, stats, timer clock-skew correction,
  search sanitizing, error mapping, i18n parity/RTL switching, UI states, tabs keyboard support, page states,
  and guards that no privileged key or answer-key table is used by student code).
- `npm run test:db` — 126 SQL assertions: RLS for anon/student/admin, answer-key protection, role escalation,
  exam/practice flows, server grading, deadline expiry, randomized subsets, mistakes/bookmarks, admin import
  validation and rollback, storage policies, cascade deletes, demo clean-up.
- `npm run test:e2e` — browser smoke test of the main student and admin journeys against local Supabase. The smoke test also runs axe checks in Arabic and English, light and dark mode.
