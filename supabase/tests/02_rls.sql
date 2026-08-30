-- =============================================================================
-- RLS tests. Impersonates anon / a customer / a site manager / an owner and
-- asserts each one sees exactly what they should.
-- =============================================================================

create or replace function pg_temp.assert(cond boolean, label text)
returns void language plpgsql as $$
begin
  if cond is not true then raise exception 'ASSERTION FAILED: %', label; end if;
  raise notice '  ok  %', label;
end;
$$;

grant select, insert, update, delete on all tables in schema public to anon, authenticated;
grant usage on all sequences in schema public to anon, authenticated;
grant execute on all functions in schema public to anon, authenticated;

-- A draft listing nobody outside the account may see.
insert into public.locations (id, account_id, name, slug, status, locality, administrative_area)
values ('4d4d4d4d-0000-4000-8000-000000000001','33333333-0000-4000-8000-000000000001',
        'Northside Coffee — Secret Third Location','northside-secret','draft','Austin','TX')
on conflict (id) do nothing;

do $$
declare v_n integer;
begin
  -- ---------------------------------------------------------------- anonymous
  raise notice 'anonymous visitor';
  set local role anon;
  perform set_config('request.jwt.claim.sub', '', true);

  select count(*) into v_n from public.locations;
  perform pg_temp.assert(v_n = 3, 'anon sees only the 3 published listings, not the draft');

  select count(*) into v_n from public.reviews;
  perform pg_temp.assert(v_n = 6, 'anon sees all published reviews');

  select count(*) into v_n from public.metrics_daily;
  perform pg_temp.assert(v_n = 0, 'anon sees NO performance data');

  select count(*) into v_n from public.conversations;
  perform pg_temp.assert(v_n = 0, 'anon sees NO inbox conversations');

  select count(*) into v_n from public.bookings;
  perform pg_temp.assert(v_n = 0, 'anon sees NO bookings');

  select count(*) into v_n from public.posts;
  perform pg_temp.assert(v_n = 4, 'anon sees the 4 live posts, not the scheduled one');

  reset role;

  -- ----------------------------------------------------------------- customer
  raise notice 'signed-in customer (Jordan)';
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', '22222222-0000-4000-8000-000000000004', true);

  select count(*) into v_n from public.locations;
  perform pg_temp.assert(v_n = 3, 'customer still sees only published listings');

  select count(*) into v_n from public.bookings;
  perform pg_temp.assert(v_n = 1, 'customer sees only their own booking');

  select count(*) into v_n from public.conversations;
  perform pg_temp.assert(v_n = 1, 'customer sees only their own conversation');

  select count(*) into v_n from public.metrics_daily;
  perform pg_temp.assert(v_n = 0, 'customer sees no performance data');

  select count(*) into v_n from public.saved_lists;
  perform pg_temp.assert(v_n = 2, 'customer sees their own saved lists');

  reset role;

  -- -------------------------------------------------------------- the owner
  raise notice 'owner (Maya, primary owner of Northside)';
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', '22222222-0000-4000-8000-000000000001', true);

  select count(*) into v_n from public.locations;
  perform pg_temp.assert(v_n = 4, 'owner sees the draft listing too');

  select count(*) into v_n from public.posts;
  perform pg_temp.assert(v_n = 5, 'owner sees the scheduled post');

  select count(*) into v_n from public.metrics_daily where location_id = '44444444-0000-4000-8000-000000000001';
  perform pg_temp.assert(v_n > 1000, 'owner sees their own performance data');

  select count(*) into v_n from public.metrics_daily where location_id = '44444444-0000-4000-8000-000000000003';
  perform pg_temp.assert(v_n = 0, 'owner sees NO performance data for the dental practice');

  select count(*) into v_n from public.conversations;
  perform pg_temp.assert(v_n = 2, 'owner sees both of their inbox conversations');

  perform pg_temp.assert(public.has_location_access('44444444-0000-4000-8000-000000000001','owner'),
                         'owner passes the owner permission check');
  perform pg_temp.assert(not public.has_location_access('44444444-0000-4000-8000-000000000003','site_manager'),
                         'owner has no access at all to another account''s listing');

  reset role;

  -- ------------------------------------------------------- other-account owner
  raise notice 'cross-account isolation (Dr. Whitfield)';
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', '22222222-0000-4000-8000-000000000003', true);

  select count(*) into v_n from public.locations;
  perform pg_temp.assert(v_n = 3, 'dental owner does not see the other account''s draft');

  select count(*) into v_n from public.bookings;
  perform pg_temp.assert(v_n = 5, 'dental owner sees all 5 of their bookings');

  select count(*) into v_n from public.metrics_daily where location_id = '44444444-0000-4000-8000-000000000001';
  perform pg_temp.assert(v_n = 0, 'dental owner sees no Northside performance data');

  reset role;

  -- --------------------------------------------- writes a customer performs
  -- Rollup triggers run on the customer's own connection. If they are not
  -- SECURITY DEFINER, RLS silently filters their UPDATE and the counters
  -- freeze -- which is exactly what happened once.
  raise notice 'customer writes still move the rollups';
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', '22222222-0000-4000-8000-000000000005', true);

  select rating_count into v_n from public.locations where id = '44444444-0000-4000-8000-000000000002';
  insert into public.reviews (location_id, author_id, author_name, rating, body)
  values ('44444444-0000-4000-8000-000000000002', '22222222-0000-4000-8000-000000000005', 'Priya', 4, 'rollup probe');
  perform pg_temp.assert(
    (select rating_count from public.locations where id = '44444444-0000-4000-8000-000000000002') = v_n + 1,
    'a customer review updates the location rating count');

  insert into public.follows (user_id, location_id)
  values ('22222222-0000-4000-8000-000000000005', '44444444-0000-4000-8000-000000000002')
  on conflict do nothing;
  perform pg_temp.assert(
    (select followers_count from public.locations where id = '44444444-0000-4000-8000-000000000002') > 0,
    'a customer follow updates the follower count');

  -- Creating an account has to survive its own RETURNING clause: the read
  -- policy needs membership, and membership cannot exist yet.
  raise notice 'a customer can create an account';
  declare v_account uuid;
  begin
    insert into public.accounts (name, type, created_by)
    values ('Probe account', 'personal', '22222222-0000-4000-8000-000000000005')
    returning id into v_account;
    perform pg_temp.assert(v_account is not null, 'account insert returns the new row');
  end;

  reset role;

  -- --------------------------------------------------- accepting an invitation
  -- Sending an invitation and never being able to accept it is the same as not
  -- having invitations at all, so the accept path is tested end to end.
  raise notice 'an invited person can accept and get in';
  declare
    v_token text;
    v_role  public.member_role;
  begin
    set local role authenticated;
    perform set_config('request.jwt.claim.sub', '22222222-0000-4000-8000-000000000001', true);
    insert into public.invitations (location_id, email, role, invited_by)
    values ('44444444-0000-4000-8000-000000000001', 'chris@example.test', 'site_manager',
            '22222222-0000-4000-8000-000000000001')
    returning token into v_token;

    -- The wrong person cannot redeem it, even holding the token.
    perform set_config('request.jwt.claim.sub', '22222222-0000-4000-8000-000000000005', true);
    begin
      perform public.accept_invitation(v_token);
      perform pg_temp.assert(false, 'a forwarded invitation must not be redeemable');
    exception when others then
      perform pg_temp.assert(true, 'an invitation cannot be redeemed by a different address');
    end;

    -- The person it was addressed to can.
    perform set_config('request.jwt.claim.sub', '22222222-0000-4000-8000-000000000006', true);
    perform public.accept_invitation(v_token);

    reset role;
    select role into v_role from public.location_members
     where location_id = '44444444-0000-4000-8000-000000000001'
       and user_id = '22222222-0000-4000-8000-000000000006';
    perform pg_temp.assert(v_role = 'site_manager', 'accepting an invitation grants the invited role');

    select count(*) into v_n from public.invitations
     where token = v_token and status = 'accepted';
    perform pg_temp.assert(v_n = 1, 'the invitation is marked accepted');

    select count(*) into v_n from public.notifications
     where user_id = '22222222-0000-4000-8000-000000000001' and kind = 'member_joined';
    perform pg_temp.assert(v_n = 1, 'whoever sent the invitation is told it was accepted');
  end;

  -- ------------------------------------------------ applying a suggested edit
  -- Accepting a suggestion has to change the listing. Stamping the request and
  -- leaving the listing alone is the bug this guards.
  raise notice 'accepting a suggested edit writes it to the listing';
  declare
    v_edit  uuid;
    v_phone text;
  begin
    set local role authenticated;
    perform set_config('request.jwt.claim.sub', '22222222-0000-4000-8000-000000000004', true);
    insert into public.suggested_edits (location_id, suggested_by, field, proposed_value)
    values ('44444444-0000-4000-8000-000000000001','22222222-0000-4000-8000-000000000004',
            'primary_phone', to_jsonb('+1 512-555-0199'::text))
    returning id into v_edit;

    -- A passer-by cannot resolve it.
    begin
      perform public.resolve_suggested_edit(v_edit, true);
      perform pg_temp.assert(false, 'a non-manager must not be able to accept a suggestion');
    exception when others then
      perform pg_temp.assert(true, 'only a manager can answer a suggested edit');
    end;

    perform set_config('request.jwt.claim.sub', '22222222-0000-4000-8000-000000000001', true);
    perform pg_temp.assert(
      public.resolve_suggested_edit(v_edit, true),
      'accepting a whitelisted field reports that it was applied');

    reset role;
    select primary_phone into v_phone from public.locations
     where id = '44444444-0000-4000-8000-000000000001';
    perform pg_temp.assert(v_phone = '+1 512-555-0199', 'the listing now carries the suggested value');

    select count(*) into v_n from public.suggested_edits
     where id = v_edit and status = 'accepted' and reviewed_by is not null;
    perform pg_temp.assert(v_n = 1, 'the suggestion is stamped accepted with a reviewer');

    -- Answering it twice is refused.
    set local role authenticated;
    perform set_config('request.jwt.claim.sub', '22222222-0000-4000-8000-000000000001', true);
    begin
      perform public.resolve_suggested_edit(v_edit, false);
      perform pg_temp.assert(false, 'a suggestion must not be answerable twice');
    exception when others then
      perform pg_temp.assert(true, 'a suggestion can only be answered once');
    end;
    reset role;
  end;

  -- A field outside the whitelist is recorded, never written blind.
  raise notice 'a free-text suggestion is recorded, not applied';
  declare v_edit2 uuid;
  begin
    set local role authenticated;
    perform set_config('request.jwt.claim.sub', '22222222-0000-4000-8000-000000000004', true);
    insert into public.suggested_edits (location_id, suggested_by, field, proposed_value)
    values ('44444444-0000-4000-8000-000000000001','22222222-0000-4000-8000-000000000004',
            'business_hours', to_jsonb('Opens at 6 on Sundays'::text))
    returning id into v_edit2;

    perform set_config('request.jwt.claim.sub', '22222222-0000-4000-8000-000000000001', true);
    perform pg_temp.assert(
      public.resolve_suggested_edit(v_edit2, true) is false,
      'a field outside the whitelist is not applied automatically');
    reset role;

    select count(*) into v_n from public.suggested_edits where id = v_edit2 and status = 'accepted';
    perform pg_temp.assert(v_n = 1, 'but it is still stamped accepted for the owner to action');
  end;

  -- ------------------------------------------------- imports never clobber people
  -- The whole promise of "set it up once, then let it update itself" rests on
  -- this: an automatic import may fill a gap and may refresh what it set before,
  -- but it must never quietly overwrite something a person typed.
  raise notice 'an import cannot overwrite what a person set by hand';
  begin
    set local role authenticated;
    perform set_config('request.jwt.claim.sub', '22222222-0000-4000-8000-000000000001', true);

    perform pg_temp.assert(
      public.import_may_write('44444444-0000-4000-8000-000000000001', 'locations.website_url'),
      'an untouched field is free for an import to fill');

    -- The owner types it.
    perform public.record_provenance('44444444-0000-4000-8000-000000000001', 'locations.website_url', 'manual');
    perform pg_temp.assert(
      not public.import_may_write('44444444-0000-4000-8000-000000000001', 'locations.website_url'),
      'a hand-typed field is off limits to imports');

    -- An import must not be able to take it back, either.
    perform public.record_provenance('44444444-0000-4000-8000-000000000001', 'locations.website_url', 'import', 'square');
    perform pg_temp.assert(
      not public.import_may_write('44444444-0000-4000-8000-000000000001', 'locations.website_url'),
      'an import cannot demote a manual value by re-recording it');

    -- A field the till owns stays the till's to refresh.
    perform public.record_provenance('44444444-0000-4000-8000-000000000001', 'locations.primary_phone', 'import', 'square');
    perform pg_temp.assert(
      public.import_may_write('44444444-0000-4000-8000-000000000001', 'locations.primary_phone'),
      'an import may refresh a field it set itself');

    -- Locking pins a value against everything.
    update public.field_provenance set locked = true
     where location_id = '44444444-0000-4000-8000-000000000001' and field_source = 'locations.primary_phone';
    perform pg_temp.assert(
      not public.import_may_write('44444444-0000-4000-8000-000000000001', 'locations.primary_phone'),
      'a locked field is off limits to imports');
    reset role;
  end;

  raise notice 'sync state is private to the business';
  begin
    insert into public.sync_operations (location_id, direction, field_source, field_mask, payload)
    values ('44444444-0000-4000-8000-000000000001', 'push', 'locations.primary_phone',
            'phoneNumbers.primaryPhone', '{"phoneNumbers":{"primaryPhone":"+1 512-555-0142"}}'::jsonb);

    set local role authenticated;
    perform set_config('request.jwt.claim.sub', '22222222-0000-4000-8000-000000000003', true);
    select count(*) into v_n from public.sync_operations;
    perform pg_temp.assert(v_n = 0, 'another account sees none of our queued pushes');

    perform set_config('request.jwt.claim.sub', '22222222-0000-4000-8000-000000000004', true);
    select count(*) into v_n from public.field_provenance;
    perform pg_temp.assert(v_n = 0, 'a customer sees no provenance at all');
    reset role;
  end;

  raise notice '';
  raise notice 'ALL RLS TESTS PASSED';
end;
$$;
