import "server-only";
import { createAdminClient } from "./supabase/admin";
import { sendPush, type PushPayload } from "./push-core";

/** Fire-and-forget friendly: never throws. */
export async function notify(profileIds: (string | null | undefined)[], payload: PushPayload) {
  try {
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return 0;
    return await sendPush(createAdminClient(), profileIds.filter((x): x is string => !!x), payload);
  } catch {
    return 0;
  }
}
