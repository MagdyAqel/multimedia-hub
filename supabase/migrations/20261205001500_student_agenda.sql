create table public.student_agenda (
  user_id uuid not null references public.profiles(id) on delete cascade,
  id uuid not null default gen_random_uuid(),
  title text not null check (length(btrim(title)) between 1 and 120),
  kind text not null check (kind in ('task', 'exam', 'personal')),
  priority smallint not null default 2 check (priority between 1 and 3),
  due_at timestamptz not null,
  completed boolean not null default false,
  course_id uuid references public.courses(id) on delete set null,
  primary key (user_id, id)
);

create index student_agenda_due on public.student_agenda (user_id, due_at, priority desc, id);
alter table public.student_agenda enable row level security;
revoke all on public.student_agenda from public, anon, authenticated;
grant select, insert, update, delete on public.student_agenda to authenticated;
create policy agenda_owner on public.student_agenda for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and (
    course_id is null or exists (select 1 from public.courses c where c.id = course_id and c.is_published)
  ));

alter table public.student_focus_sessions add column agenda_id uuid;
alter table public.student_focus_sessions
  add constraint focus_session_agenda_owner foreign key (user_id, agenda_id)
  references public.student_agenda (user_id, id) on delete set null (agenda_id);
