-- =============================================================================
-- 012  Domain functions: permissions, rollups, search vector, open-now, search.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Permissions. Every RLS policy funnels through these three helpers, so the
-- role matrix lives in exactly one place.
-- -----------------------------------------------------------------------------
create or replace function public.role_rank(r public.member_role)
returns integer language sql immutable as $$
  select case r
    when 'primary_owner' then 4
    when 'owner'         then 3
    when 'manager'       then 2
    when 'site_manager'  then 1
    else 0
  end;
$$;

-- The effective role a user holds on a location: the stronger of the
-- account-level grant and any location-level grant.
create or replace function public.location_role(p_location_id uuid, p_user_id uuid default auth.uid())
returns public.member_role
language sql stable security definer set search_path = public, extensions as $$
  select r.role
  from (
    select am.role
    from public.account_members am
    join public.locations l on l.account_id = am.account_id
    where l.id = p_location_id and am.user_id = p_user_id
    union all
    select lm.role
    from public.location_members lm
    where lm.location_id = p_location_id and lm.user_id = p_user_id
  ) r
  order by public.role_rank(r.role) desc
  limit 1;
$$;

-- Does the caller hold at least `p_min` on this location?
create or replace function public.has_location_access(
  p_location_id uuid,
  p_min public.member_role default 'site_manager',
  p_user_id uuid default auth.uid()
) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select coalesce(
    public.role_rank(public.location_role(p_location_id, p_user_id)) >= public.role_rank(p_min),
    false
  ) or coalesce((select is_platform_admin from public.profiles where id = p_user_id), false);
$$;

create or replace function public.has_account_access(
  p_account_id uuid,
  p_min public.member_role default 'manager',
  p_user_id uuid default auth.uid()
) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select coalesce(
    (select public.role_rank(am.role) >= public.role_rank(p_min)
     from public.account_members am
     where am.account_id = p_account_id and am.user_id = p_user_id),
    false
  ) or coalesce((select is_platform_admin from public.profiles where id = p_user_id), false);
$$;

-- A listing is publicly readable only when it is live.
create or replace function public.location_is_public(p_location_id uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.locations
    where id = p_location_id and status = 'published' and deleted_at is null
  );
$$;

-- -----------------------------------------------------------------------------
-- Slugs
-- -----------------------------------------------------------------------------
create or replace function public.tg_locations_slug()
returns trigger language plpgsql as $$
declare
  base text;
  candidate text;
  n integer := 1;
begin
  if new.slug is not null and new.slug <> '' then
    return new;
  end if;
  base := public.slugify(
    new.name || case when new.locality is not null then '-' || new.locality else '' end
  );
  if base = '' then base := 'business'; end if;
  candidate := base;
  while exists (select 1 from public.locations where slug = candidate and id <> new.id) loop
    n := n + 1;
    candidate := base || '-' || n;
  end loop;
  new.slug := candidate;
  return new;
end;
$$;
create trigger t_locations_slug before insert or update of name, locality on public.locations
  for each row execute function public.tg_locations_slug();

create or replace function public.tg_accounts_slug()
returns trigger language plpgsql as $$
declare base text; candidate text; n integer := 1;
begin
  if new.slug is not null and new.slug <> '' then return new; end if;
  base := coalesce(nullif(public.slugify(new.name), ''), 'account');
  candidate := base;
  while exists (select 1 from public.accounts where slug = candidate and id <> new.id) loop
    n := n + 1; candidate := base || '-' || n;
  end loop;
  new.slug := candidate;
  return new;
end;
$$;
create trigger t_accounts_slug before insert on public.accounts
  for each row execute function public.tg_accounts_slug();

-- -----------------------------------------------------------------------------
-- Full-text search vector for the public search bar.
-- -----------------------------------------------------------------------------
create or replace function public.tg_locations_search_vector()
returns trigger language plpgsql set search_path = public, extensions as $$
declare cats text;
begin
  select string_agg(c.display_name, ' ')
    into cats
    from public.location_categories lc
    join public.categories c on c.id = lc.category_id
   where lc.location_id = new.id;

  new.search_vector :=
      setweight(to_tsvector('simple', coalesce(new.name, '')), 'A')
    || setweight(to_tsvector('simple', coalesce(cats, '')), 'B')
    || setweight(to_tsvector('simple', coalesce(new.locality, '') || ' ' ||
                                        coalesce(new.administrative_area, '') || ' ' ||
                                        coalesce(new.postal_code, '')), 'C')
    || setweight(to_tsvector('simple', coalesce(new.description, '')), 'D');
  return new;
end;
$$;
create trigger t_locations_search_vector
  before insert or update of name, description, locality, administrative_area, postal_code
  on public.locations
  for each row execute function public.tg_locations_search_vector();

-- Category changes also have to refresh the vector.
create or replace function public.tg_refresh_location_search()
returns trigger language plpgsql set search_path = public as $$
begin
  update public.locations set updated_at = now()
  where id = coalesce(new.location_id, old.location_id);
  return coalesce(new, old);
end;
$$;
create trigger t_location_categories_refresh
  after insert or delete on public.location_categories
  for each row execute function public.tg_refresh_location_search();

-- -----------------------------------------------------------------------------
-- Rating rollup. Keeps locations.rating_average / count / histogram exact.
-- -----------------------------------------------------------------------------
create or replace function public.recalc_location_rating(p_location_id uuid)
returns void language plpgsql set search_path = public as $$
declare
  v_count integer;
  v_avg numeric;
  v_hist integer[];
begin
  select
    count(*),
    coalesce(round(avg(rating)::numeric, 1), 0),
    array[
      count(*) filter (where rating = 1),
      count(*) filter (where rating = 2),
      count(*) filter (where rating = 3),
      count(*) filter (where rating = 4),
      count(*) filter (where rating = 5)
    ]::integer[]
  into v_count, v_avg, v_hist
  from public.reviews
  where location_id = p_location_id and status = 'published' and deleted_at is null;

  update public.locations
     set rating_count = v_count,
         rating_average = v_avg,
         rating_histogram = v_hist
   where id = p_location_id;
end;
$$;

create or replace function public.tg_reviews_rollup()
returns trigger language plpgsql set search_path = public as $$
begin
  perform public.recalc_location_rating(coalesce(new.location_id, old.location_id));
  if tg_op = 'INSERT' and new.author_id is not null then
    update public.profiles set reviews_count = reviews_count + 1,
           contribution_points = contribution_points + 10
     where id = new.author_id;
  elsif tg_op = 'DELETE' and old.author_id is not null then
    update public.profiles set reviews_count = greatest(0, reviews_count - 1)
     where id = old.author_id;
  end if;
  return coalesce(new, old);
end;
$$;
create trigger t_reviews_rollup
  after insert or update of rating, status, deleted_at or delete on public.reviews
  for each row execute function public.tg_reviews_rollup();

-- -----------------------------------------------------------------------------
-- Photo count rollup.
-- -----------------------------------------------------------------------------
create or replace function public.tg_media_rollup()
returns trigger language plpgsql set search_path = public as $$
declare v_loc uuid := coalesce(new.location_id, old.location_id);
begin
  update public.locations
     set photo_count = (
       select count(*) from public.media
        where location_id = v_loc and deleted_at is null and moderation = 'approved'
     )
   where id = v_loc;
  return coalesce(new, old);
end;
$$;
create trigger t_media_rollup
  after insert or update of deleted_at, moderation or delete on public.media
  for each row execute function public.tg_media_rollup();

-- -----------------------------------------------------------------------------
-- Q&A counters
-- -----------------------------------------------------------------------------
create or replace function public.tg_answers_rollup()
returns trigger language plpgsql set search_path = public as $$
declare v_q uuid := coalesce(new.question_id, old.question_id);
begin
  update public.questions
     set answer_count = (select count(*) from public.answers
                          where question_id = v_q and deleted_at is null and status = 'approved')
   where id = v_q;
  return coalesce(new, old);
end;
$$;
create trigger t_answers_rollup
  after insert or update of deleted_at, status or delete on public.answers
  for each row execute function public.tg_answers_rollup();

-- -----------------------------------------------------------------------------
-- Follower counter
-- -----------------------------------------------------------------------------
create or replace function public.tg_follows_rollup()
returns trigger language plpgsql set search_path = public as $$
declare v_loc uuid := coalesce(new.location_id, old.location_id);
begin
  update public.locations
     set followers_count = (select count(*) from public.follows where location_id = v_loc)
   where id = v_loc;
  return coalesce(new, old);
end;
$$;
create trigger t_follows_rollup
  after insert or delete on public.follows
  for each row execute function public.tg_follows_rollup();

-- -----------------------------------------------------------------------------
-- Conversation preview / unread counters, so the inbox list is a single select.
-- -----------------------------------------------------------------------------
create or replace function public.tg_messages_rollup()
returns trigger language plpgsql set search_path = public as $$
begin
  update public.conversations
     set last_message_at = new.created_at,
         last_message_preview = left(new.body, 180),
         last_message_sender = new.sender,
         unread_for_business = case when new.sender = 'customer'
                                    then unread_for_business + 1 else unread_for_business end,
         unread_for_customer = case when new.sender in ('business','auto_reply')
                                    then unread_for_customer + 1 else unread_for_customer end,
         status = case when status = 'closed' then 'open' else status end
   where id = new.conversation_id;
  return new;
end;
$$;
create trigger t_messages_rollup after insert on public.messages
  for each row execute function public.tg_messages_rollup();

-- -----------------------------------------------------------------------------
-- Booking status history
-- -----------------------------------------------------------------------------
create or replace function public.tg_bookings_history()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into public.booking_events (booking_id, to_status, actor_id)
    values (new.id, new.status, auth.uid());
  elsif new.status is distinct from old.status then
    insert into public.booking_events (booking_id, from_status, to_status, actor_id)
    values (new.id, old.status, new.status, auth.uid());
  end if;
  return new;
end;
$$;
create trigger t_bookings_history after insert or update of status on public.bookings
  for each row execute function public.tg_bookings_history();

-- -----------------------------------------------------------------------------
-- Opening hours engine. Returns whether a location is open at a moment,
-- honouring special hours, overnight periods and 24-hour days.
-- -----------------------------------------------------------------------------
create or replace function public.is_open_at(
  p_location_id uuid,
  p_at timestamptz default now(),
  p_kind public.hours_kind default 'regular'
) returns boolean
language plpgsql stable set search_path = public as $$
declare
  v_tz text;
  v_local timestamp;
  v_date date;
  v_time time;
  v_dow public.day_of_week;
  v_prev_dow public.day_of_week;
  v_special public.special_hours%rowtype;
  v_hit boolean := false;
begin
  select timezone into v_tz from public.locations where id = p_location_id;
  if v_tz is null then return null; end if;

  v_local := p_at at time zone v_tz;
  v_date  := v_local::date;
  v_time  := v_local::time;
  v_dow   := (lower(to_char(v_local, 'FMDay')))::public.day_of_week;
  v_prev_dow := (lower(to_char(v_local - interval '1 day', 'FMDay')))::public.day_of_week;

  -- Special hours win outright for that date.
  select * into v_special from public.special_hours
   where location_id = p_location_id and kind = p_kind and date = v_date;
  if found then
    if v_special.is_closed then return false; end if;
    if v_special.is_24_hours then return true; end if;
    return v_time >= v_special.open_time
       and (case when v_special.closes_next_day then true else v_time < v_special.close_time end);
  end if;

  -- Today's periods.
  select true into v_hit from public.business_hours bh
   where bh.location_id = p_location_id and bh.kind = p_kind and bh.day = v_dow
     and (bh.is_24_hours
          or (v_time >= bh.open_time and (bh.closes_next_day or v_time < bh.close_time)))
   limit 1;
  if v_hit then return true; end if;

  -- Yesterday's overnight period spilling into today.
  select true into v_hit from public.business_hours bh
   where bh.location_id = p_location_id and bh.kind = p_kind and bh.day = v_prev_dow
     and bh.closes_next_day and v_time < bh.close_time
   limit 1;

  return coalesce(v_hit, false);
end;
$$;

-- -----------------------------------------------------------------------------
-- Public search RPC. Powers the search bar, the category browse pages and the
-- map. Text + geo + rating + open-now, ranked.
-- -----------------------------------------------------------------------------
create or replace function public.search_locations(
  p_query text default null,
  p_category_slug text default null,
  p_lat double precision default null,
  p_lng double precision default null,
  p_radius_meters integer default 50000,
  p_min_rating numeric default null,
  p_open_now boolean default false,
  p_limit integer default 20,
  p_offset integer default 0
)
returns table (
  id uuid,
  slug text,
  name text,
  description text,
  locality text,
  administrative_area text,
  country_code text,
  latitude double precision,
  longitude double precision,
  rating_average numeric,
  rating_count integer,
  photo_count integer,
  primary_category text,
  primary_category_slug text,
  cover_url text,
  distance_meters double precision,
  is_open boolean,
  rank real
)
language sql stable set search_path = public, extensions as $$
  with base as (
    select
      l.*,
      c.display_name as primary_category,
      c.slug as primary_category_slug,
      (select m.url from public.media m
        where m.location_id = l.id and m.deleted_at is null and m.moderation = 'approved'
        order by m.is_cover desc, m.sort_order, m.created_at limit 1) as cover_url,
      public.distance_meters(p_lat, p_lng, l.latitude, l.longitude) as distance_meters,
      case
        when p_query is null or p_query = '' then 0.0::real
        else ts_rank(l.search_vector, plainto_tsquery('simple', p_query))
             + similarity(l.name, p_query)
      end as rank
    from public.locations l
    left join public.location_categories lc on lc.location_id = l.id and lc.is_primary
    left join public.categories c on c.id = lc.category_id
    where l.status = 'published'
      and l.deleted_at is null
      and (
        p_query is null or p_query = ''
        or l.search_vector @@ plainto_tsquery('simple', p_query)
        or l.name % p_query
      )
      and (
        p_category_slug is null
        or exists (
          select 1 from public.location_categories lc2
          join public.categories c2 on c2.id = lc2.category_id
          where lc2.location_id = l.id and c2.slug = p_category_slug
        )
      )
      and (p_min_rating is null or l.rating_average >= p_min_rating)
      and (
        p_lat is null or p_lng is null
        or (l.latitude is not null
            and public.distance_meters(p_lat, p_lng, l.latitude, l.longitude) <= p_radius_meters)
      )
  )
  select
    b.id, b.slug, b.name, b.description, b.locality, b.administrative_area, b.country_code,
    b.latitude, b.longitude, b.rating_average, b.rating_count, b.photo_count,
    b.primary_category, b.primary_category_slug, b.cover_url, b.distance_meters,
    public.is_open_at(b.id) as is_open,
    b.rank
  from base b
  where (not p_open_now) or public.is_open_at(b.id)
  order by
    b.rank desc,
    b.distance_meters asc nulls last,
    b.rating_average desc,
    b.rating_count desc
  limit greatest(1, least(p_limit, 100))
  offset greatest(0, p_offset);
$$;

-- -----------------------------------------------------------------------------
-- Insights: one call returns the whole Performance screen for a date range.
-- -----------------------------------------------------------------------------
create or replace function public.location_metrics(
  p_location_id uuid,
  p_from date,
  p_to date
) returns table (date date, metric public.metric_key, value integer)
language sql stable set search_path = public as $$
  select d.date::date, m.metric, coalesce(md.value, 0)
  from generate_series(p_from, p_to, interval '1 day') d(date)
  cross join (select unnest(enum_range(null::public.metric_key)) as metric) m
  left join public.metrics_daily md
    on md.location_id = p_location_id and md.date = d.date::date and md.metric = m.metric
  where public.has_location_access(p_location_id, 'site_manager');
$$;

-- Record a public interaction and increment the daily rollup in one step.
create or replace function public.track_interaction(
  p_location_id uuid,
  p_kind public.interaction_kind,
  p_platform text default 'web',
  p_surface text default 'profile',
  p_target_type text default null,
  p_target_id uuid default null,
  p_session_id text default null
) returns void
language plpgsql security definer set search_path = public as $$
declare v_metric public.metric_key;
begin
  if not public.location_is_public(p_location_id) then return; end if;

  insert into public.interactions
    (location_id, kind, user_id, session_id, platform, surface, target_type, target_id)
  values (p_location_id, p_kind, auth.uid(), p_session_id, p_platform, p_surface, p_target_type, p_target_id);

  v_metric := case p_kind
    when 'view_profile'     then 'profile_views'
    when 'view_photos'      then 'photo_views'
    when 'view_menu'        then 'menu_views'
    when 'view_posts'       then 'post_views'
    when 'click_website'    then 'website_clicks'
    when 'click_directions' then 'direction_requests'
    when 'click_call'       then 'call_clicks'
    when 'click_message'    then 'message_conversations'
    when 'click_booking'    then 'bookings'
    when 'click_order'      then 'order_clicks'
    else null
  end;

  if v_metric is not null then
    insert into public.metrics_daily (location_id, date, metric, value)
    values (p_location_id, current_date, v_metric, 1)
    on conflict (location_id, date, metric) do update set value = public.metrics_daily.value + 1;
  end if;

  if p_kind = 'click_call' then
    insert into public.call_metrics (location_id, date, hour, count)
    values (p_location_id, current_date, extract(hour from now())::smallint, 1)
    on conflict (location_id, date, hour) do update set count = public.call_metrics.count + 1;
  end if;
end;
$$;
