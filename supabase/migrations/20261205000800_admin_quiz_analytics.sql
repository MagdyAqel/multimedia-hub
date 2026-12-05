create or replace function public.admin_quiz_question_stats(p_quiz_id uuid)
returns table (question_id uuid, attempt_count bigint, percent_correct integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  return query
  with presented as (
    select a.id as attempt_id, ids.question_id
    from public.quiz_attempts a
    cross join lateral unnest(a.question_ids) as ids(question_id)
    where a.quiz_id = p_quiz_id and a.status <> 'in_progress'
  )
  select q.id,
         count(p.attempt_id),
         coalesce(round(100.0 * count(*) filter (where aa.is_correct) / nullif(count(p.attempt_id), 0)), 0)::integer
  from public.questions q
  left join presented p on p.question_id = q.id
  left join public.attempt_answers aa on aa.attempt_id = p.attempt_id and aa.question_id = q.id
  where q.quiz_id = p_quiz_id
  group by q.id, q.sort_order
  order by q.sort_order, q.id;
end;
$$;

revoke all on function public.admin_quiz_question_stats(uuid) from public, anon, authenticated;
grant execute on function public.admin_quiz_question_stats(uuid) to authenticated;
