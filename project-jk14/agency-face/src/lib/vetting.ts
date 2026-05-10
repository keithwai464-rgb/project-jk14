export type VettingStage =
  | "start"
  | "ask_name"
  | "ask_pickup_datetime"
  | "ask_return_datetime"
  | "ask_car_class"
  | "ask_budget"
  | "ask_license"
  | "done_pass"
  | "done_fail";

export type VettingState = {
  stage: VettingStage;
  lastMessageAt?: string;
  notes?: string[];
};

export type VettingPatch = {
  full_name?: string | null;
  pickup_datetime?: string | null;
  return_datetime?: string | null;
  car_class?: string | null;
  budget_kes?: number | null;
  license_verified?: boolean | null;
  status?: "vetting_started" | "vetted_passed" | "vetted_failed" | "owner_notified";
  vetting_summary?: unknown;
  state: VettingState;
  reply: string;
};

const CAR_CLASS_HINT =
  "economy / sedan / suv / van / luxury (just reply with one).";

function normalizeText(s: string) {
  return s.trim().replace(/\s+/g, " ");
}

function parseBudgetKes(text: string): number | null {
  const t = text.replace(/[^\d]/g, "");
  if (!t) return null;
  const n = Number(t);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n);
}

function looksLikeISODateTime(text: string) {
  // Super lightweight. We accept "2026-05-09 18:00" or ISO-ish.
  return /\d{4}-\d{2}-\d{2}/.test(text);
}

function licenseCheckStub(text: string): { ok: boolean; reason?: string } {
  const t = normalizeText(text);
  // Stub: accept anything that looks like a license number (6+ chars) or "photo:" url.
  if (/^photo:\s*https?:\/\//i.test(t)) return { ok: true };
  const compact = t.replace(/\s+/g, "");
  if (compact.length >= 6) return { ok: true };
  return { ok: false, reason: "Couldn’t verify license. Reply with license number or `photo: <url>`." };
}

export function nextVetting(
  current: VettingState | null | undefined,
  inboundTextRaw: string
): VettingPatch {
  const inboundText = normalizeText(inboundTextRaw);
  const state: VettingState = current?.stage ? { ...current } : { stage: "start" };
  state.lastMessageAt = new Date().toISOString();

  const lower = inboundText.toLowerCase();
  if (["stop", "cancel", "no"].includes(lower)) {
    state.stage = "done_fail";
    return {
      status: "vetted_failed",
      state,
      vetting_summary: { reason: "User cancelled" },
      reply: "No worries — I’ll stop here. If you need a car later, message me anytime."
    };
  }

  switch (state.stage) {
    case "start": {
      state.stage = "ask_name";
      return {
        status: "vetting_started",
        state,
        reply:
          "Hi — quick 60‑second check so I can match you with the right car. What’s your full name?"
      };
    }
    case "ask_name": {
      state.stage = "ask_pickup_datetime";
      return {
        full_name: inboundText || null,
        state,
        reply:
          "Got it. When do you need pickup? Reply like `2026-05-09 18:00` (Nairobi time)."
      };
    }
    case "ask_pickup_datetime": {
      if (!looksLikeISODateTime(inboundText)) {
        return {
          state,
          reply:
            "Please reply with a date like `2026-05-09 18:00` (Nairobi time)."
        };
      }
      state.stage = "ask_return_datetime";
      return {
        pickup_datetime: inboundText,
        state,
        reply:
          "Thanks. When will you return the car? Reply like `2026-05-10 18:00`."
      };
    }
    case "ask_return_datetime": {
      if (!looksLikeISODateTime(inboundText)) {
        return {
          state,
          reply: "Please reply with a return date like `2026-05-10 18:00`."
        };
      }
      state.stage = "ask_car_class";
      return {
        return_datetime: inboundText,
        state,
        reply: `What car class do you want? ${CAR_CLASS_HINT}`
      };
    }
    case "ask_car_class": {
      state.stage = "ask_budget";
      return {
        car_class: inboundText || null,
        state,
        reply: "Budget range in KES? (numbers only is fine, e.g. `6000`)."
      };
    }
    case "ask_budget": {
      const budget = parseBudgetKes(inboundText);
      if (!budget) {
        return { state, reply: "Reply with a number in KES, e.g. `6000`." };
      }
      state.stage = "ask_license";
      return {
        budget_kes: budget,
        state,
        reply:
          "Last step: reply with your driver’s license number (or `photo: <url>`)."
      };
    }
    case "ask_license": {
      const check = licenseCheckStub(inboundText);
      if (!check.ok) {
        return { state, reply: check.reason ?? "Couldn’t verify license." };
      }
      state.stage = "done_pass";
      return {
        license_verified: true,
        status: "vetted_passed",
        state,
        vetting_summary: { ok: true, license: "stubbed" },
        reply:
          "Perfect — you’re vetted. I’m notifying the rental owner now. Expect a 2‑minute call shortly."
      };
    }
    case "done_pass":
    case "done_fail": {
      return {
        state,
        reply: "Noted. If anything changes, tell me what you need and I’ll update it."
      };
    }
    default: {
      state.stage = "start";
      return { state, reply: "Let’s start. What’s your full name?" };
    }
  }
}

