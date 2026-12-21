-- Aggregate only resources the caller can see and progress the caller owns.
create or replace function public.get_my_progress()
returns table (course_id uuid, done bigint, total bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  viewer uuid := auth.uid();
  admin_view boolean := public.is_admin();
begin
  if viewer is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '28000';
  end if;

  return query
  select r.course_id, count(p.resource_id), count(*)
  from public.resources r
  join public.courses c on c.id = r.course_id
  left join public.chapters ch on ch.id = r.chapter_id
  left join public.resource_progress p on p.resource_id = r.id and p.user_id = viewer
  where admin_view
    or (r.is_published and c.is_published and (r.chapter_id is null or ch.is_published))
  group by r.course_id
  order by r.course_id;
end;
$$;

revoke all on function public.get_my_progress() from public, anon, authenticated;
grant execute on function public.get_my_progress() to authenticated;
