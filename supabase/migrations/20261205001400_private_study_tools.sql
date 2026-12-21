create table public.student_grade_sheets (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  sheet jsonb not null check (jsonb_typeof(sheet) = 'object' and octet_length(sheet::text) <= 65536)
);

create table public.student_focus_sessions (
  user_id uuid not null references public.profiles(id) on delete cascade,
  id uuid not null,
  course_id uuid references public.courses(id) on delete set null,
  completed_at timestamptz not null,
  duration_seconds integer not null check (duration_seconds between 60 and 10800),
  primary key (user_id, id)
);

create index student_focus_sessions_recent on public.student_focus_sessions (user_id, completed_at desc);

alter table public.student_grade_sheets enable row level security;
alter table public.student_focus_sessions enable row level security;
revoke all on public.student_grade_sheets, public.student_focus_sessions from public, anon, authenticated;
grant select, insert, update on public.student_grade_sheets to authenticated;
grant select, insert on public.student_focus_sessions to authenticated;

create policy grade_sheet_owner on public.student_grade_sheets for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy focus_session_owner_read on public.student_focus_sessions for select to authenticated
  using (user_id = (select auth.uid()));

create policy focus_session_owner_insert on public.student_focus_sessions for insert to authenticated
  with check (user_id = (select auth.uid()) and (
    course_id is null or exists (select 1 from public.courses c where c.id = course_id and c.is_published)
  ));
