-- Store social preferences separately from the administrative account directory.
create table public.profile_identity (
  user_id uuid primary key references public.profiles(id) on delete cascade default auth.uid(),
  username text unique check (username collate "C" ~ '^[a-z0-9_]{3,24}$'),
  avatar text not null default 'reader' check (avatar in ('reader', 'maker', 'explorer')),
  background text not null default 'iris' check (background in ('iris', 'sea', 'sand')),
  discoverable boolean not null default false,
  accept_invites boolean not null default false
);

alter table public.profile_identity enable row level security;
revoke all on public.profile_identity from public, anon, authenticated;
grant select on public.profile_identity to authenticated;
grant insert (username, avatar, background, discoverable, accept_invites)
  on public.profile_identity to authenticated;
grant update (username, avatar, background, discoverable, accept_invites)
  on public.profile_identity to authenticated;
create policy profile_identity_owner on public.profile_identity
  for all to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Update the existing profile and its private preferences in one transaction.
create function public.save_profile_identity(
  p_name text, p_locale text, p_username text, p_avatar text, p_background text,
  p_discoverable boolean, p_accept_invites boolean
) returns public.profiles
language plpgsql security invoker set search_path = ''
as $$
declare
  updated public.profiles;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  update public.profiles
  set full_name = nullif(btrim(p_name), ''), preferred_locale = p_locale
  where id = auth.uid() returning * into updated;
  if not found then raise exception 'NOT_AUTHENTICATED'; end if;

  insert into public.profile_identity (username, avatar, background, discoverable, accept_invites)
  values (nullif(lower(btrim(p_username) collate "C"), ''), p_avatar, p_background, p_discoverable, p_accept_invites)
  on conflict (user_id) do update
  set username = excluded.username, avatar = excluded.avatar, background = excluded.background,
      discoverable = excluded.discoverable, accept_invites = excluded.accept_invites;
  return updated;
end;
$$;
revoke all on function public.save_profile_identity(text, text, text, text, text, boolean, boolean) from public, anon;
grant execute on function public.save_profile_identity(text, text, text, text, text, boolean, boolean) to authenticated;
