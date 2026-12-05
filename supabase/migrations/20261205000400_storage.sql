-- =============================================================================
-- Multimedia Hub — Storage bucket and access policies
--
-- Bucket `course-files` is PRIVATE. Files are served via short-lived signed URLs.
--   * read:   signed-in users, only for objects attached to a published resource
--             (admins can read everything)
--   * write:  admins only
-- Object naming convention: courses/<course_id>/<uuid>-<sanitized-file-name>
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'course-files',
  'course-files',
  false,
  52428800, -- 50 MiB
  array[
    'application/pdf',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'image/png',
    'image/jpeg',
    'image/webp'
  ]
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Is this storage object attached to a resource the current user may see?
-- Runs with the caller's rights so that resource RLS (published-only) applies.
create or replace function public.can_read_course_file(p_object_name text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (select 1 from public.resources r where r.file_path = p_object_name);
$$;
revoke all on function public.can_read_course_file(text) from public, anon;
grant execute on function public.can_read_course_file(text) to authenticated;

create policy "course-files: read published (signed-in)"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'course-files'
    and ((select public.is_admin()) or public.can_read_course_file(name))
  );

create policy "course-files: admin upload"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'course-files' and (select public.is_admin()));

create policy "course-files: admin update"
  on storage.objects for update to authenticated
  using (bucket_id = 'course-files' and (select public.is_admin()))
  with check (bucket_id = 'course-files' and (select public.is_admin()));

create policy "course-files: admin delete"
  on storage.objects for delete to authenticated
  using (bucket_id = 'course-files' and (select public.is_admin()));
