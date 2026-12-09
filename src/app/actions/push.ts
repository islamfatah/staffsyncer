"use server";
import { getSession } from "@/lib/session";

export async function savePushSubscription(sub: { endpoint: string; keys: { p256dh: string; auth: string } }, userAgent: string) {
  const { supabase, user } = await getSession();
  if (!user) return { error: "Niet ingelogd" };
  if (!sub?.endpoint?.startsWith("https://") || !sub.keys?.p256dh || !sub.keys?.auth) return { error: "Ongeldig" };
  const { error } = await supabase
    .from("push_subscriptions")
    .upsert({ profile_id: user.id, endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth, user_agent: userAgent.slice(0, 200) }, { onConflict: "endpoint" });
  return { error: error?.message };
}

export async function removePushSubscription(endpoint: string) {
  const { supabase, user } = await getSession();
  if (!user) return { error: "Niet ingelogd" };
  const { error } = await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint).eq("profile_id", user.id);
  return { error: error?.message };
}
