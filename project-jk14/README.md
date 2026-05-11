# Project JK14

Ghost Agency for Nairobi car rental leads.

## Run

```bash
docker compose up --build
```

- `db`: Postgres on `localhost:5432` (db/user/pass all `jk14`)
- `black-box`: FastAPI on `http://localhost:8000`
- `agency-face`: Next.js dashboard on `http://localhost:3000`

## Quick smoke test

Create a lead:

```bash
curl -sS -X POST "http://localhost:8000/leads" \
  -H "content-type: application/json" \
  -d '{"source":"manual","phone_e164":"+254700000000","full_name":"Test Lead","trigger":"manual"}'
```

Then refresh the dashboard.

## WhatsApp vetting slice (stub)

Simulate inbound WhatsApp messages (each call returns the next reply):

```bash
curl -sS -X POST "http://localhost:3000/api/whatsapp/webhook" \
  -H "content-type: application/json" \
  -d '{"from":"+254700000000","text":"hi","owner_phone_e164":"+254711111111"}'
```

Keep sending replies using the same `from`:

```bash
curl -sS -X POST "http://localhost:3000/api/whatsapp/webhook" \
  -H "content-type: application/json" \
  -d '{"from":"+254700000000","text":"Jane Doe"}'
```

## Deploy on Render (`agency-face`)

- **Root Directory**: `project-jk14/agency-face`
- **Build Command**: `npm install && npm run build`
- **Start Command**: `npm run start`

Set **`DATABASE_URL`** on the web service (e.g. your Render Postgres **Internal** URL). The pool uses **`ssl: true`** by default (required for Render Postgres). Do not set `DATABASE_SSL=false` in production.

The Postgres pool is created on **first request**, not when modules load, so `next build` can succeed even when the DB URL is only available at runtime.

