-- =============================================================================
-- Multimedia Hub — privileges and Row Level Security
-- Every table in `public` has RLS enabled. Privileges are granted explicitly so
-- that nothing is exposed by accident through Supabase's default grants.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Helper functions (SECURITY DEFINER so they can be used inside policies
-- without recursive RLS evaluation).
-- ---------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin'
  );
$$;

-- Is a course visible to non-admins?
create or replace function public.course_is_public(p_course_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.courses c where c.id = p_course_id and c.is_published);
$$;

create or replace function public.chapter_is_public(p_chapter_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_chapter_id is null or exists (
    select 1 from public.chapters ch
    where ch.id = p_chapter_id and ch.is_published and public.course_is_public(ch.course_id)
  );
$$;

-- Is a quiz available to students (published, inside published course/chapter)?
create or replace function public.quiz_is_available(p_quiz_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.quizzes q
    where q.id = p_quiz_id
      and q.is_published
      and public.course_is_public(q.course_id)
      and public.chapter_is_public(q.chapter_id)
  );
$$;

create or replace function public.question_is_available(p_question_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.questions qn
    where qn.id = p_question_id and public.quiz_is_available(qn.quiz_id)
  );
$$;

revoke all on function public.is_admin() from public;
revoke all on function public.course_is_public(uuid) from public;
revoke all on function public.chapter_is_public(uuid) from public;
revoke all on function public.quiz_is_available(uuid) from public;
revoke all on function public.question_is_available(uuid) from public;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.course_is_public(uuid) to anon, authenticated;
grant execute on function public.chapter_is_public(uuid) to anon, authenticated;
grant execute on function public.quiz_is_available(uuid) to anon, authenticated;
grant execute on function public.question_is_available(uuid) to anon, authenticated;

-- Internal trigger functions must never be callable through the API.
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.touch_updated_at() from public, anon, authenticated;
revoke all on function public.check_same_course_chapter() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Table privileges (start from zero, then grant what each role needs)
-- ---------------------------------------------------------------------------
revoke all on all tables in schema public from anon, authenticated;

-- Public catalogue (published rows only, enforced by RLS)
grant select on public.academic_years, public.courses, public.chapters,
                public.resources, public.quizzes
  to anon, authenticated;
-- Content management (admins only, enforced by RLS)
grant insert, update, delete on public.academic_years, public.courses, public.chapters,
                                public.resources, public.quizzes
  to authenticated;
-- Answer keys: never readable by anon; authenticated access is admin-only via RLS.
grant select, insert, update, delete on public.questions, public.question_options to authenticated;

-- Profiles: users can only change harmless columns. `role` is changed through set_user_role().
grant select on public.profiles to authenticated;
grant update (full_name, preferred_locale) on public.profiles to authenticated;

-- Attempts and answers are written exclusively through RPCs.
grant select on public.quiz_attempts, public.attempt_answers to authenticated;

-- Personal lists
grant select, insert, delete on public.question_bookmarks, public.resource_bookmarks,
                                public.resource_progress
  to authenticated;

-- ---------------------------------------------------------------------------
-- Enable RLS everywhere
-- ---------------------------------------------------------------------------
alter table public.profiles           enable row level security;
alter table public.academic_years     enable row level security;
alter table public.courses            enable row level security;
alter table public.chapters           enable row level security;
alter table public.resources          enable row level security;
alter table public.quizzes            enable row level security;
alter table public.questions          enable row level security;
alter table public.question_options   enable row level security;
alter table public.quiz_attempts      enable row level security;
alter table public.attempt_answers    enable row level security;
alter table public.question_bookmarks enable row level security;
alter table public.resource_bookmarks enable row level security;
alter table public.resource_progress  enable row level security;

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------
create policy "profiles: read own or admin"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));

create policy "profiles: update own"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- academic_years
-- ---------------------------------------------------------------------------
create policy "years: readable by everyone"
  on public.academic_years for select to anon, authenticated
  using (true);
create policy "years: admin insert" on public.academic_years for insert to authenticated
  with check ((select public.is_admin()));
create policy "years: admin update" on public.academic_years for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "years: admin delete" on public.academic_years for delete to authenticated
  using ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- courses
-- ---------------------------------------------------------------------------
create policy "courses: published or admin"
  on public.courses for select to anon, authenticated
  using (is_published or (select public.is_admin()));
create policy "courses: admin insert" on public.courses for insert to authenticated
  with check ((select public.is_admin()));
create policy "courses: admin update" on public.courses for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "courses: admin delete" on public.courses for delete to authenticated
  using ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- chapters
-- ---------------------------------------------------------------------------
create policy "chapters: published or admin"
  on public.chapters for select to anon, authenticated
  using ((is_published and public.course_is_public(course_id)) or (select public.is_admin()));
create policy "chapters: admin insert" on public.chapters for insert to authenticated
  with check ((select public.is_admin()));
create policy "chapters: admin update" on public.chapters for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "chapters: admin delete" on public.chapters for delete to authenticated
  using ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- resources
-- ---------------------------------------------------------------------------
create policy "resources: published or admin"
  on public.resources for select to anon, authenticated
  using (
    (is_published and public.course_is_public(course_id) and public.chapter_is_public(chapter_id))
    or (select public.is_admin())
  );
create policy "resources: admin insert" on public.resources for insert to authenticated
  with check ((select public.is_admin()));
create policy "resources: admin update" on public.resources for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "resources: admin delete" on public.resources for delete to authenticated
  using ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- quizzes (metadata only — no answers here)
-- ---------------------------------------------------------------------------
create policy "quizzes: published or admin"
  on public.quizzes for select to anon, authenticated
  using (public.quiz_is_available(id) or (select public.is_admin()));
create policy "quizzes: admin insert" on public.quizzes for insert to authenticated
  with check ((select public.is_admin()));
create policy "quizzes: admin update" on public.quizzes for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "quizzes: admin delete" on public.quizzes for delete to authenticated
  using ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- questions / question_options — ANSWER KEYS: admins only.
-- Students receive questions exclusively through RPCs that strip the key.
-- ---------------------------------------------------------------------------
create policy "questions: admin only" on public.questions for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "options: admin only" on public.question_options for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- quiz_attempts / attempt_answers — private to the student (admins can audit)
-- ---------------------------------------------------------------------------
create policy "attempts: own or admin"
  on public.quiz_attempts for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

create policy "answers: own or admin"
  on public.attempt_answers for select to authenticated
  using (
    exists (
      select 1 from public.quiz_attempts a
      where a.id = attempt_id and a.user_id = (select auth.uid())
    )
    or (select public.is_admin())
  );

-- ---------------------------------------------------------------------------
-- Personal lists
-- ---------------------------------------------------------------------------
create policy "question bookmarks: own read" on public.question_bookmarks for select to authenticated
  using (user_id = (select auth.uid()));
create policy "question bookmarks: own insert" on public.question_bookmarks for insert to authenticated
  with check (user_id = (select auth.uid()) and public.question_is_available(question_id));
create policy "question bookmarks: own delete" on public.question_bookmarks for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "resource bookmarks: own read" on public.resource_bookmarks for select to authenticated
  using (user_id = (select auth.uid()));
create policy "resource bookmarks: own insert" on public.resource_bookmarks for insert to authenticated
  with check (user_id = (select auth.uid())
              and exists (select 1 from public.resources r where r.id = resource_id));
create policy "resource bookmarks: own delete" on public.resource_bookmarks for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "progress: own read" on public.resource_progress for select to authenticated
  using (user_id = (select auth.uid()));
create policy "progress: own insert" on public.resource_progress for insert to authenticated
  with check (user_id = (select auth.uid())
              and exists (select 1 from public.resources r where r.id = resource_id));
create policy "progress: own delete" on public.resource_progress for delete to authenticated
  using (user_id = (select auth.uid()));
