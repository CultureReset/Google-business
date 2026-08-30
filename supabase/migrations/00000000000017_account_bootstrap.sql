-- =============================================================================
-- 017  Creating an account is a bootstrap problem.
--
--      Access to an account is granted by membership, so the very first
--      membership row cannot be inserted by the policies that protect it: at
--      that instant the creator is not yet a member of anything.
--
--      Rather than loosen those policies -- which would open the door to
--      granting yourself access to somebody else's account -- account creation
--      becomes one function that makes the account and its primary owner
--      together. It is also atomic, so a failure can no longer leave an account
--      with nobody in it.
-- =============================================================================

create or replace function public.create_account_with_owner(
  p_name text,
  p_type public.account_type default 'personal',
  p_country text default 'US'
) returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_user uuid := auth.uid();
  v_account uuid;
begin
  if v_user is null then
    raise exception 'You need to be signed in to create a business account.';
  end if;
  if coalesce(trim(p_name), '') = '' then
    raise exception 'An account needs a name.';
  end if;

  insert into public.accounts (name, type, created_by, country)
  values (trim(p_name), p_type, v_user, p_country)
  returning id into v_account;

  insert into public.account_members (account_id, user_id, role)
  values (v_account, v_user, 'primary_owner');

  return v_account;
end;
$$;

revoke all on function public.create_account_with_owner(text, public.account_type, text) from public;
grant execute on function public.create_account_with_owner(text, public.account_type, text)
  to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- The same visibility problem one level down: INSERT ... RETURNING on
-- `locations` is evaluated against a snapshot that does not yet contain the new
-- row, so the access check inside the read policy finds nothing and the whole
-- statement is rejected. The creator can read what they just made.
-- -----------------------------------------------------------------------------
drop policy if exists locations_read_public on public.locations;
create policy locations_read_public on public.locations for select
  using (
    (status = 'published' and deleted_at is null)
    or public.has_location_access(id, 'site_manager')
    or created_by = auth.uid()
  );
