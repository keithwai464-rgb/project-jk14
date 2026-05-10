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

