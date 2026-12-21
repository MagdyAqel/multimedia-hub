# طلب متابعة المشروع عبر Codex

انسخ النص الموجود داخل الإطار أدناه كما هو وألصقه في Codex بعد ربطه بمستودع
`MagdyAqel/multimedia-hub`، واختر الفرع الذي دُمج فيه هذا العمل (`main` بعد دمج طلب السحب، أو
`claude/optimistic-babbage-ssnub4` قبل الدمج). يمكنك حذف أي مهمة من القائمة لا تريدها أو تغيير ترتيبها.

---

```text
You are continuing development of "Multimedia Hub — مُلتقى الوسائط المتعددة", an educational web platform
for university students. The initial version is already implemented and tested in this repository.
Read PLAN.md and README.md first, then inspect the code before changing anything.

## Stack (do not change)
React 19 + TypeScript + Vite, Tailwind CSS v4, TanStack Query, react-router, Supabase (Postgres, Auth,
Storage, RLS, RPC), Vercel. Tests: Vitest + Testing Library (src/**/*.test.ts[x]), SQL tests
(supabase/tests, run with `npm run test:db`), Playwright smoke test (e2e/smoke.mjs).

## Repository map
- src/api/        data access + TanStack Query hooks (catalog.ts, student.ts, quiz.ts, admin.ts)
- src/lib/        supabase client, env, auth, i18n (ar.ts / en.ts), theme, questionImport, stats, quizTimer
- src/components/ reusable UI kit in components/ui, layout, guards, domain components
- src/pages/      student pages; src/pages/admin/ admin pages and forms
- supabase/migrations/ schema, RLS, quiz RPCs, storage, reference data (timestamped files)
- supabase/seed.sql   DEMO data (is_demo = true, titles prefixed [DEMO]/[تجريبي])

## Non-negotiable rules
1. Security invariants must stay true:
   - RLS enabled on every public table; explicit GRANTs per role.
   - Students never read `questions` / `question_options` directly; quiz content reaches students only
     through SECURITY DEFINER RPCs that strip `is_correct` and `explanation`.
   - Grading, scoring and deadlines are enforced in Postgres, never in the browser.
   - Students cannot change their own role; only the public anon/publishable key is used in the frontend.
     Never add a service_role/secret key, `VITE_` secret or any privileged key to frontend code.
   - Storage bucket `course-files` stays private; files are served with signed URLs.
2. Never edit an existing migration. Add a new file in supabase/migrations/ named
   YYYYMMDDHHMMSS_description.sql, with RLS + grants + `set search_path = ''` for functions, and add
   SQL assertions for it to supabase/tests/ (use the helpers tests.ok / tests.throws / tests.as_user).
3. Every user-facing string goes through i18n: add the key to src/lib/i18n/en.ts AND ar.ts (the parity
   test fails otherwise). Arabic is the default language (RTL). Use logical Tailwind classes
   (ms-/me-/ps-/pe-/start-/end-, `directional` icons), never left/right-specific ones.
4. Every data view needs loading, empty and error states (LoadingState / EmptyState / ErrorState).
5. Keep accessibility: labelled controls (Field), keyboard support, visible focus, aria attributes.
6. Keep it light for low-bandwidth users: no web fonts, no heavy UI libraries, lazy-load new routes.
7. Do not use mock authentication or localStorage as a data store (localStorage is only for UI
   preferences). Demo data must remain clearly labelled.
8. Small, focused commits. Do not commit .env files or secrets.

## Tasks (in priority order — finish, test and commit each one before the next)
1. Generated database types: add `npm run db:types` (`supabase gen types typescript --local >
   src/lib/database.types.ts`), type the Supabase client with it, and remove the casts / handwritten
   row types in src/lib/types.ts that become redundant. Keep RPC payload types.
2. Profile page (/profile): edit full name and preferred language; sync `profiles.preferred_locale` with
   the I18nProvider on sign-in; show the account email; link from the header.
3. Server-side pagination and search: paginate resources on the course, search and bookmarks pages
   (range + "load more"); add a migration with a pg_trgm index or a generated tsvector column for
   title_en/title_ar/description and use it from the search page.
4. Dashboard aggregates via RPC: replace the client-side loading of up to 1000 resources with a
   `get_my_progress()` SECURITY DEFINER function returning per-course done/total counts; add SQL tests.
5. Admin quiz analytics: an admin-only RPC returning per-question attempt count and % correct, shown in
   the quiz editor; plus a per-quiz attempts table (student name, mode, score, date).
6. Admin quality of life: reorder chapters/resources/questions (up/down buttons that update sort_order),
   bulk publish/unpublish, search/filter in the question bank, duplicate a quiz.
7. Question media: optional image per question stored in a new private bucket `question-media` with the
   same policy model (readable only when the question belongs to an available quiz, admin-only writes);
   return signed URLs from the RPCs.
8. Maintenance: a migration that schedules (pg_cron, if available — document it as optional) the expiry of
   abandoned in-progress exam attempts and deletion of practice attempts older than N days; rate-limit
   `start_quiz_attempt` (e.g. max 20 attempts per user per hour) with a clear error code + translations.
9. Offline/low-bandwidth: add a small service worker (vite-plugin-pwa or hand-written) that caches the app
   shell and demo assets only — never API responses containing private data.
10. CI end-to-end job: in .github/workflows/ci.yml add a job that runs `npx supabase start`, builds with the
    local keys, serves `vite preview` and runs `node e2e/smoke.mjs` with Playwright installed.
11. Accessibility audit: add @axe-core/playwright checks to the e2e test for the main pages (ar + en,
    light + dark) and fix every violation.

## Definition of done for every task
- `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` and `npm run test:db` all pass.
- New logic has unit tests; new SQL has assertions in supabase/tests; UI works in Arabic RTL and English
  LTR, light and dark mode, on mobile (390 px) and desktop.
- README.md (and PLAN.md milestones) updated when behaviour, setup or commands change.
- Report at the end: what changed, which commands you ran with their results, and anything that needs
  manual configuration in Supabase or Vercel.
```
