create or replace function public.admin_move_item(p_table text, p_id uuid, p_direction integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  parent_column text;
  parent_table text;
  ordering text;
  parent_id uuid;
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if p_table is null or p_table not in ('chapters', 'resources', 'questions')
     or p_direction is null or p_direction not in (-1, 1) then
    raise exception 'INVALID_REORDER' using errcode = '22023';
  end if;

  parent_column := case when p_table = 'questions' then 'quiz_id' else 'course_id' end;
  parent_table := case when p_table = 'questions' then 'quizzes' else 'courses' end;
  ordering := case when p_table = 'resources' then 'sort_order, created_at desc, id'
                   else 'sort_order, created_at, id' end;
  execute format('select %I from public.%I where id = $1', parent_column, p_table)
    into parent_id using p_id;
  if parent_id is null then
    return;
  end if;

  -- Serialize two moves within the same course or quiz.
  execute format('select id from public.%I where id = $1 for no key update', parent_table)
    using parent_id;
  execute format(
    'with ranked as (
       select id, row_number() over (order by %s)::integer as position
       from public.%I where %I = $1
     ), moving as (
       select src.position, dst.position as neighbor
       from ranked src join ranked dst on dst.position = src.position + $3
       where src.id = $2
     ), reordered as (
       select r.id, case when r.position = m.position then m.neighbor
                         when r.position = m.neighbor then m.position
                         else r.position end as sort_order
       from ranked r cross join moving m
     )
     update public.%I t set sort_order = r.sort_order from reordered r
     where t.id = r.id and t.%I = $1 and t.sort_order is distinct from r.sort_order',
    ordering, p_table, parent_column, p_table, parent_column
  ) using parent_id, p_id, p_direction;
end;
$$;

create or replace function public.admin_duplicate_quiz(p_quiz_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  copied_id uuid;
  original_question public.questions;
  copied_question_id uuid;
  copied_sort_order integer := 0;
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  insert into public.quizzes (
    course_id, chapter_id, title_en, title_ar, description, time_limit_seconds,
    questions_per_attempt, shuffle_questions, shuffle_options, allow_practice, is_published, created_by
  )
  select course_id, chapter_id, left(title_en, 193) || ' (copy)', left(title_ar, 193) || ' (نسخة)',
         description, time_limit_seconds, questions_per_attempt, shuffle_questions, shuffle_options,
         allow_practice, false, auth.uid()
  from public.quizzes where id = p_quiz_id
  returning id into copied_id;

  if copied_id is null then
    raise exception 'QUIZ_NOT_AVAILABLE';
  end if;

  for original_question in
    select * from public.questions where quiz_id = p_quiz_id order by sort_order, created_at, id
  loop
    copied_sort_order := copied_sort_order + 1;
    insert into public.questions (quiz_id, type, prompt, explanation, points, sort_order)
    values (copied_id, original_question.type, original_question.prompt, original_question.explanation,
            original_question.points, copied_sort_order)
    returning id into copied_question_id;

    insert into public.question_options (question_id, label, is_correct, sort_order)
    select copied_question_id, label, is_correct, row_number() over (order by sort_order, id)::integer
    from public.question_options where question_id = original_question.id;
  end loop;

  return copied_id;
end;
$$;

revoke all on function public.admin_move_item(text, uuid, integer) from public, anon, authenticated;
revoke all on function public.admin_duplicate_quiz(uuid) from public, anon, authenticated;
grant execute on function public.admin_move_item(text, uuid, integer) to authenticated;
grant execute on function public.admin_duplicate_quiz(uuid) to authenticated;
