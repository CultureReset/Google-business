-- =============================================================================
-- 001  Extensions, enums, shared helper functions
-- =============================================================================

create extension if not exists "pgcrypto"  with schema extensions;  -- gen_random_uuid
create extension if not exists "citext"    with schema extensions;  -- case-insensitive text
create extension if not exists "pg_trgm"   with schema extensions;  -- fuzzy search
create extension if not exists "unaccent"  with schema extensions;  -- accent-insensitive search
create extension if not exists "cube"      with schema extensions;
create extension if not exists "earthdistance" with schema extensions; -- geo radius search

-- -----------------------------------------------------------------------------
-- Access / identity
-- -----------------------------------------------------------------------------
create type public.account_type as enum ('personal', 'organization');

-- Mirrors Google's role model exactly.
create type public.member_role as enum (
  'primary_owner',  -- one per account; cannot be removed, can transfer ownership
  'owner',          -- full control incl. adding/removing users
  'manager',        -- edit everything except users & account deletion
  'site_manager'    -- posts, reviews, photos, Q&A only. No business-info edits.
);

create type public.invitation_status as enum ('pending', 'accepted', 'declined', 'expired', 'revoked');

-- -----------------------------------------------------------------------------
-- Listing lifecycle
-- -----------------------------------------------------------------------------
create type public.location_status as enum (
  'draft',            -- being created, never published
  'pending_review',   -- submitted, awaiting moderation
  'published',        -- live and publicly visible
  'suspended',        -- policy violation, hidden from public
  'closed_temporarily',
  'closed_permanently'
);

create type public.verification_method as enum ('postcard', 'phone', 'sms', 'email', 'video', 'instant', 'bulk_upload');
create type public.verification_status as enum ('unverified', 'pending', 'in_review', 'verified', 'failed', 'expired');

-- Storefront vs service-area vs hybrid (Google's three business models)
create type public.business_model as enum ('storefront', 'service_area', 'hybrid');

-- -----------------------------------------------------------------------------
-- Content
-- -----------------------------------------------------------------------------
create type public.media_category as enum (
  'logo', 'cover', 'profile', 'exterior', 'interior', 'product', 'at_work',
  'team', 'food_and_drink', 'menu', 'common_area', 'rooms', 'video', 'additional'
);
create type public.media_kind as enum ('photo', 'video');
create type public.media_source as enum ('owner', 'customer', 'import');
create type public.moderation_status as enum ('pending', 'approved', 'rejected', 'flagged');

create type public.post_type as enum ('update', 'event', 'offer', 'product', 'alert');
create type public.post_status as enum ('draft', 'scheduled', 'live', 'expired', 'rejected', 'removed');
create type public.post_cta as enum (
  'none', 'book', 'order_online', 'buy', 'learn_more', 'sign_up', 'call_now', 'get_offer'
);

create type public.attribute_value_type as enum ('bool', 'enum', 'url', 'text', 'repeated_enum');

create type public.hours_kind as enum (
  'regular', 'drive_through', 'happy_hour', 'delivery', 'takeout', 'kitchen',
  'breakfast', 'brunch', 'lunch', 'dinner', 'pickup', 'senior_hours', 'online_service'
);

create type public.day_of_week as enum ('sunday','monday','tuesday','wednesday','thursday','friday','saturday');

create type public.link_kind as enum (
  'website', 'appointment', 'menu', 'order_ahead', 'reservations', 'gift_card',
  'facebook', 'instagram', 'x', 'tiktok', 'youtube', 'linkedin', 'pinterest', 'other'
);

-- -----------------------------------------------------------------------------
-- Reviews / Q&A
-- -----------------------------------------------------------------------------
create type public.review_status as enum ('published', 'pending', 'removed', 'flagged', 'spam');
create type public.report_reason as enum (
  'off_topic', 'spam', 'conflict_of_interest', 'profanity', 'bullying',
  'discrimination', 'personal_information', 'not_helpful', 'illegal', 'other'
);
create type public.report_status as enum ('open', 'reviewing', 'upheld', 'dismissed');

-- -----------------------------------------------------------------------------
-- Commerce
-- -----------------------------------------------------------------------------
create type public.price_type as enum ('fixed', 'from', 'range', 'hourly', 'free', 'no_price', 'call');
create type public.service_kind as enum ('structured', 'custom');

create type public.booking_status as enum (
  'requested', 'confirmed', 'rescheduled', 'completed', 'cancelled_by_customer',
  'cancelled_by_business', 'no_show'
);

create type public.order_status as enum ('pending','confirmed','ready','completed','cancelled');

-- -----------------------------------------------------------------------------
-- Messaging
-- -----------------------------------------------------------------------------
create type public.conversation_status as enum ('open', 'snoozed', 'closed', 'blocked');
create type public.message_sender as enum ('customer', 'business', 'system', 'auto_reply');

-- -----------------------------------------------------------------------------
-- Insights
-- -----------------------------------------------------------------------------
-- Mirrors the metric set the real Performance tab reports.
create type public.metric_key as enum (
  'impressions_maps_desktop', 'impressions_maps_mobile',
  'impressions_search_desktop', 'impressions_search_mobile',
  'profile_views',
  'search_direct', 'search_discovery', 'search_branded',
  'website_clicks', 'direction_requests', 'call_clicks',
  'message_conversations', 'bookings', 'menu_views', 'photo_views',
  'post_views', 'post_clicks', 'order_clicks'
);

create type public.interaction_kind as enum (
  'view_profile', 'view_photos', 'view_menu', 'view_posts', 'click_website',
  'click_directions', 'click_call', 'click_message', 'click_booking', 'click_order', 'share'
);

-- -----------------------------------------------------------------------------
-- Platform
-- -----------------------------------------------------------------------------
create type public.suggested_edit_status as enum ('pending', 'accepted', 'rejected', 'superseded');

create type public.notification_kind as enum (
  'new_review', 'review_reply', 'new_question', 'new_answer', 'new_message',
  'booking_requested', 'booking_changed', 'post_expiring', 'post_rejected',
  'verification_update', 'suggested_edit', 'member_invited', 'member_joined',
  'performance_summary', 'photo_added', 'listing_suspended', 'system'
);

create type public.notification_channel as enum ('in_app', 'email', 'push', 'sms');

create type public.audit_action as enum ('create', 'update', 'delete', 'publish', 'unpublish', 'login', 'invite', 'role_change', 'export');

-- -----------------------------------------------------------------------------
-- Helper functions
-- -----------------------------------------------------------------------------

-- Keeps updated_at honest without app-layer help.
create or replace function public.tg_set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- URL-safe slug from arbitrary text. Used for locations, categories, collections.
create or replace function public.slugify(v text)
returns text language sql immutable as $$
  select trim(both '-' from
    regexp_replace(
      regexp_replace(lower(extensions.unaccent(coalesce(v, ''))), '[^a-z0-9]+', '-', 'g'),
      '-{2,}', '-', 'g'
    )
  );
$$;

-- Great-circle distance in metres.
create or replace function public.distance_meters(
  lat1 double precision, lng1 double precision,
  lat2 double precision, lng2 double precision
) returns double precision language sql immutable as $$
  select case
    when lat1 is null or lng1 is null or lat2 is null or lng2 is null then null
    else 6371000 * acos(
      least(1.0, greatest(-1.0,
        cos(radians(lat1)) * cos(radians(lat2)) * cos(radians(lng2) - radians(lng1))
        + sin(radians(lat1)) * sin(radians(lat2))
      ))
    )
  end;
$$;
