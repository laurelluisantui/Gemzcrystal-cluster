-- The In Crowd — initial schema
-- Owner-scoped tables with Row Level Security. Every user-owned row carries owner_id = auth.uid().
-- Private notes live in their own table so no shared projection can ever join them by accident.
-- NOTE: not yet applied to any Supabase project (no project was provisioned for this build).

create extension if not exists pgcrypto;

-- ---------- helpers ----------
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------- enums ----------
create type public.event_category as enum ('service','collab','content','trade','self_care','custom');
create type public.event_status   as enum ('tentative','confirmed','completed','cancelled');
create type public.booking_source as enum ('internal','external');
create type public.trade_status   as enum ('proposed','agreed','in_progress','completed','cancelled');
create type public.party          as enum ('me','them');
create type public.channel        as enum ('instagram','tiktok','email','sms','in_person','other');
create type public.invite_status  as enum ('sent','viewed','accepted','declined','revoked');
create type public.integration    as enum ('google_calendar','los');

-- ---------- profiles & preferences ----------
create table public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  display_name  text not null default 'Club Founder',
  title         text,
  timezone      text not null default 'America/Chicago',
  day_start_hour smallint not null default 8 check (day_start_hour between 0 and 23),
  default_reminders int[] not null default '{60}',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- ---------- creators (The Girls) ----------
create table public.pipeline_stages (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null references auth.users(id) on delete cascade,
  name       text not null check (length(name) between 1 and 60),
  position   int  not null,
  color      text not null default '#F7CFE0',
  created_at timestamptz not null default now(),
  unique (owner_id, position) deferrable initially deferred
);

create table public.creators (
  id                 uuid primary key default gen_random_uuid(),
  owner_id           uuid not null references auth.users(id) on delete cascade,
  stage_id           uuid references public.pipeline_stages(id) on delete set null,
  name               text not null check (length(name) between 1 and 120),
  business_name      text,
  category           text not null default 'Other',
  specialties        text[] not null default '{}',
  instagram          text,
  tiktok             text,
  website            text check (website is null or website ~* '^https?://'),
  booking_link       text check (booking_link is null or booking_link ~* '^https?://'),
  phone              text,
  email              text,
  location           text,
  rates              text,
  tags               text[] not null default '{}',
  favorite           boolean not null default false,
  rating             smallint check (rating between 1 and 5),
  collab_preferences text,
  services_i_can_offer text,
  services_i_want    text,
  priority           text not null default 'medium' check (priority in ('low','medium','high')),
  proposed_collab    text,
  next_action        text,
  last_contact       date,
  next_follow_up     date,
  avatar_color       text,
  is_demo            boolean not null default false,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index creators_owner_idx on public.creators(owner_id);
create index creators_stage_idx on public.creators(owner_id, stage_id);
create index creators_follow_idx on public.creators(owner_id, next_follow_up);

-- PRIVATE: never exposed to collaborators, never joined by guest functions.
create table public.creator_private_notes (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null references auth.users(id) on delete cascade,
  creator_id uuid not null references public.creators(id) on delete cascade,
  body       text not null default '',
  updated_at timestamptz not null default now(),
  unique (creator_id)
);

create table public.assets (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null references auth.users(id) on delete cascade,
  bucket       text not null default 'in-crowd-private',
  path         text not null,           -- `${owner_id}/...`; served only through signed URLs
  mime_type    text not null check (mime_type in ('image/png','image/jpeg','image/webp','image/gif')),
  bytes        int  not null check (bytes > 0 and bytes <= 8388608),
  alt          text,
  creator_id   uuid references public.creators(id) on delete cascade,  -- portfolio
  created_at   timestamptz not null default now(),
  check (split_part(path, '/', 1) = owner_id::text)
);
create index assets_owner_idx on public.assets(owner_id);

create table public.activities (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null references auth.users(id) on delete cascade,
  creator_id uuid references public.creators(id) on delete cascade,
  kind       text not null,
  summary    text not null,
  at         timestamptz not null default now()
);
create index activities_owner_idx on public.activities(owner_id, at desc);

create table public.tasks (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null references auth.users(id) on delete cascade,
  creator_id uuid references public.creators(id) on delete set null,
  title      text not null,
  done       boolean not null default false,
  due        date,
  created_at timestamptz not null default now()
);
create index tasks_owner_idx on public.tasks(owner_id, done, due);

-- ---------- calendar ----------
create table public.events (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null references auth.users(id) on delete cascade,
  title         text not null check (length(title) between 1 and 200),
  category      public.event_category not null,
  emoji         text,
  color         text check (color is null or color ~* '^#[0-9a-f]{6}$'),
  all_day       boolean not null default false,
  starts_at     timestamptz not null,
  ends_at       timestamptz not null,
  start_date    date,
  end_date      date,
  provider      text,
  creator_id    uuid references public.creators(id) on delete set null,
  location      text,
  cost_cents    int check (cost_cents is null or cost_cents >= 0),  -- ACTUAL cash only
  notes         text,
  status        public.event_status not null default 'confirmed',
  booking_source public.booking_source not null default 'internal',
  booking_link  text check (booking_link is null or booking_link ~* '^https?://'),
  confirmation_received boolean not null default false,
  reminders     int[] not null default '{}',
  recurrence    jsonb,     -- {freq, interval, until?, count?}
  exdates       timestamptz[] not null default '{}',
  google_event_id text,    -- stable base32hex id derived from events.id
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (ends_at > starts_at),
  -- external bookings may not be "confirmed" without a recorded confirmation
  check (not (booking_source = 'external' and status = 'confirmed' and not confirmation_received))
);
create index events_owner_range_idx on public.events(owner_id, starts_at, ends_at);
create unique index events_google_id_idx on public.events(owner_id, google_event_id) where google_event_id is not null;

create table public.event_assets (
  event_id uuid not null references public.events(id) on delete cascade,
  asset_id uuid not null references public.assets(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  primary key (event_id, asset_id)
);

-- Decorative stickers: separate table, no FK to events — moving a sticker can never touch an appointment.
create table public.stickers (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null references auth.users(id) on delete cascade,
  kind       text not null,
  week_start date not null,
  x          real not null check (x between 0 and 1),
  y          real not null check (y between 0 and 1),
  rotation   real not null default 0,
  scale      real not null default 1 check (scale between 0.5 and 2),
  created_at timestamptz not null default now()
);
create index stickers_owner_week_idx on public.stickers(owner_id, week_start);

create table public.reminders (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null references auth.users(id) on delete cascade,
  event_id   uuid references public.events(id) on delete cascade,
  task_id    uuid references public.tasks(id) on delete cascade,
  fire_at    timestamptz not null,
  sent_at    timestamptz,
  channel    text not null default 'in_app'
);
create index reminders_due_idx on public.reminders(fire_at) where sent_at is null;

-- ---------- trades (Pretty Privileges) ----------
create table public.trades (
  id                uuid primary key default gen_random_uuid(),
  owner_id          uuid not null references auth.users(id) on delete cascade,
  creator_id        uuid not null references public.creators(id) on delete cascade,
  i_provide         text not null,
  i_provide_value_cents int not null default 0 check (i_provide_value_cents >= 0), -- estimate, NOT revenue
  i_receive         text not null,
  i_receive_value_cents int not null default 0 check (i_receive_value_cents >= 0), -- estimate, NOT revenue
  cash_difference_cents int not null default 0 check (cash_difference_cents >= 0),
  cash_paid_by      text not null default 'none' check (cash_paid_by in ('me','them','none')),
  proposed_dates    date[] not null default '{}',
  status            public.trade_status not null default 'proposed',
  my_fulfilled      boolean not null default false,
  their_fulfilled   boolean not null default false,
  content_requirements text,
  recurring         text,
  notes             text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index trades_owner_idx on public.trades(owner_id, status);

create table public.deliverables (
  id        uuid primary key default gen_random_uuid(),
  owner_id  uuid not null references auth.users(id) on delete cascade,
  trade_id  uuid not null references public.trades(id) on delete cascade,
  title     text not null,
  owed_by   public.party not null,
  due       date,
  done      boolean not null default false
);
create index deliverables_trade_idx on public.deliverables(trade_id);

-- ---------- conversations (Girl Talk) ----------
create table public.conversations (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null references auth.users(id) on delete cascade,
  creator_id uuid not null references public.creators(id) on delete cascade,
  channel    public.channel not null,
  subject    text not null default '',
  unread     int not null default 0,
  updated_at timestamptz not null default now()
);
create index conversations_owner_idx on public.conversations(owner_id, updated_at desc);

create table public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id         uuid not null references auth.users(id) on delete cascade,
  role            text not null check (role in ('owner','collaborator')),
  primary key (conversation_id, user_id)
);

create table public.messages (
  id              uuid primary key default gen_random_uuid(),
  owner_id        uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  direction       text not null check (direction in ('sent','received','note')),
  body            text not null,
  logged_manually boolean not null default true,  -- no platform API delivery exists
  at              timestamptz not null default now()
);
create index messages_conv_idx on public.messages(conversation_id, at);

create table public.templates (
  id       uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name     text not null,
  body     text not null
);

-- ---------- invitations (The Guest List) ----------
create table public.invitations (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null references auth.users(id) on delete cascade,
  creator_id    uuid not null references public.creators(id) on delete cascade,
  trade_id      uuid references public.trades(id) on delete cascade,
  token_hash    text not null unique,      -- sha256(token); raw token is shown once, never stored
  shared_fields text[] not null default '{}' check (shared_fields <@ array['name','trade_terms','proposed_dates','deliverables','owner_message']),
  message       text,
  expires_at    timestamptz not null check (expires_at <= created_at + interval '30 days'),
  status        public.invite_status not null default 'sent',
  created_at    timestamptz not null default now()
);
create index invitations_owner_idx on public.invitations(owner_id);

-- ---------- lookbook & content ----------
create table public.moodboards (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null references auth.users(id) on delete cascade,
  name       text not null,
  created_at timestamptz not null default now()
);
create table public.moodboard_items (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references auth.users(id) on delete cascade,
  board_id    uuid not null references public.moodboards(id) on delete cascade,
  kind        text not null check (kind in ('image','link')),
  asset_id    uuid references public.assets(id) on delete cascade,
  url         text check (url is null or url ~* '^https?://'),
  caption     text,
  event_id    uuid references public.events(id) on delete set null,
  creator_id  uuid references public.creators(id) on delete set null,
  created_at  timestamptz not null default now()
);
create index moodboard_items_board_idx on public.moodboard_items(board_id);

create table public.content_opportunities (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null references auth.users(id) on delete cascade,
  title      text not null,
  type       text not null,
  event_id   uuid references public.events(id) on delete set null,
  creator_id uuid references public.creators(id) on delete set null,
  due        date,
  status     text not null default 'idea',
  brand_tags text,
  usage_permission text,
  approval   text not null default 'not_needed',
  created_at timestamptz not null default now()
);
create index content_owner_idx on public.content_opportunities(owner_id, due);

-- ---------- integrations ----------
create table public.integration_connections (
  id             uuid primary key default gen_random_uuid(),
  owner_id       uuid not null references auth.users(id) on delete cascade,
  integration    public.integration not null,
  account_label  text,
  -- encrypted with TOKEN_ENCRYPTION_KEY inside Edge Functions; never selectable by clients (see policies)
  refresh_token_ciphertext bytea,
  scopes         text[] not null default '{}',
  status         text not null default 'disconnected',
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (owner_id, integration)
);

create table public.sync_logs (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references auth.users(id) on delete cascade,
  integration public.integration not null,
  level       text not null check (level in ('info','warn','error')),
  message     text not null,
  external_id text,
  idempotency_key text,
  at          timestamptz not null default now()
);
create index sync_logs_owner_idx on public.sync_logs(owner_id, at desc);
create unique index sync_logs_idem_idx on public.sync_logs(owner_id, integration, idempotency_key) where idempotency_key is not null;

-- ---------- updated_at triggers ----------
create trigger t_profiles_u before update on public.profiles for each row execute function public.set_updated_at();
create trigger t_creators_u before update on public.creators for each row execute function public.set_updated_at();
create trigger t_events_u   before update on public.events   for each row execute function public.set_updated_at();
create trigger t_trades_u   before update on public.trades   for each row execute function public.set_updated_at();
create trigger t_integ_u    before update on public.integration_connections for each row execute function public.set_updated_at();

-- ---------- Row Level Security ----------
alter table public.profiles enable row level security;
create policy "own profile" on public.profiles for all using (id = auth.uid()) with check (id = auth.uid());

do $$
declare t text;
begin
  foreach t in array array[
    'pipeline_stages','creators','creator_private_notes','assets','activities','tasks','events','event_assets',
    'stickers','reminders','trades','deliverables','conversations','messages','templates','invitations',
    'moodboards','moodboard_items','content_opportunities','sync_logs'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "owner all" on public.%I for all using (owner_id = auth.uid()) with check (owner_id = auth.uid())', t);
  end loop;
end $$;

-- conversation_members: owners manage; members can read their own membership
alter table public.conversation_members enable row level security;
create policy "owner manages members" on public.conversation_members for all
  using (exists (select 1 from public.conversations c where c.id = conversation_id and c.owner_id = auth.uid()))
  with check (exists (select 1 from public.conversations c where c.id = conversation_id and c.owner_id = auth.uid()));
create policy "member reads self" on public.conversation_members for select using (user_id = auth.uid());

-- integration_connections: owners may see status, but token ciphertext is only reachable by the service role.
alter table public.integration_connections enable row level security;
create policy "owner reads status" on public.integration_connections for select using (owner_id = auth.uid());
revoke select (refresh_token_ciphertext) on public.integration_connections from anon, authenticated;
revoke insert, update, delete on public.integration_connections from anon, authenticated;

-- Guests never get table access: the guest-proposal Edge Function (service role) hashes the
-- token, checks expiry/revocation, and returns a projection without private notes or contacts.
revoke all on public.creator_private_notes from anon;
revoke all on public.invitations from anon;

-- ---------- Storage (private bucket, signed URLs only) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('in-crowd-private', 'in-crowd-private', false, 8388608, array['image/png','image/jpeg','image/webp','image/gif'])
on conflict (id) do nothing;

create policy "owner objects read"   on storage.objects for select using (bucket_id = 'in-crowd-private' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "owner objects write"  on storage.objects for insert with check (bucket_id = 'in-crowd-private' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "owner objects update" on storage.objects for update using (bucket_id = 'in-crowd-private' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "owner objects delete" on storage.objects for delete using (bucket_id = 'in-crowd-private' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- new-user bootstrap: default pipeline stages + profile ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare names text[] := array['Discovered','Interested','Contacted','Awaiting response','In discussion','Trade proposed','Agreed','Booked','Completed','Ongoing','Archived'];
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  for i in 1..array_length(names, 1) loop
    insert into public.pipeline_stages (owner_id, name, position) values (new.id, names[i], i - 1);
  end loop;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
