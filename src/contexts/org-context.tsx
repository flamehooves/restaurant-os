"use client";

import { planIdFor, type PlanId } from "@/lib/plans";
import { createContext, useContext, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { joinInvitation } from "@/lib/setup";
import { readAlerts, type TokenAlerts } from "@/lib/token-alerts";
import { SetupChooser } from "@/components/onboarding/setup-chooser";

interface OrgData {
  orgId: string;
  outletId: string;
  staffId: string;
  staffName: string;
  staffEmail: string;
  role: string;
  userEmail: string;
  // Branding
  orgName: string;
  orgLogo: string | null;
  /** 'restaurant' (full) or 'tea_shop' (simple counter) — migration 016 */
  businessType: "restaurant" | "tea_shop";
  /** Paid plan (src/lib/plans.ts): tea_free, tea_shop or restaurant */
  planId: PlanId;
  /** What a station's "Done" does: 'ready' (to the pass) or 'served' (handed out) */
  stationDoneAction: "ready" | "served";
  /** Default prep station for 'station' staff (e.g. "Tea") */
  staffStation: string | null;
  /** How customers get their token and the ready alert (migration 023) */
  tokenAlerts: TokenAlerts;
}

const OrgContext = createContext<OrgData | null>(null);

export function useOrg() {
  const ctx = useContext(OrgContext);
  if (!ctx) throw new Error("useOrg must be used inside OrgProvider");
  return ctx;
}

export function OrgProvider({ children }: { children: React.ReactNode }) {
  const [org, setOrg] = useState<OrgData | null>(null);
  const [loading, setLoading] = useState(true);
  // New owner with no invitation: ask what they run before creating anything
  const [needsSetup, setNeedsSetup] = useState<{ userId: string; email: string } | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const supabase = createClient();

    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setLoading(false); return; }

      let { data: staff } = await supabase
        .from("staff")
        .select("*")
        .eq("id", user.id)
        .single();

      if (!staff) {
        const joined = await joinInvitation(user.id, user.email ?? "");
        if (!joined) {
          setNeedsSetup({ userId: user.id, email: user.email ?? "" });
          setLoading(false);
          return;
        }
        const { data: fresh } = await supabase
          .from("staff")
          .select("*")
          .eq("id", user.id)
          .single();
        staff = fresh;
      }

      if (staff) {
        // Fetch org name + logo alongside staff
        const { data: orgRow } = await supabase
          .from("organizations")
          .select("*")
          .eq("id", staff.organization_id)
          .single();

        setOrg({
          orgId:      staff.organization_id,
          outletId:   staff.outlet_id,
          staffId:    staff.id,
          staffName:  staff.name,
          staffEmail: staff.email ?? user.email ?? "",
          role:       staff.role ?? "owner",
          userEmail:  user.email ?? "",
          orgName:    (orgRow?.name as string) ?? "My Restaurant",
          orgLogo:    (orgRow?.logo_url as string) ?? null,
          businessType: orgRow?.business_type === "tea_shop" ? "tea_shop" : "restaurant",
          planId: planIdFor(orgRow?.business_type === "tea_shop" ? "tea_shop" : "restaurant", orgRow?.plan as string | null),
          stationDoneAction: orgRow?.station_done_action === "served" || orgRow?.business_type === "tea_shop" ? "served" : "ready",
          staffStation: (staff.station as string | null) ?? null,
          tokenAlerts: readAlerts(orgRow?.token_alerts),
        });
      }
      setLoading(false);
    }

    load();
  }, [reloadKey]);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="size-8 rounded-full border-2 border-foreground/20 border-t-foreground animate-spin" />
          <p className="text-xs text-muted-foreground">Setting up your workspace…</p>
        </div>
      </div>
    );
  }

  if (needsSetup && !org) {
    return <SetupChooser userId={needsSetup.userId} email={needsSetup.email}
      onDone={() => { setNeedsSetup(null); setLoading(true); setReloadKey(k => k + 1); }} />;
  }

  if (!org) return null;

  return <OrgContext.Provider value={org}>{children}</OrgContext.Provider>;
}
