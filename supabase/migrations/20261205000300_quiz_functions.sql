-- =============================================================================
-- Multimedia Hub — server-side quiz engine (RPC)
--
-- Students never read `questions` / `question_options` directly. All quiz
-- interaction goes through these SECURITY DEFINER functions, which:
--   * hand out questions WITHOUT the answer key,
--   * enforce ownership, attempt status and exam deadlines,
--   * grade answers on the server.
--
-- Errors are raised with stable, machine-readable messages (e.g. 'TIME_UP')
-- that the frontend translates.
-- =============================================================================

-- Grace window for network latency when an exam deadline passes.
create or replace function public.exam_grace()
returns interval
language sql
immutable
set search_path = ''
as $$ select interval '30 seconds' $$;

-- ---------------------------------------------------------------------------
-- Internal: build the attempt payload sent to the student (NO answer key,
-- except feedback for practice questions the student has already answered).
-- ---------------------------------------------------------------------------
create or replace function public._attempt_payload(p_attempt_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'attempt_id',  a.id,
    'quiz_id',     a.quiz_id,
    'course_id',   z.course_id,
    'mode',        a.mode,
    'status',      a.status,
    'started_at',  a.started_at,
    'deadline_at', a.deadline_at,
    'server_now',  now(),
    'quiz',        jsonb_build_object('title_en', z.title_en, 'title_ar', z.title_ar),
    'questions',   coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id',                 q.id,
          'type',               q.type,
          'prompt',             q.prompt,
          'points',             q.points,
          'bookmarked',         exists (select 1 from public.question_bookmarks b
                                        where b.user_id = a.user_id and b.question_id = q.id),
          'options', (
            select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'label', o.label)
                              order by case when z.shuffle_options and q.type = 'mcq'
                                            then md5(a.id::text || o.id::text) end,
                                       o.sort_order, o.id), '[]'::jsonb)
            from public.question_options o
            where o.question_id = q.id
          ),
          'selected_option_id', ans.selected_option_id,
          'feedback', case
            when a.mode = 'practice' and ans.question_id is not null then jsonb_build_object(
              'is_correct',        ans.is_correct,
              'correct_option_id', (select o2.id from public.question_options o2
                                    where o2.question_id = q.id and o2.is_correct
                                    order by o2.sort_order limit 1),
              'explanation',       q.explanation)
          end
        )
        order by t.ord)
      from unnest(a.question_ids) with ordinality as t(qid, ord)
      join public.questions q on q.id = t.qid
      left join public.attempt_answers ans on ans.attempt_id = a.id and ans.question_id = q.id
    ), '[]'::jsonb)
  )
  from public.quiz_attempts a
  join public.quizzes z on z.id = a.quiz_id
  where a.id = p_attempt_id;
$$;

-- ---------------------------------------------------------------------------
-- Internal: grade and close an attempt. Returns the summary.
-- ---------------------------------------------------------------------------
create or replace function public._finalize_attempt(p_attempt_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_attempt public.quiz_attempts%rowtype;
  v_score   integer;
  v_max     integer;
  v_correct integer;
begin
  select * into v_attempt from public.quiz_attempts where id = p_attempt_id for update;

  if v_attempt.status = 'in_progress' then
    update public.attempt_answers aa
       set is_correct = exists (
             select 1 from public.question_options o
             where o.id = aa.selected_option_id
               and o.question_id = aa.question_id
               and o.is_correct)
     where aa.attempt_id = p_attempt_id;

    select coalesce(sum(q.points), 0)::int,
           coalesce(sum(q.points) filter (where aa.is_correct), 0)::int,
           count(*) filter (where aa.is_correct)::int
      into v_max, v_score, v_correct
      from unnest(v_attempt.question_ids) as t(qid)
      join public.questions q on q.id = t.qid
      left join public.attempt_answers aa on aa.attempt_id = p_attempt_id and aa.question_id = q.id;

    update public.quiz_attempts
       set status = case
                      when deadline_at is not null and now() > deadline_at + public.exam_grace()
                        then 'expired'::public.attempt_status
                      else 'submitted'::public.attempt_status
                    end,
           submitted_at  = now(),
           score         = v_score,
           max_score     = v_max,
           correct_count = v_correct
     where id = p_attempt_id
     returning * into v_attempt;
  end if;

  return jsonb_build_object(
    'attempt_id',     v_attempt.id,
    'quiz_id',        v_attempt.quiz_id,
    'mode',           v_attempt.mode,
    'status',         v_attempt.status,
    'score',          v_attempt.score,
    'max_score',      v_attempt.max_score,
    'correct_count',  v_attempt.correct_count,
    'question_count', v_attempt.question_count,
    'started_at',     v_attempt.started_at,
    'submitted_at',   v_attempt.submitted_at
  );
end;
$$;

-- Internal: load an attempt owned by the current user (or raise).
create or replace function public._own_attempt(p_attempt_id uuid, p_lock boolean default false)
returns public.quiz_attempts
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_attempt public.quiz_attempts%rowtype;
begin
  if (select auth.uid()) is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '42501';
  end if;
  if p_lock then
    select * into v_attempt from public.quiz_attempts where id = p_attempt_id for update;
  else
    select * into v_attempt from public.quiz_attempts where id = p_attempt_id;
  end if;
  if not found or v_attempt.user_id <> (select auth.uid()) then
    raise exception 'ATTEMPT_NOT_FOUND' using errcode = 'P0002';
  end if;
  return v_attempt;
end;
$$;

-- ---------------------------------------------------------------------------
-- start_quiz_attempt: pick questions (random subset / order) and open attempt.
-- In exam mode an unfinished, non-expired attempt is resumed instead, so that
-- restarting cannot be used to "re-roll" the exam.
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- start_mistakes_practice: practice attempt made of the questions of a quiz
-- that the student most recently answered incorrectly.
-- ---------------------------------------------------------------------------
create or replace function public.start_mistakes_practice(p_quiz_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := (select auth.uid());
  v_ids     uuid[];
  v_attempt uuid;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '42501';
  end if;
  if not public.quiz_is_available(p_quiz_id) then
    raise exception 'QUIZ_NOT_AVAILABLE' using errcode = 'P0002';
  end if;

  select array_agg(l.question_id order by random())
    into v_ids
    from (
      select distinct on (aa.question_id) aa.question_id, aa.is_correct
        from public.attempt_answers aa
        join public.quiz_attempts a on a.id = aa.attempt_id
        join public.questions q on q.id = aa.question_id
       where a.user_id = v_uid and q.quiz_id = p_quiz_id and aa.is_correct is not null
       order by aa.question_id, aa.answered_at desc
    ) l
   where not l.is_correct;

  if v_ids is null then
    raise exception 'NO_QUESTIONS' using errcode = 'P0002';
  end if;

  insert into public.quiz_attempts (user_id, quiz_id, mode, question_ids)
  values (v_uid, p_quiz_id, 'practice', v_ids)
  returning id into v_attempt;

  return public._attempt_payload(v_attempt);
end;
$$;

-- ---------------------------------------------------------------------------
-- get_attempt: resume an attempt. Exams past their deadline are graded.
-- ---------------------------------------------------------------------------
create or replace function public.get_attempt(p_attempt_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_attempt public.quiz_attempts%rowtype;
begin
  v_attempt := public._own_attempt(p_attempt_id, true);
  if v_attempt.status = 'in_progress'
     and v_attempt.deadline_at is not null
     and now() > v_attempt.deadline_at + public.exam_grace() then
    perform public._finalize_attempt(p_attempt_id);
  end if;
  return public._attempt_payload(p_attempt_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- answer_question
--   practice: grades immediately, returns feedback, answer is then locked.
--   exam:     stores (or changes) the selection; correctness stays hidden.
-- ---------------------------------------------------------------------------
create or replace function public.answer_question(
  p_attempt_id  uuid,
  p_question_id uuid,
  p_option_id   uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_attempt  public.quiz_attempts%rowtype;
  v_existing public.attempt_answers%rowtype;
  v_correct  boolean;
  v_right_id uuid;
  v_expl     text;
begin
  v_attempt := public._own_attempt(p_attempt_id, true);

  if v_attempt.status <> 'in_progress' then
    raise exception 'ATTEMPT_CLOSED' using errcode = '22023';
  end if;
  if v_attempt.deadline_at is not null and now() > v_attempt.deadline_at + public.exam_grace() then
    raise exception 'TIME_UP' using errcode = '22023';
  end if;
  if not (p_question_id = any (v_attempt.question_ids)) then
    raise exception 'QUESTION_NOT_IN_ATTEMPT' using errcode = '22023';
  end if;

  select o.is_correct into v_correct
    from public.question_options o
   where o.id = p_option_id and o.question_id = p_question_id;
  if not found then
    raise exception 'INVALID_OPTION' using errcode = '22023';
  end if;

  if v_attempt.mode = 'exam' then
    insert into public.attempt_answers (attempt_id, question_id, selected_option_id, is_correct)
    values (p_attempt_id, p_question_id, p_option_id, null)
    on conflict (attempt_id, question_id)
      do update set selected_option_id = excluded.selected_option_id, answered_at = now();
    return jsonb_build_object('saved', true, 'selected_option_id', p_option_id);
  end if;

  -- Practice: first answer is final.
  select * into v_existing
    from public.attempt_answers
   where attempt_id = p_attempt_id and question_id = p_question_id;
  if found then
    v_correct := v_existing.is_correct;
    p_option_id := v_existing.selected_option_id;
  else
    insert into public.attempt_answers (attempt_id, question_id, selected_option_id, is_correct)
    values (p_attempt_id, p_question_id, p_option_id, v_correct);
  end if;

  select o.id into v_right_id
    from public.question_options o
   where o.question_id = p_question_id and o.is_correct
   order by o.sort_order limit 1;
  select q.explanation into v_expl from public.questions q where q.id = p_question_id;

  return jsonb_build_object(
    'saved',              true,
    'locked',             v_existing.question_id is not null,
    'selected_option_id', p_option_id,
    'is_correct',         v_correct,
    'correct_option_id',  v_right_id,
    'explanation',        v_expl
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- submit_quiz_attempt: grade on the server (idempotent).
-- ---------------------------------------------------------------------------
create or replace function public.submit_quiz_attempt(p_attempt_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public._own_attempt(p_attempt_id, true);
  return public._finalize_attempt(p_attempt_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- get_attempt_review: full answer key + explanations, only after submission.
-- ---------------------------------------------------------------------------
create or replace function public.get_attempt_review(p_attempt_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_attempt public.quiz_attempts%rowtype;
  v_quiz    public.quizzes%rowtype;
begin
  if (select auth.uid()) is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '42501';
  end if;
  select * into v_attempt from public.quiz_attempts where id = p_attempt_id;
  if not found or (v_attempt.user_id <> (select auth.uid()) and not public.is_admin()) then
    raise exception 'ATTEMPT_NOT_FOUND' using errcode = 'P0002';
  end if;
  if v_attempt.status = 'in_progress' then
    raise exception 'ATTEMPT_NOT_SUBMITTED' using errcode = '22023';
  end if;
  select * into v_quiz from public.quizzes where id = v_attempt.quiz_id;

  return jsonb_build_object(
    'attempt_id',     v_attempt.id,
    'quiz_id',        v_attempt.quiz_id,
    'course_id',      v_quiz.course_id,
    'quiz',           jsonb_build_object('title_en', v_quiz.title_en, 'title_ar', v_quiz.title_ar),
    'mode',           v_attempt.mode,
    'status',         v_attempt.status,
    'score',          v_attempt.score,
    'max_score',      v_attempt.max_score,
    'correct_count',  v_attempt.correct_count,
    'question_count', v_attempt.question_count,
    'started_at',     v_attempt.started_at,
    'submitted_at',   v_attempt.submitted_at,
    'questions', coalesce((
      select jsonb_agg(jsonb_build_object(
          'id',                 q.id,
          'type',               q.type,
          'prompt',             q.prompt,
          'points',             q.points,
          'explanation',        q.explanation,
          'selected_option_id', ans.selected_option_id,
          'is_correct',         coalesce(ans.is_correct, false),
          'bookmarked',         exists (select 1 from public.question_bookmarks b
                                        where b.user_id = v_attempt.user_id and b.question_id = q.id),
          'options', (
            select coalesce(jsonb_agg(jsonb_build_object(
                     'id', o.id, 'label', o.label, 'is_correct', o.is_correct)
                     order by o.sort_order, o.id), '[]'::jsonb)
            from public.question_options o where o.question_id = q.id)
        ) order by t.ord)
      from unnest(v_attempt.question_ids) with ordinality as t(qid, ord)
      join public.questions q on q.id = t.qid
      left join public.attempt_answers ans on ans.attempt_id = v_attempt.id and ans.question_id = q.id
    ), '[]'::jsonb)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- get_incorrect_answers: questions whose latest graded answer was wrong.
-- ---------------------------------------------------------------------------
create or replace function public.get_incorrect_answers(p_limit integer default 100)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with latest as (
    select distinct on (aa.question_id)
           aa.question_id, aa.selected_option_id, aa.is_correct, aa.answered_at
      from public.attempt_answers aa
      join public.quiz_attempts a on a.id = aa.attempt_id
     where a.user_id = (select auth.uid()) and aa.is_correct is not null
     order by aa.question_id, aa.answered_at desc
  )
  select coalesce(jsonb_agg(item order by answered_at desc), '[]'::jsonb)
  from (
    select l.answered_at,
           jsonb_build_object(
             'id',                 q.id,
             'quiz_id',            z.id,
             'course_id',          z.course_id,
             'quiz',               jsonb_build_object('title_en', z.title_en, 'title_ar', z.title_ar),
             'type',               q.type,
             'prompt',             q.prompt,
             'explanation',        q.explanation,
             'selected_option_id', l.selected_option_id,
             'answered_at',        l.answered_at,
             'options', (
               select coalesce(jsonb_agg(jsonb_build_object(
                        'id', o.id, 'label', o.label, 'is_correct', o.is_correct)
                        order by o.sort_order, o.id), '[]'::jsonb)
               from public.question_options o where o.question_id = q.id)
           ) as item
      from latest l
      join public.questions q on q.id = l.question_id
      join public.quizzes z on z.id = q.quiz_id
     where not l.is_correct and public.quiz_is_available(z.id)
     order by l.answered_at desc
     limit greatest(1, least(coalesce(p_limit, 100), 500))
  ) s;
$$;

-- ---------------------------------------------------------------------------
-- get_bookmarked_questions: the answer key is included only for questions the
-- student has already answered and had graded (never for unseen exams).
-- ---------------------------------------------------------------------------
create or replace function public.get_bookmarked_questions()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(item order by created_at desc), '[]'::jsonb)
  from (
    select b.created_at,
           jsonb_build_object(
             'id',          q.id,
             'quiz_id',     z.id,
             'course_id',   z.course_id,
             'quiz',        jsonb_build_object('title_en', z.title_en, 'title_ar', z.title_ar),
             'type',        q.type,
             'prompt',      q.prompt,
             'bookmarked_at', b.created_at,
             'revealed',    g.revealed,
             'explanation', case when g.revealed then q.explanation end,
             'options', (
               select coalesce(jsonb_agg(jsonb_build_object(
                        'id', o.id, 'label', o.label,
                        'is_correct', case when g.revealed then o.is_correct end)
                        order by o.sort_order, o.id), '[]'::jsonb)
               from public.question_options o where o.question_id = q.id)
           ) as item
      from public.question_bookmarks b
      join public.questions q on q.id = b.question_id
      join public.quizzes z on z.id = q.quiz_id
      cross join lateral (
        select exists (
          select 1 from public.attempt_answers aa
          join public.quiz_attempts a on a.id = aa.attempt_id
          where a.user_id = b.user_id and aa.question_id = q.id and aa.is_correct is not null
        ) as revealed
      ) g
     where b.user_id = (select auth.uid()) and public.quiz_is_available(z.id)
  ) s;
$$;

-- ---------------------------------------------------------------------------
-- Admin: save one question with its options (validated, atomic).
-- Payload: { id?, type, prompt, explanation?, points?, sort_order?,
--            options: [{ id?, label, is_correct }] }
-- ---------------------------------------------------------------------------
create or replace function public._save_question(p_quiz_id uuid, p_q jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id       uuid := nullif(p_q ->> 'id', '')::uuid;
  v_type     public.question_type;
  v_prompt   text := btrim(coalesce(p_q ->> 'prompt', ''));
  v_options  jsonb := coalesce(p_q -> 'options', '[]'::jsonb);
  v_count    integer;
  v_correct  integer;
  v_keep     uuid[] := '{}';
  v_opt      jsonb;
  v_opt_id   uuid;
  v_idx      integer := 0;
begin
  begin
    v_type := (p_q ->> 'type')::public.question_type;
  exception when others then
    raise exception 'INVALID_QUESTION: type must be mcq or true_false' using errcode = '22023';
  end;
  if v_type is null then
    raise exception 'INVALID_QUESTION: type must be mcq or true_false' using errcode = '22023';
  end if;
  if v_prompt = '' then
    raise exception 'INVALID_QUESTION: prompt is required' using errcode = '22023';
  end if;
  if jsonb_typeof(v_options) <> 'array' then
    raise exception 'INVALID_QUESTION: options must be an array' using errcode = '22023';
  end if;

  select count(*),
         count(*) filter (where coalesce((o ->> 'is_correct')::boolean, false))
    into v_count, v_correct
    from jsonb_array_elements(v_options) o;

  if v_type = 'true_false' and v_count <> 2 then
    raise exception 'INVALID_QUESTION: true/false questions need exactly 2 options' using errcode = '22023';
  end if;
  if v_type = 'mcq' and (v_count < 2 or v_count > 8) then
    raise exception 'INVALID_QUESTION: multiple-choice questions need 2 to 8 options' using errcode = '22023';
  end if;
  if v_correct <> 1 then
    raise exception 'INVALID_QUESTION: exactly one option must be correct' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_array_elements(v_options) o where btrim(coalesce(o ->> 'label', '')) = '') then
    raise exception 'INVALID_QUESTION: option labels cannot be empty' using errcode = '22023';
  end if;

  if v_id is null then
    insert into public.questions (quiz_id, type, prompt, explanation, points, sort_order)
    values (
      p_quiz_id, v_type, v_prompt,
      btrim(coalesce(p_q ->> 'explanation', '')),
      coalesce((p_q ->> 'points')::smallint, 1),
      coalesce((p_q ->> 'sort_order')::integer,
               (select coalesce(max(sort_order), 0) + 1 from public.questions where quiz_id = p_quiz_id))
    )
    returning id into v_id;
  else
    update public.questions
       set type        = v_type,
           prompt      = v_prompt,
           explanation = btrim(coalesce(p_q ->> 'explanation', '')),
           points      = coalesce((p_q ->> 'points')::smallint, points),
           sort_order  = coalesce((p_q ->> 'sort_order')::integer, sort_order)
     where id = v_id and quiz_id = p_quiz_id;
    if not found then
      raise exception 'INVALID_QUESTION: question not found in this quiz' using errcode = 'P0002';
    end if;
  end if;

  for v_opt in select * from jsonb_array_elements(v_options) loop
    v_idx := v_idx + 1;
    v_opt_id := nullif(v_opt ->> 'id', '')::uuid;
    if v_opt_id is not null then
      update public.question_options
         set label = btrim(v_opt ->> 'label'),
             is_correct = coalesce((v_opt ->> 'is_correct')::boolean, false),
             sort_order = v_idx
       where id = v_opt_id and question_id = v_id;
      if not found then
        v_opt_id := null;
      end if;
    end if;
    if v_opt_id is null then
      insert into public.question_options (question_id, label, is_correct, sort_order)
      values (v_id, btrim(v_opt ->> 'label'), coalesce((v_opt ->> 'is_correct')::boolean, false), v_idx)
      returning id into v_opt_id;
    end if;
    v_keep := v_keep || v_opt_id;
  end loop;

  delete from public.question_options where question_id = v_id and not (id = any (v_keep));
  return v_id;
end;
$$;

create or replace function public.admin_save_question(p_quiz_id uuid, p_question jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if not exists (select 1 from public.quizzes where id = p_quiz_id) then
    raise exception 'QUIZ_NOT_AVAILABLE' using errcode = 'P0002';
  end if;
  return public._save_question(p_quiz_id, p_question);
end;
$$;

-- Bulk import (CSV/JSON is parsed in the browser, validated again here).
-- All-or-nothing: one invalid question aborts the whole import.
create or replace function public.import_questions(p_quiz_id uuid, p_questions jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_q     jsonb;
  v_n     integer := 0;
  v_base  integer;
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if not exists (select 1 from public.quizzes where id = p_quiz_id) then
    raise exception 'QUIZ_NOT_AVAILABLE' using errcode = 'P0002';
  end if;
  if jsonb_typeof(p_questions) <> 'array' or jsonb_array_length(p_questions) = 0 then
    raise exception 'INVALID_QUESTION: expected a non-empty array' using errcode = '22023';
  end if;
  if jsonb_array_length(p_questions) > 1000 then
    raise exception 'INVALID_QUESTION: at most 1000 questions per import' using errcode = '22023';
  end if;

  select coalesce(max(sort_order), 0) into v_base from public.questions where quiz_id = p_quiz_id;

  for v_q in select * from jsonb_array_elements(p_questions) loop
    v_n := v_n + 1;
    begin
      perform public._save_question(
        p_quiz_id,
        (v_q - 'id') || jsonb_build_object('sort_order', v_base + v_n)
      );
    exception when sqlstate '22023' then
      raise exception 'INVALID_QUESTION: row %: %', v_n, replace(sqlerrm, 'INVALID_QUESTION: ', '')
        using errcode = '22023';
    end;
  end loop;
  return v_n;
end;
$$;

-- ---------------------------------------------------------------------------
-- Admin: change a user's role. Admins cannot change their own role (prevents
-- locking the last administrator out).
-- ---------------------------------------------------------------------------
create or replace function public.set_user_role(p_user_id uuid, p_role public.user_role)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if p_user_id = (select auth.uid()) then
    raise exception 'CANNOT_CHANGE_OWN_ROLE' using errcode = '42501';
  end if;
  update public.profiles set role = p_role where id = p_user_id;
  if not found then
    raise exception 'USER_NOT_FOUND' using errcode = 'P0002';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Admin: question counts per quiz (students cannot count questions directly).
-- ---------------------------------------------------------------------------
create or replace function public.quiz_question_counts(p_quiz_ids uuid[])
returns table (quiz_id uuid, question_count integer)
language sql
stable
security definer
set search_path = ''
as $$
  select q.quiz_id, count(*)::int
    from public.questions q
   where q.quiz_id = any (p_quiz_ids)
     and (public.quiz_is_available(q.quiz_id) or public.is_admin())
   group by q.quiz_id;
$$;

-- ---------------------------------------------------------------------------
-- Privileges: internal helpers are not callable via the API; RPCs require login.
-- ---------------------------------------------------------------------------
revoke all on function public.exam_grace() from public, anon, authenticated;
revoke all on function public._attempt_payload(uuid) from public, anon, authenticated;
revoke all on function public._finalize_attempt(uuid) from public, anon, authenticated;
revoke all on function public._own_attempt(uuid, boolean) from public, anon, authenticated;
revoke all on function public._save_question(uuid, jsonb) from public, anon, authenticated;

revoke all on function public.start_quiz_attempt(uuid, public.attempt_mode) from public, anon;
revoke all on function public.start_mistakes_practice(uuid) from public, anon;
revoke all on function public.get_attempt(uuid) from public, anon;
revoke all on function public.answer_question(uuid, uuid, uuid) from public, anon;
revoke all on function public.submit_quiz_attempt(uuid) from public, anon;
revoke all on function public.get_attempt_review(uuid) from public, anon;
revoke all on function public.get_incorrect_answers(integer) from public, anon;
revoke all on function public.get_bookmarked_questions() from public, anon;
revoke all on function public.admin_save_question(uuid, jsonb) from public, anon;
revoke all on function public.import_questions(uuid, jsonb) from public, anon;
revoke all on function public.set_user_role(uuid, public.user_role) from public, anon;
revoke all on function public.quiz_question_counts(uuid[]) from public;

grant execute on function public.start_quiz_attempt(uuid, public.attempt_mode) to authenticated;
grant execute on function public.start_mistakes_practice(uuid) to authenticated;
grant execute on function public.get_attempt(uuid) to authenticated;
grant execute on function public.answer_question(uuid, uuid, uuid) to authenticated;
grant execute on function public.submit_quiz_attempt(uuid) to authenticated;
grant execute on function public.get_attempt_review(uuid) to authenticated;
grant execute on function public.get_incorrect_answers(integer) to authenticated;
grant execute on function public.get_bookmarked_questions() to authenticated;
grant execute on function public.admin_save_question(uuid, jsonb) to authenticated;
grant execute on function public.import_questions(uuid, jsonb) to authenticated;
grant execute on function public.set_user_role(uuid, public.user_role) to authenticated;
grant execute on function public.quiz_question_counts(uuid[]) to anon, authenticated;
