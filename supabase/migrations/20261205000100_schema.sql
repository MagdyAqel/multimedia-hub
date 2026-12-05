-- =============================================================================
-- Multimedia Hub — core schema
-- Normalized relational model for courses, content, quizzes and student activity.
-- =============================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Enumerated types
-- ---------------------------------------------------------------------------
create type public.user_role      as enum ('student', 'admin');
create type public.resource_kind  as enum ('lecture', 'summary', 'previous_exam', 'other');
create type public.question_type  as enum ('mcq', 'true_false');
create type public.attempt_mode   as enum ('practice', 'exam');
create type public.attempt_status as enum ('in_progress', 'submitted', 'expired');

-- ---------------------------------------------------------------------------
-- Shared trigger: keep updated_at fresh
-- ---------------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Profiles (1:1 with auth.users)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id               uuid primary key references auth.users (id) on delete cascade,
  email            text,
  full_name        text check (char_length(full_name) <= 120),
  role             public.user_role not null default 'student',
  preferred_locale text not null default 'ar' check (preferred_locale in ('ar', 'en')),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index profiles_role_idx on public.profiles (role);
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- Create a profile automatically when somebody signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, preferred_locale)
  values (
    new.id,
    new.email,
    nullif(left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120), ''),
    case when new.raw_user_meta_data ->> 'locale' = 'en' then 'en' else 'ar' end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Academic structure
-- ---------------------------------------------------------------------------
create table public.academic_years (
  id         smallint primary key check (id between 1 and 7),
  name_en    text not null,
  name_ar    text not null
);

create table public.courses (
  id             uuid primary key default gen_random_uuid(),
  code           text not null unique check (char_length(code) between 2 and 20),
  title_en       text not null check (char_length(title_en) between 2 and 200),
  title_ar       text not null check (char_length(title_ar) between 2 and 200),
  description_en text not null default '',
  description_ar text not null default '',
  year_id        smallint not null references public.academic_years (id),
  semester       smallint not null check (semester in (1, 2, 3)),
  color          text not null default 'indigo' check (color in ('indigo', 'purple', 'violet', 'blue', 'fuchsia', 'sky')),
  is_published   boolean not null default false,
  is_demo        boolean not null default false,
  created_by     uuid references public.profiles (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index courses_year_semester_idx on public.courses (year_id, semester);
create trigger courses_touch before update on public.courses
  for each row execute function public.touch_updated_at();

create table public.chapters (
  id           uuid primary key default gen_random_uuid(),
  course_id    uuid not null references public.courses (id) on delete cascade,
  title_en     text not null check (char_length(title_en) between 1 and 200),
  title_ar     text not null check (char_length(title_ar) between 1 and 200),
  sort_order   integer not null default 0,
  is_published boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index chapters_course_idx on public.chapters (course_id, sort_order);
create trigger chapters_touch before update on public.chapters
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Educational resources (lectures, summaries, previous exams …)
-- A resource is either a file in Storage (file_path) or an external URL.
-- ---------------------------------------------------------------------------
create table public.resources (
  id             uuid primary key default gen_random_uuid(),
  course_id      uuid not null references public.courses (id) on delete cascade,
  chapter_id     uuid references public.chapters (id) on delete set null,
  kind           public.resource_kind not null default 'lecture',
  title_en       text not null check (char_length(title_en) between 1 and 200),
  title_ar       text not null check (char_length(title_ar) between 1 and 200),
  description    text not null default '',
  file_path      text unique,
  external_url   text check (external_url is null or external_url ~ '^(https://|/)'),
  file_name      text,
  mime_type      text,
  file_size      bigint check (file_size is null or file_size >= 0),
  exam_year      smallint check (exam_year is null or exam_year between 1990 and 2100),
  sort_order     integer not null default 0,
  is_published   boolean not null default false,
  created_by     uuid references public.profiles (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint resources_has_source check (file_path is not null or external_url is not null)
);
create index resources_course_idx  on public.resources (course_id, kind, sort_order);
create index resources_chapter_idx on public.resources (chapter_id);
create trigger resources_touch before update on public.resources
  for each row execute function public.touch_updated_at();

-- A chapter must belong to the same course as the resource.
create or replace function public.check_same_course_chapter()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.chapter_id is not null and not exists (
    select 1 from public.chapters c where c.id = new.chapter_id and c.course_id = new.course_id
  ) then
    raise exception 'chapter % does not belong to course %', new.chapter_id, new.course_id
      using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger resources_chapter_check before insert or update on public.resources
  for each row execute function public.check_same_course_chapter();

-- ---------------------------------------------------------------------------
-- Quizzes and question bank
-- ---------------------------------------------------------------------------
create table public.quizzes (
  id                    uuid primary key default gen_random_uuid(),
  course_id             uuid not null references public.courses (id) on delete cascade,
  chapter_id            uuid references public.chapters (id) on delete set null,
  title_en              text not null check (char_length(title_en) between 1 and 200),
  title_ar              text not null check (char_length(title_ar) between 1 and 200),
  description           text not null default '',
  time_limit_seconds    integer check (time_limit_seconds is null or time_limit_seconds between 30 and 14400),
  questions_per_attempt integer check (questions_per_attempt is null or questions_per_attempt > 0),
  shuffle_questions     boolean not null default true,
  shuffle_options       boolean not null default true,
  allow_practice        boolean not null default true,
  is_published          boolean not null default false,
  created_by            uuid references public.profiles (id) on delete set null,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);
create index quizzes_course_idx on public.quizzes (course_id);
create trigger quizzes_touch before update on public.quizzes
  for each row execute function public.touch_updated_at();
create trigger quizzes_chapter_check before insert or update on public.quizzes
  for each row execute function public.check_same_course_chapter();

create table public.questions (
  id          uuid primary key default gen_random_uuid(),
  quiz_id     uuid not null references public.quizzes (id) on delete cascade,
  type        public.question_type not null,
  prompt      text not null check (char_length(prompt) between 1 and 2000),
  explanation text not null default '' check (char_length(explanation) <= 4000),
  points      smallint not null default 1 check (points between 1 and 100),
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index questions_quiz_idx on public.questions (quiz_id, sort_order);
create trigger questions_touch before update on public.questions
  for each row execute function public.touch_updated_at();

create table public.question_options (
  id          uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions (id) on delete cascade,
  label       text not null check (char_length(label) between 1 and 1000),
  is_correct  boolean not null default false,
  sort_order  integer not null default 0
);
create index question_options_question_idx on public.question_options (question_id, sort_order);

-- ---------------------------------------------------------------------------
-- Student activity (private per user)
-- ---------------------------------------------------------------------------
create table public.quiz_attempts (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles (id) on delete cascade,
  quiz_id      uuid not null references public.quizzes (id) on delete cascade,
  mode         public.attempt_mode not null,
  question_ids uuid[] not null,
  status       public.attempt_status not null default 'in_progress',
  started_at   timestamptz not null default now(),
  deadline_at  timestamptz,
  submitted_at timestamptz,
  score        integer,
  max_score    integer,
  correct_count integer,
  question_count integer generated always as (cardinality(question_ids)) stored
);
create index quiz_attempts_user_idx on public.quiz_attempts (user_id, started_at desc);
create index quiz_attempts_quiz_idx on public.quiz_attempts (quiz_id);

create table public.attempt_answers (
  attempt_id         uuid not null references public.quiz_attempts (id) on delete cascade,
  question_id        uuid not null references public.questions (id) on delete cascade,
  selected_option_id uuid references public.question_options (id) on delete set null,
  is_correct         boolean,
  answered_at        timestamptz not null default now(),
  primary key (attempt_id, question_id)
);
create index attempt_answers_question_idx on public.attempt_answers (question_id);

create table public.question_bookmarks (
  user_id     uuid not null references public.profiles (id) on delete cascade,
  question_id uuid not null references public.questions (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, question_id)
);

create table public.resource_bookmarks (
  user_id     uuid not null references public.profiles (id) on delete cascade,
  resource_id uuid not null references public.resources (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, resource_id)
);

-- A resource counts as "completed" once the student marks it (or opens it).
create table public.resource_progress (
  user_id      uuid not null references public.profiles (id) on delete cascade,
  resource_id  uuid not null references public.resources (id) on delete cascade,
  completed_at timestamptz not null default now(),
  primary key (user_id, resource_id)
);
create index resource_progress_resource_idx on public.resource_progress (resource_id);
create index question_bookmarks_question_idx on public.question_bookmarks (question_id);
create index resource_bookmarks_resource_idx on public.resource_bookmarks (resource_id);
