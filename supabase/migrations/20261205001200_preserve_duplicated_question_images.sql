-- Keep the private image reference when copying a question into a draft.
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
    insert into public.questions (quiz_id, type, prompt, explanation, points, sort_order, image_path)
    values (copied_id, original_question.type, original_question.prompt, original_question.explanation,
            original_question.points, copied_sort_order, original_question.image_path)
    returning id into copied_question_id;

    insert into public.question_options (question_id, label, is_correct, sort_order)
    select copied_question_id, label, is_correct, row_number() over (order by sort_order, id)::integer
    from public.question_options where question_id = original_question.id;
  end loop;

  return copied_id;
end;
$$;
