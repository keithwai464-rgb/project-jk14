-- Shared source of truth for JK14

create extension if not exists pgcrypto;

do $$
begin
  if not exists (select 1 from pg_type where typname = 'lead_status') then
    create type lead_status as enum (
      'new',
      'vetting_started',
      'vetted_passed',
      'vetted_failed',
      'owner_notified',
      'closed_won',
      'closed_lost'
    );
  end if;
end
$$;

create table if not exists leads (
  id uuid primary key default gen_random_uuid(),

  -- provenance
  source text not null,                -- e.g. meta, google, organic, manual
  trigger text,                        -- e.g. flight_arrival, event, social_intent
  campaign_id text,                    -- ad platform campaign id (optional)
  adset_id text,
  ad_id text,

  -- contact
  full_name text,
  phone_e164 text not null,
  email text,

  -- rental intent (filled by ads or WhatsApp vetting)
  pickup_city text default 'Nairobi',
  pickup_datetime timestamptz,
  return_datetime timestamptz,
  car_class text,                      -- economy/suv/van/luxury
  budget_kes integer,
  license_verified boolean,

  -- workflow
  status lead_status not null default 'new',
  conversation_id text,                -- WhatsApp thread id
  assigned_owner_id uuid,              -- future: owners table
  owner_phone_e164 text,               -- for quick routing before owners table exists

  -- vetting outcome summary
  vetting_summary jsonb,
  vetted_at timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists leads_phone_idx on leads (phone_e164);
create index if not exists leads_status_idx on leads (status);
create index if not exists leads_created_at_idx on leads (created_at desc);

create table if not exists lead_events (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references leads(id) on delete cascade,
  type text not null,
  payload jsonb,
  created_at timestamptz not null default now()
);

create index if not exists lead_events_lead_id_idx on lead_events (lead_id, created_at desc);

-- Updated-at trigger
create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists leads_set_updated_at on leads;
create trigger leads_set_updated_at
before update on leads
for each row
execute function set_updated_at();

