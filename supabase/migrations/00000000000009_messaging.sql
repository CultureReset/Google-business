-- =============================================================================
-- 009  Messaging -- the customer "Message" button and the dashboard inbox.
-- =============================================================================

create table public.conversations (
  id            uuid primary key default gen_random_uuid(),
  location_id   uuid not null references public.locations(id) on delete cascade,
  customer_id   uuid references public.profiles(id) on delete set null,
  -- guest messaging: someone who never signed in
  customer_name text not null default 'Customer',
  customer_email extensions.citext,
  customer_phone text,

  status        public.conversation_status not null default 'open',
  subject       text,

  -- inbox rendering without a join
  last_message_at       timestamptz not null default now(),
  last_message_preview  text,
  last_message_sender   public.message_sender,
  unread_for_business   integer not null default 0,
  unread_for_customer   integer not null default 0,

  assigned_to   uuid references public.profiles(id) on delete set null,
  snoozed_until timestamptz,
  closed_at     timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index conversations_location_idx on public.conversations (location_id, last_message_at desc);
create index conversations_customer_idx on public.conversations (customer_id, last_message_at desc);
create index conversations_open_idx on public.conversations (location_id, last_message_at desc)
  where status = 'open';

create table public.messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender          public.message_sender not null,
  sender_id       uuid references public.profiles(id) on delete set null,
  body            text not null,
  attachments     jsonb not null default '[]'::jsonb,
  read_at         timestamptz,
  delivered_at    timestamptz not null default now(),
  deleted_at      timestamptz,
  created_at      timestamptz not null default now()
);
create index messages_conversation_idx on public.messages (conversation_id, created_at);

-- The welcome message + away message configured under Messages > Settings.
create table public.message_settings (
  location_id       uuid primary key references public.locations(id) on delete cascade,
  is_enabled        boolean not null default true,
  welcome_message   text default 'Thanks for reaching out! We usually reply within a few hours.',
  away_message      text,
  away_enabled      boolean not null default false,
  -- only send the away message outside opening hours
  away_outside_hours boolean not null default true,
  notify_emails     text[] not null default '{}',
  response_time_minutes integer,          -- rolling average, recomputed nightly
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

-- Saved replies the merchant can insert with one click.
create table public.quick_replies (
  id          uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations(id) on delete cascade,
  shortcut    text not null,
  body        text not null,
  use_count   integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (location_id, shortcut)
);

create trigger t_conversations_updated before update on public.conversations for each row execute function public.tg_set_updated_at();
create trigger t_message_settings_updated before update on public.message_settings for each row execute function public.tg_set_updated_at();
create trigger t_quick_replies_updated before update on public.quick_replies for each row execute function public.tg_set_updated_at();
