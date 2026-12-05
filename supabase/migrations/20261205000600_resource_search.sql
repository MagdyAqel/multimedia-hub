-- Match the resource search's substring filters on each language and description.
create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;

-- Use the extension's installed schema so this also works if pg_trgm already exists.
do $$
declare
  extension_schema name;
  search_column name;
begin
  select n.nspname into strict extension_schema
  from pg_catalog.pg_extension e
  join pg_catalog.pg_namespace n on n.oid = e.extnamespace
  where e.extname = 'pg_trgm';

  foreach search_column in array array['title_en', 'title_ar', 'description']::name[] loop
    execute format(
      'create index %I on public.resources using gin (%I %I.gin_trgm_ops)',
      'resources_' || search_column || '_trgm_idx',
      search_column,
      extension_schema
    );
  end loop;
end;
$$;
