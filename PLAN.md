# Multimedia Hub — مُلتقى الوسائط المتعددة · Implementation Plan

## 0. Repository inspection (starting point)

The repository `MagdyAqel/multimedia-hub` was **empty** (no commits, no files, no default
branch content). Everything below is built from scratch.

## 1. Goals

An educational platform for university students that lets them:

- browse courses by academic year and semester, with chapters, lectures, summaries and previous exams;
- preview and download PDF / PowerPoint files;
- practise with quizzes (MCQ + true/false) in **practice mode** (instant feedback) or **exam mode** (countdown timer);
- review mistakes, bookmark questions and track progress on a personal dashboard;

and lets administrators manage all content, quizzes, question banks (with CSV/JSON import),
publication status and user roles.

## 2. Architecture

| Layer | Choice | Why |
| --- | --- | --- |
| UI | React 19 + TypeScript + Vite | Fast dev server, code splitting, typed |
| Styling | Tailwind CSS v4 (logical properties `ms-/me-/ps-/pe-/start-/end-`) | RTL/LTR from the same markup, tiny CSS output |
| Routing | `react-router` with `React.lazy` per route | Admin and quiz code is only downloaded when used |
| Data | `@supabase/supabase-js` + TanStack Query | Caching and de-duplication of requests (low bandwidth), built-in loading/error states |
| Backend | Supabase Postgres + Auth + Storage | Real cloud database, no mock auth, no localStorage data store |
| Server logic | Postgres `SECURITY DEFINER` functions (RPC) | Quiz attempt creation, grading and answer-key access happen **inside the database**, never in the browser |
| Hosting | Vercel (static SPA + rewrites) | `vercel.json` included |

The browser only ever holds the **anon (publishable) key**. The service-role key is never used
by the frontend and is not referenced anywhere in `src/`.

## 3. Data model (normalized)

```
auth.users ─1:1─ profiles (role: student | admin)
academic_years ─1:N─ courses ─1:N─ chapters
courses ─1:N─ resources (kind: lecture | summary | previous_exam | other; optional chapter)
courses ─1:N─ quizzes (optional chapter) ─1:N─ questions ─1:N─ question_options
profiles ─1:N─ quiz_attempts ─1:N─ attempt_answers
profiles ─N:M─ resources   via resource_bookmarks, resource_progress
profiles ─N:M─ questions   via question_bookmarks
```

Key rules:

- `question_options.is_correct` and `questions.explanation` are the **answer key**. Students have
  no direct `SELECT` on `questions`/`question_options`; they only receive questions through RPCs
  that strip the key.
- `attempt_answers.is_correct` is `NULL` for exam-mode answers until the attempt is graded.
- Every content row has `is_published`; drafts are invisible to students (RLS).

## 4. Security plan

1. **RLS enabled on every table** in `public`; explicit `GRANT`s per role (`anon`, `authenticated`).
2. Roles: `profiles.role` (`student` default, `admin`). `public.is_admin()` is a `SECURITY DEFINER`
   helper used by policies. Students cannot change their own role (column-level privileges:
   only `full_name` and `preferred_locale` are updatable).
3. Quiz flow RPCs:
   - `start_quiz_attempt(quiz, mode)` – picks (optionally random) questions, stores them on the attempt, sets the deadline.
   - `get_attempt(attempt)` – resume an in-progress attempt (no answer key).
   - `answer_question(attempt, question, option)` – practice: returns feedback once (answer is locked); exam: just saves.
   - `submit_quiz_attempt(attempt)` – grades on the server, enforces the deadline (+ small grace window).
   - `get_attempt_review(attempt)` – correct answers + explanations, only after submission.
   - `get_incorrect_answers()`, `get_bookmarked_questions()` – review helpers.
4. Admin RPCs: `admin_save_question`, `import_questions` (atomic, validated), `set_user_role`.
5. Storage: private bucket `course-files`. Signed URLs only. Read allowed for signed-in users
   when the object belongs to a published resource; write/delete admin-only. MIME and size limits on the bucket.
6. No privileged key in the frontend; `.env.example` contains only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.

## 5. Frontend structure

```
src/
  app/            App shell, router, providers
  components/ui/  Button, Card, Badge, Input, Select, Spinner, Skeleton, EmptyState, ErrorState, Dialog …
  components/     Header, footer, toggles, route guards, file preview
  lib/            supabase client, env, i18n (ar/en), theme, auth, formatting, import parsers, stats
  api/            typed data-access + TanStack Query hooks
  pages/          student pages
  pages/admin/    admin pages (lazy chunk)
```

## 6. Milestones

1. ✅ Scaffold (Vite, TS, Tailwind, lint, test runner), PLAN.md.
2. ✅ SQL migrations: schema, RLS, RPCs, storage; seed with clearly labelled **[DEMO]** data.
3. ✅ Database tests against a real local Postgres 16 with a minimal Supabase shim (`npm run test:db`).
4. ✅ App shell: i18n (Arabic default, RTL), theme (light/dark), auth (Supabase), guards.
5. ✅ Student: catalogue (year/semester), course page, resource search & filters, preview/download.
6. ✅ Quizzes: practice + exam modes, timer, server grading, review, bookmarks, mistakes.
7. ✅ Dashboard with progress and performance stats.
8. ✅ Admin: courses, chapters, resources/uploads, quizzes, question editor, CSV/JSON import, publication, users.
9. ✅ Unit/component tests (Vitest + Testing Library), production build, README, `.env.example`, `vercel.json`, CI workflow.
10. Generate TypeScript database types from the migrated local Supabase stack (`npm run db:types`).
11. Account profile with full name and a language preference synced on sign-in.
12. Server-side resource pagination and indexed substring search across both languages.
13. Dashboard resource progress aggregated by a caller-scoped database RPC.
14. Admin quiz analytics with question performance and a paginated attempts table.
15. Admin ordering, bulk publication, question bank filters, and quiz duplication.
16. Private question images with short-lived Storage URLs issued through an attempt-scoped RPC.
17. Rate-limited quiz starts and optional scheduled attempt maintenance.
18. Offline app shell and public demo file caching for production builds.
19. Browser smoke test against the production build and Supabase in GitHub Actions.
20. Automated accessibility checks for student and admin pages in Arabic and English, with both themes.
21. ⏭ Later: Edge-Function-based analytics, rich-text explanations, e2e tests against a staging project.

## 7. Testing strategy

- **Unit**: CSV/JSON import validation, stats aggregation, time formatting, i18n dictionary parity.
- **Component**: UI states (loading / empty / error), language/RTL switching, quiz option rendering.
- **Database**: run every migration + seed on Postgres 16, then assert RLS (anon/student/admin), that
  students cannot read answer keys, that grading is correct, deadline enforcement, role escalation is blocked,
  and storage policies.
- **Build**: `npm run build` (type-check + Vite production build).

## 8. External configuration needed (owner action)

See README → “Setup that requires your action”: create the Supabase project, apply migrations,
configure Auth URLs, promote the first admin, set Vercel env vars, connect the GitHub repo to Vercel.
