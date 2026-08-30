-- =============================================================================
-- Schema smoke tests. Every check raises an exception on failure, so the whole
-- file is the assertion: if psql exits 0, the schema behaves.
-- Run with scripts/db-test.sh.
-- =============================================================================

create or replace function pg_temp.assert(cond boolean, label text)
returns void language plpgsql as $$
begin
  if cond is not true then
    raise exception 'ASSERTION FAILED: %', label;
  end if;
  raise notice '  ok  %', label;
end;
$$;

do $$
declare
  v_cafe uuid := '44444444-0000-4000-8000-000000000001';
  v_dental uuid := '44444444-0000-4000-8000-000000000003';
  v_n integer;
  v_avg numeric;
begin
  raise notice 'rollups';
  select rating_average, rating_count into v_avg, v_n from public.locations where id = v_cafe;
  perform pg_temp.assert(v_n = 3, 'cafe has 3 published reviews');
  perform pg_temp.assert(v_avg = 3.7, 'cafe average rating is 3.7 (5+4+2)/3');
  perform pg_temp.assert(
    (select rating_histogram from public.locations where id = v_cafe) = '{0,1,0,1,1}'::integer[],
    'histogram counts one 2-star, one 4-star, one 5-star');

  raise notice 'opening hours';
  perform pg_temp.assert(public.is_open_at(v_cafe, '2026-09-01 09:00:00 America/Chicago'), 'cafe open Tue 9am');
  perform pg_temp.assert(not public.is_open_at(v_cafe, '2026-09-01 06:00:00 America/Chicago'), 'cafe closed Tue 6am (opens 6:30)');
  perform pg_temp.assert(not public.is_open_at(v_cafe, '2026-09-01 22:00:00 America/Chicago'), 'cafe closed Tue 10pm');
  perform pg_temp.assert(public.is_open_at(v_cafe, '2026-09-05 08:00:00 America/Chicago'), 'cafe open Sat 8am');
  perform pg_temp.assert(not public.is_open_at(v_cafe, '2026-09-05 07:00:00 America/Chicago'), 'cafe closed Sat 7am (weekend opens 7:30)');

  perform pg_temp.assert(public.is_open_at(v_dental, '2026-08-31 09:00:00 America/Chicago'), 'dental open Mon 9am');
  perform pg_temp.assert(not public.is_open_at(v_dental, '2026-08-31 12:30:00 America/Chicago'), 'dental CLOSED Mon 12:30 (lunch break)');
  perform pg_temp.assert(public.is_open_at(v_dental, '2026-08-31 14:00:00 America/Chicago'), 'dental open Mon 2pm (afternoon shift)');
  perform pg_temp.assert(public.is_open_at(v_dental, '2026-09-03 18:00:00 America/Chicago'), 'dental open Thu 6pm (late night)');
  perform pg_temp.assert(not public.is_open_at(v_dental, '2026-09-04 15:00:00 America/Chicago'), 'dental closed Fri 3pm (half day)');
  perform pg_temp.assert(not public.is_open_at(v_dental, '2026-09-05 10:00:00 America/Chicago'), 'dental closed Saturday');

  raise notice 'special hours';
  perform pg_temp.assert(
    not public.is_open_at(v_cafe, (date '2026-12-25' + time '10:00') at time zone 'America/Chicago'),
    'special hours close the cafe on Christmas Day');

  raise notice 'search';
  select count(*) into v_n from public.search_locations('coffee', null, 30.2672, -97.7431, 50000);
  perform pg_temp.assert(v_n = 2, 'text search finds both coffee shops');
  select count(*) into v_n from public.search_locations(null, 'health-medical');
  perform pg_temp.assert(v_n = 1, 'category browse finds the dental practice');
  select count(*) into v_n from public.search_locations('coffee', null, 30.2672, -97.7431, 2500);
  perform pg_temp.assert(v_n = 1, 'radius filter excludes the Mueller store at 2.5km');
  select count(*) into v_n from public.search_locations(null, null, null, null, 50000, 4.0);
  perform pg_temp.assert(v_n = 2, 'min-rating filter drops the 3.7-star location');

  raise notice 'referential integrity';
  perform pg_temp.assert((select answer_count from public.questions
                          where id = '77777777-0000-4000-8000-000000000001') = 2,
                         'question answer_count trigger counts both answers');
  perform pg_temp.assert((select followers_count from public.locations where id = v_cafe) = 2,
                         'follower counter is maintained');
  perform pg_temp.assert((select unread_for_business from public.conversations
                          where id = '9f9f9f9f-0000-4000-8000-000000000001') = 2,
                         'inbox unread counter counts only customer messages');
  perform pg_temp.assert((select last_message_preview from public.conversations
                          where id = '9f9f9f9f-0000-4000-8000-000000000001') like 'Perfect, thank you%',
                         'conversation preview tracks the latest message');
  perform pg_temp.assert((select count(*) from public.booking_events) >= 5,
                         'booking status history is written by trigger');

  raise notice 'constraints';
  begin
    insert into public.reviews (location_id, author_id, author_name, rating)
    values (v_cafe, '22222222-0000-4000-8000-000000000004', 'Jordan Reyes', 5);
    raise exception 'ASSERTION FAILED: duplicate review should have been rejected';
  exception when unique_violation then
    raise notice '  ok  one review per person per location is enforced';
  end;

  begin
    insert into public.locations (account_id, name, latitude, longitude)
    values ('33333333-0000-4000-8000-000000000001', 'Bad geo', 999, 0);
    raise exception 'ASSERTION FAILED: out-of-range latitude should have been rejected';
  exception when check_violation then
    raise notice '  ok  latitude/longitude bounds are enforced';
  end;

  begin
    insert into public.location_categories (location_id, category_id, is_primary)
    values (v_cafe, '11111111-0000-4000-8000-000000000001', true);
    raise exception 'ASSERTION FAILED: second primary category should have been rejected';
  exception when unique_violation then
    raise notice '  ok  only one primary category per location';
  end;

  raise notice '';
  raise notice 'ALL SCHEMA TESTS PASSED';
end;
$$;
