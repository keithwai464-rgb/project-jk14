-- Upgrade path: existing single-tenant JK14 → multi-tenant RBAC
create extension if not exists pgcrypto;

-- After this, redeploy apps that expect client_id on leads.

do $$
begin
  if not exists (select 1 from pg_type where typname = 'user_role') then
    create type user_role as enum ('admin', 'client');
  end if;
end
$$;

create table if not exists clients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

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

insert into clients (id, name)
values ('00000000-0000-0000-0000-000000000001', 'Demo Car Rental Nairobi')
on conflict (id) do nothing;

alter table leads add column if not exists client_id uuid references clients(id);

update leads
set client_id = '00000000-0000-0000-0000-000000000001'
where client_id is null;

alter table leads alter column client_id set not null;

create index if not exists leads_client_id_idx on leads (client_id);

alter table lead_events add column if not exists client_id uuid references clients(id);

update lead_events e
set client_id = l.client_id
from leads l
where e.lead_id = l.id and e.client_id is null;

alter table lead_events alter column client_id set not null;

create index if not exists lead_events_client_id_idx on lead_events (client_id, created_at desc);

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

drop trigger if exists clients_set_updated_at on clients;
create trigger clients_set_updated_at
before update on clients
for each row
execute function set_updated_at();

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
