-- =============================================================================
-- 005  Reviews, owner replies, Q&A -- the loudest part of the public profile
--      and the busiest screen in the dashboard.
-- =============================================================================

create table public.reviews (
  id            uuid primary key default gen_random_uuid(),
  location_id   uuid not null references public.locations(id) on delete cascade,
  author_id     uuid references public.profiles(id) on delete set null,
  -- denormalised so a deleted account still shows "A Google user"-style attribution
  author_name   text not null default 'Someone',
  author_avatar text,

  rating        smallint not null,
  title         text,
  body          text,
  -- optional per-aspect ratings (food / service / atmosphere), like the real thing
  aspect_ratings jsonb not null default '{}'::jsonb,
  visited_at    date,

  status        public.review_status not null default 'published',
  helpful_count integer not null default 0,
  is_edited     boolean not null default false,
  edited_at     timestamptz,

  -- set when the reviewer used the booking flow -- powers a "Verified visit" badge
  booking_id    uuid,
  source        text not null default 'web',

  deleted_at    timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),

  constraint reviews_rating_range check (rating between 1 and 5)
);
-- One review per person per location, mirroring Google's rule.
create unique index reviews_one_per_author
  on public.reviews (location_id, author_id) where author_id is not null and deleted_at is null;
create index reviews_location_idx on public.reviews (location_id, created_at desc)
  where status = 'published' and deleted_at is null;
create index reviews_rating_idx on public.reviews (location_id, rating);
create index reviews_author_idx on public.reviews (author_id, created_at desc);
create index reviews_unanswered_idx on public.reviews (location_id, created_at desc)
  where status = 'published' and deleted_at is null;
create index reviews_body_trgm on public.reviews using gin (body extensions.gin_trgm_ops);

-- Photos attached to a review by the customer.
create table public.review_media (
  id         uuid primary key default gen_random_uuid(),
  review_id  uuid not null references public.reviews(id) on delete cascade,
  media_id   uuid not null references public.media(id) on delete cascade,
  sort_order integer not null default 0,
  unique (review_id, media_id)
);

-- The owner's reply. One per review, editable -- exactly like Google.
-- Deleting a reply removes the row outright (there is nothing to keep), so the
-- uniqueness index is deliberately TOTAL rather than partial: a partial unique
-- index cannot back an ON CONFLICT clause, which is how a reply is upserted.
create table public.review_replies (
  id         uuid primary key default gen_random_uuid(),
  review_id  uuid not null references public.reviews(id) on delete cascade,
  location_id uuid not null references public.locations(id) on delete cascade,
  body       text not null,
  author_id  uuid references public.profiles(id) on delete set null,
  is_edited  boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint review_replies_one_per_review unique (review_id)
);

-- "Helpful?" votes from other customers.
create table public.review_votes (
  review_id  uuid not null references public.reviews(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  is_helpful boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (review_id, user_id)
);

-- Owner "report a review" + public "report" share this queue.
create table public.review_reports (
  id          uuid primary key default gen_random_uuid(),
  review_id   uuid not null references public.reviews(id) on delete cascade,
  reporter_id uuid references public.profiles(id) on delete set null,
  reason      public.report_reason not null,
  details     text,
  status      public.report_status not null default 'open',
  resolved_by uuid references public.profiles(id) on delete set null,
  resolution_note text,
  resolved_at timestamptz,
  created_at  timestamptz not null default now()
);
create index review_reports_open_idx on public.review_reports (status, created_at desc);
create index review_reports_review_idx on public.review_reports (review_id);

-- -----------------------------------------------------------------------------
-- Q&A -- anyone can ask, anyone can answer, the owner's answer is badged.
-- -----------------------------------------------------------------------------
create table public.questions (
  id          uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations(id) on delete cascade,
  author_id   uuid references public.profiles(id) on delete set null,
  author_name text not null default 'Someone',
  body        text not null,
  status      public.moderation_status not null default 'approved',
  upvotes     integer not null default 0,
  answer_count integer not null default 0,
  deleted_at  timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index questions_location_idx on public.questions (location_id, upvotes desc, created_at desc)
  where deleted_at is null;

create table public.answers (
  id          uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  author_id   uuid references public.profiles(id) on delete set null,
  author_name text not null default 'Someone',
  body        text not null,
  -- true when written from the dashboard: renders the "Owner" badge
  is_owner_answer boolean not null default false,
  status      public.moderation_status not null default 'approved',
  upvotes     integer not null default 0,
  deleted_at  timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index answers_question_idx on public.answers (question_id, is_owner_answer desc, upvotes desc)
  where deleted_at is null;

create table public.question_votes (
  question_id uuid not null references public.questions(id) on delete cascade,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (question_id, user_id)
);
create table public.answer_votes (
  answer_id uuid not null references public.answers(id) on delete cascade,
  user_id   uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (answer_id, user_id)
);

create trigger t_reviews_updated        before update on public.reviews        for each row execute function public.tg_set_updated_at();
create trigger t_review_replies_updated before update on public.review_replies for each row execute function public.tg_set_updated_at();
create trigger t_questions_updated      before update on public.questions      for each row execute function public.tg_set_updated_at();
create trigger t_answers_updated        before update on public.answers        for each row execute function public.tg_set_updated_at();
