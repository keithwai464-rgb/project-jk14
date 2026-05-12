# Project JK14

Ghost Agency for Nairobi car rental leads.

## Multi-tenant + RBAC

- **`clients`**: one row per car-rental business (tenant).
- **`users`**: `role` = `admin` (platform) or `client` (scoped to `client_id`).
- **`leads`** / **`lead_events`**: every row has **`client_id`** (events get it from the lead via trigger).

**Demo tenant id** (seeded in `db/init.sql`): `00000000-0000-0000-0000-000000000001`

**Demo logins** (password for both is `password`):

- `admin@jk14.local` — full **Admin** UI at `/admin`
- `owner@demo.rent` — **Client** dashboard at `/dashboard` (only that tenant’s leads)

Admins can use **Clients → Login as client** to impersonate a tenant and open `/dashboard` in their context (banner + **Exit client view**).

### New database

Apply `db/init.sql` once (Docker mounts it on first `db` start, or run manually with `psql`).

### Existing database (already had `leads` without tenancy)

Run `db/migrate_002_multitenant.sql` once against the same Postgres instance, then redeploy apps.

## Run (Docker)

```bash
docker compose up --build
```

- `db`: Postgres on `localhost:5432` (db/user/pass all `jk14`)
- `black-box`: FastAPI on `http://localhost:8000`
- `agency-face`: Next.js on `http://localhost:3000` (sign in required)

`agency-face` needs **`AUTH_SECRET`** (≥ 32 characters). Docker Compose sets a dev default.

## Quick smoke test

1. Sign in at `http://localhost:3000/login` as `owner@demo.rent` / `password`.
2. Create a lead (include **`client_id`** — use the demo UUID above):

```bash
curl -sS -X POST "http://localhost:8000/leads" \
  -H "content-type: application/json" \
  -d '{
    "client_id": "00000000-0000-0000-0000-000000000001",
    "source": "manual",
    "phone_e164": "+254700000000",
    "full_name": "Test Lead",
    "trigger": "manual"
  }'
```

3. Refresh **`/dashboard`** — the lead should appear. Sign in as admin to see **all** tenants under **`/admin`**.

## WhatsApp vetting stub

Each inbound message must include **`client_id`** so leads stay tenant-scoped:

```bash
curl -sS -X POST "http://localhost:3000/api/whatsapp/webhook" \
  -H "content-type: application/json" \
  -d '{"client_id":"00000000-0000-0000-0000-000000000001","from":"+254700000000","text":"hi","owner_phone_e164":"+254711111111"}'
```

## Deploy on Render (`agency-face`)

- **Root Directory**: `project-jk14/agency-face`
- **Build Command**: `npm install && npm run build`
- **Start Command**: `npm run start`

Environment:

- **`DATABASE_URL`**: Render Postgres URL (pool uses TLS by default; set `DATABASE_SSL=false` only for non-TLS Postgres).
- **`AUTH_SECRET`**: at least **32 characters** (session encryption).

The DB pool is created on **first request**, not at module load, so `next build` can succeed without `DATABASE_URL` during the build step.
