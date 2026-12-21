alter table public.questions add column image_path text
  check (image_path is null or image_path ~ '^[a-f0-9-]{36}[.](png|jpg|webp)$');

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('question-media', 'question-media', false, 5242880, array['image/png','image/jpeg','image/webp'])
on conflict (id) do update set
  public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create index questions_image_path_idx on public.questions (image_path) where image_path is not null;

create or replace function public.can_read_question_media(p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null and exists (
    select 1 from public.questions q
    where q.image_path = p_path and public.question_is_available(q.id)
  );
$$;

create policy "question-media: signed-in read"
on storage.objects for select to authenticated using (
  bucket_id = 'question-media' and ((select public.is_admin()) or public.can_read_question_media(name))
);
create policy "question-media: admin insert"
on storage.objects for insert to authenticated
with check (bucket_id = 'question-media' and (select public.is_admin()));
create policy "question-media: admin update"
on storage.objects for update to authenticated
using (bucket_id = 'question-media' and (select public.is_admin()))
with check (bucket_id = 'question-media' and (select public.is_admin()));
create policy "question-media: admin delete"
on storage.objects for delete to authenticated
using (bucket_id = 'question-media' and (select public.is_admin()));

create or replace function public.admin_save_question_media(
  p_quiz_id uuid, p_question jsonb, p_image_path text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  saved_id uuid;
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if p_image_path is not null and not exists (
    select 1 from storage.objects where bucket_id = 'question-media' and name = p_image_path
  ) then
    raise exception 'QUESTION_MEDIA_NOT_FOUND';
  end if;
  saved_id := public.admin_save_question(p_quiz_id, p_question);
  update public.questions set image_path = p_image_path where id = saved_id;
  return saved_id;
end;
$$;

-- The standard PostgreSQL SQL-test image has no HTTP extension. On Supabase,
-- install it in the dedicated extensions schema for calls to the Storage signer.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'http') then
    create extension if not exists http with schema extensions;
  end if;
end;
$$;

create or replace function public.get_attempt_question_media(p_attempt_id uuid, p_question_id uuid default null)
returns table (question_id uuid, signed_url text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  attempt public.quiz_attempts;
  paths text[];
  headers jsonb;
  storage_url text;
  http_schema name;
  response jsonb;
  local_storage boolean;
begin
  attempt := public._own_attempt(p_attempt_id);
  select array_agg(distinct q.image_path) into paths
  from public.questions q
  where q.id = any(attempt.question_ids)
    and (p_question_id is null or q.id = p_question_id)
    and q.image_path is not null
    and public.can_read_question_media(q.image_path);
  if paths is null then return; end if;

  if to_regclass('vault.decrypted_secrets') is not null then
    execute 'select decrypted_secret from vault.decrypted_secrets where name = $1'
      into storage_url using 'question_media_storage_url';
  end if;
  headers := nullif(current_setting('request.headers', true), '')::jsonb;
  select n.nspname into http_schema from pg_catalog.pg_extension e
  join pg_catalog.pg_namespace n on n.oid = e.extnamespace where e.extname = 'http';
  if http_schema is null or storage_url is null or headers->>'authorization' is null then
    raise exception 'QUESTION_MEDIA_UNAVAILABLE';
  end if;

  -- Local Supabase uses an internal Docker service. Hosted signers use HTTPS.
  storage_url := rtrim(storage_url, '/');
  local_storage := storage_url ~ '^http://supabase_storage_[a-zA-Z0-9_-]+:5000$';
  if not local_storage and storage_url !~ '^https://[a-zA-Z0-9.-]+/storage/v1$' then
    raise exception 'QUESTION_MEDIA_UNAVAILABLE';
  end if;
  if local_storage then
    execute format('select %I.http_set_curlopt(''CURLOPT_PROXY'', '''')', http_schema);
  end if;

  -- The URL comes from database configuration. Authentication remains the
  -- caller's access token and Storage independently applies its bucket policy.
  execute format(
    $request$select case when status between 200 and 299 then content::jsonb end
    from %1$I.http(row(
      'POST', $1, array[
        row('authorization', $2)::%1$I.http_header,
        row('apikey', $3)::%1$I.http_header
      ], 'application/json', $4
    )::%1$I.http_request)$request$, http_schema
  ) into response
  using rtrim(storage_url, '/') || '/object/sign/question-media',
        headers->>'authorization', coalesce(headers->>'apikey', ''),
        jsonb_build_object('expiresIn', 600, 'paths', paths)::text;

  if local_storage then
    execute format('select %I.http_reset_curlopt()', http_schema);
  end if;
  if jsonb_typeof(response) is distinct from 'array' then
    raise exception 'QUESTION_MEDIA_UNAVAILABLE';
  end if;

  return query
  select q.id, '/storage/v1' || (item->>'signedURL')
  from jsonb_array_elements(response) item
  join public.questions q on q.image_path = item->>'path'
  where q.id = any(attempt.question_ids)
    and (p_question_id is null or q.id = p_question_id)
    and item->>'signedURL' like '/object/sign/question-media/%';
exception
  when sqlstate '58000' then
    if local_storage then
      execute format('select %I.http_reset_curlopt()', http_schema);
    end if;
    raise exception 'QUESTION_MEDIA_UNAVAILABLE';
end;
$$;

revoke all on function public.can_read_question_media(text) from public, anon, authenticated;
revoke all on function public.admin_save_question_media(uuid, jsonb, text) from public, anon, authenticated;
revoke all on function public.get_attempt_question_media(uuid, uuid) from public, anon, authenticated;
grant execute on function public.can_read_question_media(text) to authenticated;
grant execute on function public.admin_save_question_media(uuid, jsonb, text) to authenticated;
grant execute on function public.get_attempt_question_media(uuid, uuid) to authenticated;
