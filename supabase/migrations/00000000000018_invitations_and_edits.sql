-- =============================================================================
-- 018  Two flows that were open at one end.
--
--      1. An invitation could be sent and revoked, but never accepted, so an
--         invited manager had no way in. Accepting is a bootstrap problem of
--         the same shape as creating an account: the row that grants access
--         cannot be written by the policies that guard access. So it is a
--         function, keyed on the invitation token -- which only the person who
--         received the invitation has.
--
--      2. Accepting a suggested edit only stamped the request as accepted; the
--         value the customer proposed was never written to the listing. An
--         owner pressing Accept reasonably expects the listing to change.
--         Applying it needs a dynamic column write, which is exactly the kind
--         of thing that belongs behind a whitelist in one audited function
--         rather than spread across the app.
-- =============================================================================

-- ------------------------------------------------------------- invitations --
create or replace function public.accept_invitation(p_token text)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_invite public.invitations%rowtype;
  v_email  extensions.citext;
begin
  if auth.uid() is null then
    raise exception 'Sign in to accept an invitation.';
  end if;

  select email into v_email from public.profiles where id = auth.uid();

  select * into v_invite from public.invitations
   where token = p_token and status = 'pending'
   for update;

  if not found then
    raise exception 'That invitation is no longer available.';
  end if;
  if v_invite.expires_at < now() then
    update public.invitations set status = 'expired' where id = v_invite.id;
    raise exception 'That invitation has expired.';
  end if;
  -- The token proves the invitation reached them; the address has to match too,
  -- so a forwarded link cannot be redeemed by somebody else.
  if v_invite.email is distinct from v_email then
    raise exception 'That invitation was sent to a different email address.';
  end if;

  if v_invite.account_id is not null then
    insert into public.account_members (account_id, user_id, role)
    values (v_invite.account_id, auth.uid(), v_invite.role)
    on conflict (account_id, user_id) do update set role = excluded.role;
  end if;

  if v_invite.location_id is not null then
    insert into public.location_members (location_id, user_id, role)
    values (v_invite.location_id, auth.uid(), v_invite.role)
    on conflict (location_id, user_id) do update set role = excluded.role;
  end if;

  update public.invitations
     set status = 'accepted', responded_at = now()
   where id = v_invite.id;

  -- Tell whoever sent it.
  insert into public.notifications (user_id, location_id, kind, title, body)
  values (
    v_invite.invited_by,
    v_invite.location_id,
    'member_joined',
    'Invitation accepted',
    coalesce(v_email::text, 'Someone') || ' joined as ' || replace(v_invite.role::text, '_', ' ')
  );

  return coalesce(v_invite.location_id, v_invite.account_id);
end;
$$;

revoke all on function public.accept_invitation(text) from public;
grant execute on function public.accept_invitation(text) to authenticated;

-- Turning an invitation down is the invited person's own decision, but the
-- write policy on invitations belongs to whoever sent it, so this needs the
-- same treatment: keyed on the token, and only for the address it was sent to.
create or replace function public.decline_invitation(p_token text)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_invite public.invitations%rowtype;
  v_email  extensions.citext;
begin
  if auth.uid() is null then
    raise exception 'Sign in to answer an invitation.';
  end if;

  select email into v_email from public.profiles where id = auth.uid();

  select * into v_invite from public.invitations
   where token = p_token and status = 'pending'
   for update;
  if not found then
    raise exception 'That invitation is no longer available.';
  end if;
  if v_invite.email is distinct from v_email then
    raise exception 'That invitation was sent to a different email address.';
  end if;

  update public.invitations
     set status = 'declined', responded_at = now()
   where id = v_invite.id;
end;
$$;

revoke all on function public.decline_invitation(text) from public;
grant execute on function public.decline_invitation(text) to authenticated;

-- --------------------------------------------------------- suggested edits --
-- Only these columns may be written by accepting a suggestion. Anything else
-- (hours, or "something else") is recorded and answered by hand: a free-text
-- proposal is not something to apply blind.
create or replace function public.resolve_suggested_edit(
  p_id uuid,
  p_accept boolean
) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_edit    public.suggested_edits%rowtype;
  v_value   text;
  v_applied boolean := false;
begin
  select * into v_edit from public.suggested_edits where id = p_id for update;
  if not found then
    raise exception 'That suggestion no longer exists.';
  end if;
  if not public.has_location_access(v_edit.location_id, 'manager') then
    raise exception 'You do not manage that business.';
  end if;
  if v_edit.status <> 'pending' then
    raise exception 'That suggestion has already been answered.';
  end if;

  if p_accept then
    -- jsonb_typeof lets a proposal arrive as either a JSON string or a bare
    -- scalar without us guessing.
    v_value := case
      when jsonb_typeof(v_edit.proposed_value) = 'string' then v_edit.proposed_value #>> '{}'
      else v_edit.proposed_value::text
    end;
    v_value := nullif(btrim(v_value), '');

    v_applied := v_value is not null and v_edit.field in (
      'name', 'description', 'primary_phone', 'website_url',
      'address_line1', 'address_line2', 'locality',
      'administrative_area', 'postal_code'
    );

    if v_applied then
      case v_edit.field
        when 'name'                then update public.locations set name = v_value where id = v_edit.location_id;
        when 'description'         then update public.locations set description = v_value where id = v_edit.location_id;
        when 'primary_phone'       then update public.locations set primary_phone = v_value where id = v_edit.location_id;
        when 'website_url'         then update public.locations set website_url = v_value where id = v_edit.location_id;
        when 'address_line1'       then update public.locations set address_line1 = v_value where id = v_edit.location_id;
        when 'address_line2'       then update public.locations set address_line2 = v_value where id = v_edit.location_id;
        when 'locality'            then update public.locations set locality = v_value where id = v_edit.location_id;
        when 'administrative_area' then update public.locations set administrative_area = v_value where id = v_edit.location_id;
        when 'postal_code'         then update public.locations set postal_code = v_value where id = v_edit.location_id;
      end case;
    end if;
  end if;

  update public.suggested_edits
     set status = case when p_accept then 'accepted' else 'rejected' end::public.suggested_edit_status,
         reviewed_by = auth.uid(),
         reviewed_at = now()
   where id = p_id;

  return v_applied;
end;
$$;

revoke all on function public.resolve_suggested_edit(uuid, boolean) from public;
grant execute on function public.resolve_suggested_edit(uuid, boolean) to authenticated;

notify pgrst, 'reload schema';
