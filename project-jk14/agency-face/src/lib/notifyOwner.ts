import { pool } from "@/lib/db";

export async function notifyOwnerStub(params: {
  leadId: string;
  ownerPhoneE164: string;
  message: string;
}) {
  // Stub: persist an event and log. Replace with WhatsApp/SMS/Call later.
  const payload = {
    owner_phone_e164: params.ownerPhoneE164,
    message: params.message
  };

  // eslint-disable-next-line no-console
  console.log("[JK14 notifyOwnerStub]", payload);
}

