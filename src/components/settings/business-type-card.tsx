"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Coffee, UtensilsCrossed, Check, Minus } from "lucide-react";
import { PLANS, getPlan, monthlyPrice, type PlanId } from "@/lib/plans";
import { cn } from "@/lib/utils";
import { useOrg } from "@/contexts/org-context";
import { createClient } from "@/lib/supabase/client";
import { BILLING } from "@/lib/legal";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const CHOICES: { id: PlanId; icon: typeof Coffee }[] = [
  { id: "tea_free", icon: Coffee },
  { id: "tea_shop", icon: Coffee },
  { id: "resto_free", icon: UtensilsCrossed },
  { id: "restaurant", icon: UtensilsCrossed },
];

/** Active staff logins plus pending invites: what the per-user price counts */
async function countUsers(orgId: string): Promise<number> {
  const sb = createClient();
  const [s, i] = await Promise.all([
    sb.from("staff").select("id, is_active").eq("organization_id", orgId),
    sb.from("invitations").select("id", { count: "exact", head: true }).eq("organization_id", orgId).is("accepted_at", null).gt("expires_at", new Date().toISOString()),
  ]);
  const active = (s.data ?? []).filter(r => (r as { is_active?: boolean }).is_active !== false).length;
  return Math.max(1, active + (i.count ?? 0));
}

/**
 * Settings → Organization: pick the plan. The Tea Shop plans switch the app to the simple
 * counter (migration 016); Restaurant turns on tables, kitchen and the rest.
 */
export function BusinessTypeCard() {
  const { orgId, planId, role } = useOrg();
  const [saving, setSaving] = useState<PlanId | null>(null);
  // Switching changes the price, so it always asks first
  const [pending, setPending] = useState<PlanId | null>(null);
  const [users, setUsers] = useState<number | null>(null);
  const canEdit = role === "owner";

  useEffect(() => {
    if (!orgId) return;
    let live = true;
    countUsers(orgId).then(n => { if (live) setUsers(n); });
    return () => { live = false; };
  }, [orgId]);

  async function choose(id: PlanId) {
    if (id === planId || !canEdit) return;
    const plan = getPlan(id);
    setSaving(id);
    const { error } = await createClient().from("organizations")
      .update({ business_type: plan.edition, plan: id, station_done_action: plan.edition === "tea_shop" ? "served" : "ready" })
      .eq("id", orgId);
    if (error) {
      setSaving(null);
      toast.error(error.message.includes("business_type") ? "Run migration 016 in Supabase first" : error.message);
      return;
    }
    toast.success(`Switched to ${plan.name}`);
    // The whole nav and POS change: reload so every screen picks it up
    setTimeout(() => window.location.reload(), 400);
  }

  const restoTotal = users != null ? monthlyPrice(PLANS.restaurant, users) : null;
  const pendingPlan = pending ? getPlan(pending) : null;
  const editionChanges = pendingPlan ? pendingPlan.edition !== getPlan(planId).edition : false;

  return (
    <section className="rounded-xl border p-5 mb-6">
      <h2 className="text-sm font-semibold">Plan</h2>
      <p className="text-xs text-muted-foreground mt-0.5 mb-4">Changes the price, the POS, the menu bar and which screens staff see. Prices are before GST.</p>
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {CHOICES.map(c => {
          const plan = PLANS[c.id];
          const active = planId === c.id;
          return (
            <button
              key={c.id}
              type="button"
              disabled={!canEdit || !!saving}
              onClick={() => { if (!active && canEdit) setPending(c.id); }}
              aria-pressed={active}
              className={cn(
                "press-squash text-left rounded-xl border p-4 flex flex-col gap-3 transition-colors disabled:cursor-not-allowed",
                active ? "border-foreground ring-1 ring-foreground" : "hover:border-foreground/40"
              )}
            >
              <div className="flex items-start gap-2">
                <c.icon className="size-4 mt-0.5 shrink-0" aria-hidden />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold">{plan.name}</p>
                  <p className="text-xs text-muted-foreground">{plan.tagline}</p>
                </div>
                {active
                  ? <span className="inline-flex items-center gap-1 whitespace-nowrap text-[12px] font-semibold bg-foreground text-background rounded-full px-2 py-0.5"><Check className="size-3" aria-hidden />Current</span>
                  : saving === c.id && <span className="text-xs text-muted-foreground">Saving…</span>}
              </div>
              <div>
                <p className="text-2xl font-bold tabular-nums">
                  {plan.pricePerUser != null
                    ? <>₹{plan.pricePerUser}<span className="text-sm font-medium text-muted-foreground"> / user / month</span></>
                    : plan.pricePerMonth
                      ? <>₹{plan.pricePerMonth}<span className="text-sm font-medium text-muted-foreground"> / month</span></>
                      : "Free"}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {plan.pricePerUser != null
                    ? restoTotal != null ? `You have ${users} user${users === 1 ? "" : "s"}: ₹${restoTotal} a month + GST. Renews monthly.` : "Each staff login, owner included. Renews monthly."
                    : plan.pricePerMonth ? "+ GST. Renews monthly, cancel any time." : "No card needed. Nothing renews."}
                </p>
              </div>
              <ul className="space-y-1">
                {plan.includes.map(f => (
                  <li key={f} className="flex gap-1.5 text-xs"><Check className="size-3.5 shrink-0 text-emerald-600 mt-px" aria-hidden />{f}</li>
                ))}
                {plan.excludes?.map(f => (
                  <li key={f} className="flex gap-1.5 text-xs text-muted-foreground"><Minus className="size-3.5 shrink-0 mt-px" aria-hidden />{f}</li>
                ))}
              </ul>
              {plan.limits && (
                <p className="text-[12px] text-muted-foreground border-t pt-2">
                  {plan.limits.monthlyItems != null && <><strong className="text-foreground">{plan.limits.monthlyItems} items sold a month</strong> · </>}
                  {plan.limits.outlets} outlet · {plan.limits.staff} staff logins · {plan.limits.menuItems} menu items · {plan.limits.ingredients} stock items{plan.limits.tables > 0 ? ` · ${plan.limits.tables} tables` : ""}
                </p>
              )}
            </button>
          );
        })}
      </div>
      {!canEdit && <p className="text-xs text-muted-foreground mt-3">Only the owner can change this.</p>}
      <AlertDialog open={!!pending} onOpenChange={o => { if (!o) setPending(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Switch to {pendingPlan?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingPlan?.pricePerUser != null
                ? `₹${pendingPlan.pricePerUser} per user a month + GST${restoTotal != null ? ` (₹${restoTotal} for your ${users} user${users === 1 ? "" : "s"} today)` : ""}, from your next renewal. Adding a staff login adds ₹${pendingPlan.pricePerUser}. ${BILLING.renewal}`
                : pendingPlan?.pricePerMonth
                  ? `₹${pendingPlan.pricePerMonth} a month + GST from your next renewal. ${BILLING.renewal}`
                  : `Free, with up to ${pendingPlan?.limits?.monthlyItems} items sold a month. Any paid plan stops renewing. If you already have more staff, menu items, stock items or tables than Free allows, nothing is deleted, but you cannot add more.`}
              {editionChanges ? " The menu bar, POS and staff screens change straight away." : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep current plan</AlertDialogCancel>
            <AlertDialogAction onClick={() => { const v = pending; setPending(null); if (v) void choose(v); }}>Switch</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
