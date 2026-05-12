-- JK14 shared Postgres schema (multi-tenant + RBAC)

create extension if not exists pgcrypto;

-- Lead lifecycle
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

-- RBAC roles
do $$
begin
  if not exists (select 1 from pg_type where typname = 'user_role') then
    create type user_role as enum ('admin', 'client');
  end if;
end
$$;

-- Tenant: car rental business
create table if not exists clients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- App users (admins are global; clients belong to one tenant)
create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  password_hash text not null,
  role user_role not null,
  client_id uuid references clients(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint users_role_client_chk check (
    (role = 'admin' and client_id is null)
    or (role = 'client' and client_id is not null)
  )
);

create index if not exists users_client_id_idx on users (client_id);

create table if not exists leads (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete restrict,

  source text not null,
  trigger text,
  campaign_id text,
  adset_id text,
  ad_id text,

  full_name text,
  phone_e164 text not null,
  email text,

  pickup_city text default 'Nairobi',
  pickup_datetime timestamptz,
  return_datetime timestamptz,
  car_class text,
  budget_kes integer,
  license_verified boolean,

  status lead_status not null default 'new',
  conversation_id text,
  assigned_owner_id uuid,
  owner_phone_e164 text,

  vetting_summary jsonb,
  vetted_at timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists leads_client_id_idx on leads (client_id);
create index if not exists leads_phone_idx on leads (phone_e164);
create index if not exists leads_status_idx on leads (status);
create index if not exists leads_created_at_idx on leads (created_at desc);

create table if not exists lead_events (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references leads(id) on delete cascade,
  client_id uuid not null references clients(id) on delete restrict,
  type text not null,
  payload jsonb,
  created_at timestamptz not null default now()
);

create index if not exists lead_events_lead_id_idx on lead_events (lead_id, created_at desc);
create index if not exists lead_events_client_id_idx on lead_events (client_id, created_at desc);

-- Denormalize client_id on lead_events from parent lead
create or replace function lead_events_set_client_id()
returns trigger as $$
begin
  if new.client_id is null then
    select l.client_id into new.client_id from leads l where l.id = new.lead_id;
  end if;
  if new.client_id is null then
    raise exception 'lead_events: could not resolve client_id for lead %', new.lead_id;
  end if;
  return new;
end;
$$ language plpgsql;

drop trigger if exists lead_events_set_client_id_trg on lead_events;
create trigger lead_events_set_client_id_trg
before insert on lead_events
for each row
execute function lead_events_set_client_id();

-- updated_at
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

drop trigger if exists clients_set_updated_at on clients;
create trigger clients_set_updated_at
before update on clients
for each row
execute function set_updated_at();

-- Seed: default tenant + users (password for both: "password") via Postgres crypt (bcrypt)
insert into clients (id, name)
values ('00000000-0000-0000-0000-000000000001', 'Demo Car Rental Nairobi')
on conflict (id) do nothing;

insert into users (email, password_hash, role, client_id)
values (
  'admin@jk14.local',
  crypt('password', gen_salt('bf')),
  'admin',
  null
)
on conflict (email) do nothing;

insert into users (email, password_hash, role, client_id)
values (
  'owner@demo.rent',
  crypt('password', gen_salt('bf')),
  'client',
  '00000000-0000-0000-0000-000000000001'
)
on conflict (email) do nothing;
