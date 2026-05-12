from __future__ import annotations

import os
import re
from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from fastapi import FastAPI, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool


DATABASE_URL = os.environ.get("DATABASE_URL")
if not DATABASE_URL:
    raise RuntimeError("DATABASE_URL is required")

# Render Postgres expects TLS; local Docker often does not.
_conn = DATABASE_URL
if os.environ.get("DATABASE_SSL", "").lower() in ("1", "true", "yes"):
    _conn = DATABASE_URL + ("&" if "?" in DATABASE_URL else "?") + "sslmode=require"
elif re.search(r"render\.com|neon\.tech|supabase\.co", DATABASE_URL, re.I) and "sslmode=" not in DATABASE_URL:
    _conn = DATABASE_URL + ("&" if "?" in DATABASE_URL else "?") + "sslmode=require"

pool = ConnectionPool(conninfo=_conn, min_size=1, max_size=10, kwargs={"row_factory": dict_row})

app = FastAPI(title="JK14 Black Box", version="0.2.0")

LeadStatus = Literal[
    "new",
    "vetting_started",
    "vetted_passed",
    "vetted_failed",
    "owner_notified",
    "closed_won",
    "closed_lost",
]


class LeadCreate(BaseModel):
    client_id: UUID
    source: str
    phone_e164: str

    trigger: str | None = None
    campaign_id: str | None = None
    adset_id: str | None = None
    ad_id: str | None = None

    full_name: str | None = None
    email: str | None = None

    pickup_city: str | None = None
    pickup_datetime: datetime | None = None
    return_datetime: datetime | None = None
    car_class: str | None = None
    budget_kes: int | None = Field(default=None, ge=0)

    owner_phone_e164: str | None = None


class LeadOut(BaseModel):
    model_config = ConfigDict(extra="ignore")

    id: UUID
    client_id: UUID
    source: str
    phone_e164: str
    status: LeadStatus
    created_at: datetime
    updated_at: datetime

    full_name: str | None = None
    trigger: str | None = None
    pickup_city: str | None = None
    pickup_datetime: datetime | None = None
    return_datetime: datetime | None = None
    car_class: str | None = None
    budget_kes: int | None = None
    owner_phone_e164: str | None = None


class VettingResultIn(BaseModel):
    status: Literal["vetted_passed", "vetted_failed"]
    license_verified: bool | None = None
    pickup_datetime: datetime | None = None
    return_datetime: datetime | None = None
    car_class: str | None = None
    budget_kes: int | None = Field(default=None, ge=0)
    vetting_summary: dict[str, Any] | None = None


def _insert_event(cur, lead_id: UUID, event_type: str, payload: dict[str, Any] | None = None) -> None:
    cur.execute(
        "insert into lead_events (lead_id, type, payload) values (%s, %s, %s)",
        (lead_id, event_type, payload),
    )


def _ensure_client(cur, client_id: UUID) -> None:
    cur.execute("select 1 from clients where id = %s", (client_id,))
    if cur.fetchone() is None:
        raise HTTPException(status_code=400, detail="Unknown client_id")


@app.get("/health")
def health() -> dict[str, str]:
    with pool.connection() as conn:
        with conn.cursor() as cur:
            cur.execute("select 1 as ok")
            _ = cur.fetchone()
    return {"status": "ok"}


@app.post("/leads", response_model=LeadOut)
def create_lead(payload: LeadCreate) -> LeadOut:
    with pool.connection() as conn:
        with conn.cursor() as cur:
            _ensure_client(cur, payload.client_id)
            cur.execute(
                """
                insert into leads (
                  client_id, source, trigger, campaign_id, adset_id, ad_id,
                  full_name, phone_e164, email,
                  pickup_city, pickup_datetime, return_datetime,
                  car_class, budget_kes, owner_phone_e164
                )
                values (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
                returning *
                """,
                (
                    str(payload.client_id),
                    payload.source,
                    payload.trigger,
                    payload.campaign_id,
                    payload.adset_id,
                    payload.ad_id,
                    payload.full_name,
                    payload.phone_e164,
                    payload.email,
                    payload.pickup_city,
                    payload.pickup_datetime,
                    payload.return_datetime,
                    payload.car_class,
                    payload.budget_kes,
                    payload.owner_phone_e164,
                ),
            )
            row = cur.fetchone()
            assert row
            _insert_event(cur, row["id"], "LeadCreated", {"source": payload.source, "trigger": payload.trigger})
        conn.commit()
    return LeadOut(**row)


@app.get("/leads", response_model=list[LeadOut])
def list_leads(
    client_id: UUID | None = Query(default=None, description="Filter by tenant"),
    limit: int = 50,
    status: LeadStatus | None = None,
) -> list[LeadOut]:
    limit = max(1, min(limit, 200))
    with pool.connection() as conn:
        with conn.cursor() as cur:
            if client_id and status:
                cur.execute(
                    "select * from leads where client_id = %s and status = %s order by created_at desc limit %s",
                    (str(client_id), status, limit),
                )
            elif client_id:
                cur.execute(
                    "select * from leads where client_id = %s order by created_at desc limit %s",
                    (str(client_id), limit),
                )
            elif status:
                cur.execute(
                    "select * from leads where status = %s order by created_at desc limit %s",
                    (status, limit),
                )
            else:
                cur.execute("select * from leads order by created_at desc limit %s", (limit,))
            rows = cur.fetchall()
    return [LeadOut(**r) for r in rows]


@app.get("/leads/{lead_id}", response_model=LeadOut)
def get_lead(lead_id: UUID) -> LeadOut:
    with pool.connection() as conn:
        with conn.cursor() as cur:
            cur.execute("select * from leads where id = %s", (lead_id,))
            row = cur.fetchone()
            if not row:
                raise HTTPException(status_code=404, detail="Lead not found")
    return LeadOut(**row)


@app.post("/leads/{lead_id}/vetting-result", response_model=LeadOut)
def set_vetting_result(lead_id: UUID, payload: VettingResultIn) -> LeadOut:
    with pool.connection() as conn:
        with conn.cursor() as cur:
            cur.execute("select * from leads where id = %s", (lead_id,))
            lead = cur.fetchone()
            if not lead:
                raise HTTPException(status_code=404, detail="Lead not found")

            cur.execute(
                """
                update leads
                set status = %s,
                    license_verified = coalesce(%s, license_verified),
                    pickup_datetime = coalesce(%s, pickup_datetime),
                    return_datetime = coalesce(%s, return_datetime),
                    car_class = coalesce(%s, car_class),
                    budget_kes = coalesce(%s, budget_kes),
                    vetting_summary = coalesce(%s, vetting_summary),
                    vetted_at = now()
                where id = %s
                returning *
                """,
                (
                    payload.status,
                    payload.license_verified,
                    payload.pickup_datetime,
                    payload.return_datetime,
                    payload.car_class,
                    payload.budget_kes,
                    payload.vetting_summary,
                    lead_id,
                ),
            )
            updated = cur.fetchone()
            assert updated
            _insert_event(cur, lead_id, "VettingResultSet", {"status": payload.status})
        conn.commit()
    return LeadOut(**updated)
