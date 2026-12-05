-- Enforce the rolling start limit after checking whether an existing exam can resume.
create or replace function public.start_quiz_attempt(p_quiz_id uuid, p_mode public.attempt_mode)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid      uuid := (select auth.uid());
  v_quiz     public.quizzes%rowtype;
  v_ids      uuid[];
  v_existing uuid;
  v_attempt  uuid;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '42501';
  end if;

  select * into v_quiz from public.quizzes where id = p_quiz_id;
  if not found or not (public.quiz_is_available(p_quiz_id) or public.is_admin()) then
    raise exception 'QUIZ_NOT_AVAILABLE' using errcode = 'P0002';
  end if;
  if p_mode = 'practice' and not v_quiz.allow_practice then
    raise exception 'PRACTICE_DISABLED' using errcode = '42501';
  end if;

  -- One creator at a time per account, including starts from several tabs.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_uid::text, 7048));

  if p_mode = 'exam' then
    select id into v_existing
      from public.quiz_attempts
     where user_id = v_uid and quiz_id = p_quiz_id and mode = 'exam' and status = 'in_progress'
       and (deadline_at is null or now() <= deadline_at + public.exam_grace())
     order by started_at desc
     limit 1;
    if v_existing is not null then
      return public._attempt_payload(v_existing);
    end if;
  end if;

  if exists (
    select 1 from public.quiz_attempts
    where user_id = v_uid and started_at >= clock_timestamp() - interval '1 hour'
    offset 19 limit 1
  ) then
    raise exception 'QUIZ_RATE_LIMIT' using errcode = 'P0001';
  end if;

  select array_agg(s.id order by case when v_quiz.shuffle_questions then s.r end, s.sort_order, s.id)
    into v_ids
    from (
      select q.id, q.sort_order, random() as r
        from public.questions q
       where q.quiz_id = p_quiz_id
         and exists (select 1 from public.question_options o where o.question_id = q.id and o.is_correct)
       order by case when v_quiz.questions_per_attempt is not null then random() end, q.sort_order, q.id
       limit coalesce(v_quiz.questions_per_attempt, 100000)
    ) s;

  if v_ids is null then
    raise exception 'NO_QUESTIONS' using errcode = 'P0002';
  end if;

  insert into public.quiz_attempts (user_id, quiz_id, mode, question_ids, deadline_at)
  values (
    v_uid, p_quiz_id, p_mode, v_ids,
    case when p_mode = 'exam' and v_quiz.time_limit_seconds is not null
         then now() + make_interval(secs => v_quiz.time_limit_seconds) end
  )
  returning id into v_attempt;

  return public._attempt_payload(v_attempt);
end;
$$;


create or replace function public.maintain_quiz_attempts()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  abandoned_id uuid;
begin
  for abandoned_id in
    select id from public.quiz_attempts
    where mode = 'exam' and status = 'in_progress'
      and deadline_at + public.exam_grace() < now()
    order by deadline_at, id
    for update skip locked
  loop
    perform public._finalize_attempt(abandoned_id);
  end loop;

  with old_practice as (
    select id from public.quiz_attempts
    where mode = 'practice' and started_at < now() - interval '90 days'
    for update skip locked
  )
  delete from public.quiz_attempts a using old_practice p where a.id = p.id;
end;
$$;

revoke all on function public.maintain_quiz_attempts() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    begin
      create extension if not exists pg_cron;
      perform cron.schedule('multimedia-hub-quiz-maintenance', '15 * * * *', 'select public.maintain_quiz_attempts()');
    exception when insufficient_privilege or object_not_in_prerequisite_state or feature_not_supported then
      raise notice 'pg_cron is unavailable for quiz maintenance; schedule it separately if needed';
    end;
  end if;
end;
$$;
