"use client";

// Records that the signed-in user accepted the current Terms and Privacy Policy
// (legal_acceptances, migration 020). Used at sign-up and by the re-acceptance prompt.
import type { SupabaseClient } from "@supabase/supabase-js";
import { PRIVACY_VERSION, TERMS_VERSION } from "@/lib/legal";

export type AcceptanceState = "accepted" | "needed" | "unavailable";

export async function recordAcceptance(sb: SupabaseClient, organizationId?: string | null): Promise<boolean> {
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return false;
  const ua = typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 300) : null;
  const rows = [
    { user_id: user.id, organization_id: organizationId ?? null, document: "terms", version: TERMS_VERSION, user_agent: ua },
    { user_id: user.id, organization_id: organizationId ?? null, document: "privacy", version: PRIVACY_VERSION, user_agent: ua },
  ];
  const { error } = await sb.from("legal_acceptances").upsert(rows, { onConflict: "user_id,document,version", ignoreDuplicates: true });
  return !error;
}

/** Has this user accepted the current versions? "unavailable" before migration 020 */
export async function acceptanceState(sb: SupabaseClient): Promise<AcceptanceState> {
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return "unavailable";
  const { data, error } = await sb.from("legal_acceptances").select("document, version").eq("user_id", user.id)
    .in("version", [TERMS_VERSION, PRIVACY_VERSION]);
  if (error) return "unavailable";
  const has = (doc: string, v: string) => (data ?? []).some(r => r.document === doc && r.version === v);
  return has("terms", TERMS_VERSION) && has("privacy", PRIVACY_VERSION) ? "accepted" : "needed";
}
