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

## 9. المرحلة الثانية

تبدأ المرحلة من التطبيق الحالي وترحيلات قاعدة البيانات وبيانات العرض وإصلاح اتصال المعاينة المحلي. تبقى المسارات الحالية متاحة. كل إضافة إلى نموذج البيانات تأتي بترحيل مستقل، ولكل بيانات شخصية سياسة RLS تقيد القراءة والكتابة بصاحبها.

| المرحلة | العمل ومعيار القبول | الحالة |
| --- | --- | --- |
| 1 | فصل غلاف الإدارة عن تنقل الطلاب، لوحة إدارة مركزية، توجيه حسب الدور، مدخل للمشرف إلى واجهة الطالب بحسابه، وإصلاح عرض 390 بكسل. التحقق من منع الطالب من الإدارة. | منفذة في الجولة الأولى |
| 2 | قائمة جانبية قابلة للطي وتنقل جوال وتصميم مشترك ثنائي اللغة. تنظيم المكتبة بحسب السنة والفصل والمساق والشابتر مع متابعة الدراسة والمحفوظات. | منفذة جزئيًا. أُضيفت القوائم والهوية وبداية تحديث الصفحات |
| 3 | حاسبة العلامات والمعدل بأنظمة قابلة للتهيئة، وأهداف الفاينل، ومؤقت يعمل بالطوابع الزمنية ويحفظ الجلسات. اختبارات للحسابات والاستعادة. | أُضيفت ورقة العلامات الخاصة وحساب الفصلي والتراكمي ومؤقت فردي مع سجل الجلسات. رُبطت الجلسة بالمهمة بعد إضافة التقويم الخاص في المرحلة 4. |
| 4 | مساقاتي، المهام والمواعيد والتقويم، خطة تُوزّع حسب السعة والأولويات، ملاحظات خاصة، وتذكيرات داخل المنصة. اختبارات العزل عبر حسابين. | بدأت بقائمة تقويم خاصة بالمهام والامتحانات والمواعيد وربط جلسات التركيز بالمهام. |
| 5 | خيارات بناء الاختبار وأنواع الأسئلة ومصادرها، الطابور التحريري للبلاغات والاعتماد، وتحليلات حسب الشابتر والموضوع. مفاتيح الإجابة في الخادم. | متبقية |
| 6 | استخراج وفهرسة الملفات المصرّح بها، توليد مسودات الأسئلة ومراجعتها، ومساعد استرجاع بمراجع وحدود استخدام وطبقة مزود قابلة للتبديل. وضع غير مهيأ صريح عند غياب المزود. | متبقية |
| 7 | إدارة البطاقات المعتمدة والشخصية، الصور والتكرار المتباعد والخرائط المفاهيمية. | متبقية |
| 8 | سجل الطالب وتقارير أسبوعية وشهرية، وإحصاءات استخدام الإدارة وإعدادات الهوية. | متبقية |
| 9 | مراجعة تكاملية، تشغيل محلي موثق، ومعاينة Chromium ولقطات من Playwright. | متبقية |

لكل تسليم نتحقق من الوحدة والأنواع والبناء وPostgreSQL والمتصفح، ومن العربية والإنجليزية والاتجاهين والوضعين الفاتح والداكن، ونرفع الالتزامات إلى فرع التطوير وطلب السحب رقم 1. التشغيل في هذه المرحلة يستخدم Supabase المحلي. تُؤجّل إضافات PWA والنشر وتطبيقات الجوال.

### معايير قبول الواجهات وترتيب الاعتماديات

- لكل إجراء موضع واضح في الصفحة أو المسار القائم. تُستخدم عناصر التصميم والقوائم المشتركة، وتُجمع الإجراءات المرتبطة، وتظهر الخيارات المتقدمة عند الحاجة. تُزال العناوين والأزرار المكررة قبل اعتماد الواجهة.
- تُراجع كل واجهة على الجوال والكمبيوتر للتحقق من وضوح الإجراء الأساسي، وسهولة العثور على الوظائف الثانوية، وعدم التداخل أو التمرير الأفقي أو قص المحتوى. يشمل القبول حالات التحميل والفراغ والخطأ، والتنقل بلوحة المفاتيح، واللغتين والوضعين.
- يبدأ العمل بتحسين المسارات القائمة باستخدام البيانات الحالية. تُعرّف حقول سنة الامتحان ونوعه وقيمهما الاختيارية قبل إضافة فلاترهما، مع إبقاء النماذج القديمة قابلة للعرض. تسبق ترحيلات البيانات وسياسات عزل المالك أي حفظ للعلامات والجلسات والمهام والخطط الخاصة.
- تسبق صلاحيات المحتوى والتحقق على الخادم إجراءات الاعتماد الإدارية. تسبق فهرسة المصادر المصرح بها وحدود الاستخدام والموافقة واجهات الذكاء الاصطناعي. تبنى التقارير على البيانات المعتمدة من مراحلها السابقة، وتُعرض التجميعات الإدارية دون البيانات الشخصية.
- تُحفظ التسليمات المكتملة وإصلاحات المعاينة السابقة. تُدمج أي إضافة لاحقة في المرحلة والمسار المسؤولين عنها.

### اشتراطات الخصوصية قبل النشر

- جرد الجداول وسياسات RLS الحالية، وفصل دور الطالب عن مشرف المحتوى ومدير المنصة. حصر إدارة الحسابات والأدوار بمدير المنصة، والتحقق من MFA على الخادم قبل العمليات الإدارية.
- حصر العلامات والمعدل والملاحظات والخطط والملفات الشخصية والمحادثات بصاحب الحساب. اعتماد التجميع عند عرض إحصاءات الإدارة، وتسجيل العمليات الحساسة دون أسرار أو محتوى خاص.
- توفير سياسة خصوصية وشروط بالعربية، وتوثيق التصدير والحذف والاحتفاظ، ومراجعة تدفقات التخزين والاستعادة والخروج. لا يطلب التسجيل رقم هاتف أو رقمًا جامعيًا.
- وضع الموافقة وحدود الاستخدام وتصفية البيانات الشخصية قبل إرسال أي محتوى إلى مزود ذكاء اصطناعي. تطبق الاستعادة RAG صلاحية المصدر والمستخدم، ويعامل نص الملفات كبيانات.
- اختبار واجهة API مباشرة بحسابي طالب ودوري الإدارة، وتوثيق حالات الرفض في SECURITY.md وPRIVACY.md قبل أي نشر.

### نتائج مراجعة التصميم

- البدء بالهوية المشتركة، الصفحة الرئيسية، نماذج المصادقة، بطاقات المساقات، والقائمة الجانبية للطالب. استخدام لقطات النسخة السابقة للمقارنة.
- مراجعة PDF من المتصفح مع انتظار استجابة المستند قبل الالتقاط. اختبار التجاوب من 320 إلى 1920 بكسل عبر اللغات والسمات.
- أضيفت تصفية مواد المساق حسب نوع المحتوى من المصدر قبل تقسيم النتائج إلى صفحات، مع إبقاء لوحة تقدم المساق وعدد مواده ثابتين.
- تنفيذ التصفية المتقدمة ورفع الملفات المتعدد وحقول بنك الأسئلة وصفحات الأدوات بالتنسيق مع ترحيلات ومراحل الوظائف المقابلة.

تمت إضافة صفحات الخصوصية والشروط، ووثائق الأمان، وفحص RLS لكل جداول التطبيق العامة. تبقى أدوار الإدارة المنفصلة وMFA وسجل التدقيق وأدوات حقوق البيانات ضمن متطلبات القبول.

### اعتماديات الملف الشخصي والتعاون

- **المرحلة 2 · الملف الشخصي.** توسيع صفحة الحساب الحالية لتخصيص الاسم الظاهر والصورة الرمزية المرسومة وخلفيتها، وإدارة اسم مستخدم فريد والتحقق من توفره. يبقى البريد حقلاً منفصلاً خاصًا بالحساب. تبدأ قابلية العثور على الحساب واستقبال الدعوات مغلقتين.
- **المرحلة 4 · الأصدقاء والدعوات.** بعد اعتماد الملف والخصوصية، يُضاف البحث المطابق لاسم المستخدم للحسابات التي تسمح بالظهور، وطلبات الصداقة وقبولها ورفضها وإدارة الأصدقاء ودعوات الدراسة. تسبق ضوابط الحظر والإبلاغ وتقييد المعدل إتاحة الدعوات. يعرض البحث أقل قدر من بيانات الهوية ولا يعرض البريد أو البيانات الدراسية.
- **المرحلتان 3 و4 · غرف الدراسة.** يُعاد استخدام منطق Pomodoro بعد إنجازه، مع موعد انتهاء موثوق من الخادم ومزامنة بين الأعضاء. تُضاف غرف خاصة بالدعوة تحمل اسمًا ومساقًا وشابترًا، وتعرض الأسماء والصور الرمزية والأهداف، وتدعم إدارة العضوية والمغادرة والحذف. تُقيّد المحادثة النصية والقنوات الخاصة في Supabase Realtime بعضوية مثبتة في قاعدة البيانات. تخضع مشاركة الملفات لصلاحية المصدر حتى داخل الغرفة.
- **المرحلة 5 · التدريب الجماعي.** ربط الغرفة بتدريب الاختبارات الحالي بعد اكتمال تخصيصه. تُحفظ نتيجة كل طالب لحسابه ويختار مشاركة نتيجته صراحة.
- **المرحلة 6 · مساعد الغرفة.** يُربط المساعد بعد تهيئة المزود والموافقة والتحقق من عضوية الغرفة وصلاحيات المصادر. تبقى المحادثات الشخصية منفصلة.
- **المرحلة 9 · اختبارات التعاون.** التحقق بحسابين طالبين وحساب إداري، ومن API وRealtime، من رفض العضو غير المدعو والمغادر والمحظور، ومن عزل العلامات والمعدل والملاحظات والمحادثات الشخصية عن الأصدقاء ومشرفي المحتوى. مراجعة الشاشات بحيث تكون الخيارات الثانوية ضمن أقسامها القائمة. تؤجل المكالمات الصوتية والفيديو ومشاركة الشاشة.

أُضيف إلى صفحة الحساب اختيار الصورة الرمزية وخلفيتها واسم المستخدم، مع التحقق من التفرد عند الحفظ وسياسة RLS تقصر قراءة التفضيلات وتعديلها على المالك. تبدأ التفضيلات مغلقة. تفعيل الظهور والإشعارات في البحث والدعوات مرتبط بتنفيذ تدفّقات التعاون.

### تسليم أدوات الدراسة الفردية

تجمع صفحة أدوات الدراسة حاسبة العلامات والمعدل ومؤقت التركيز. تحفظ الحاسبة ورقة مساق واحدة وقائمة مساقات للمعدل مع سلم قابل للتخصيص. يُحسب الهدف على الوزن المتبقي، وعندما يقتصر على الفاينل تكون النتيجة العلامة المطلوبة فيه. تُحفظ حالة المؤقت في المتصفح بحسب الحساب، وتُسجّل جلسات التركيز المكتملة في Supabase بسياسات عزل المالك. تعرض الإحصاءات اليوم وآخر 7 و30 يومًا. ربط المهام متاح من إعدادات المؤقت بعد إضافة المهام من التقويم. التنبيهات أثناء إغلاق صفحة المؤقت مؤجلة.

يدعم التقويم الخاص تحرير المواعيد وحذفها وتحديد الأولوية والحالة، مع تصفية المتبقي والمكتمل والمتأخر وعرض يومي وأسبوعي وشهري على هيئة قائمة. تبقى واجهة مساقاتي، وتوليد الخطة وإعادة التوزيع، والملاحظات، والتذكيرات داخل المنصة، وبقية التعاون ضمن المرحلة 4.
