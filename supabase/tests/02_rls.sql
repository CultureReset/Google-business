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

  raise notice '';
  raise notice 'ALL RLS TESTS PASSED';
end;
$$;
