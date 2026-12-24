"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Coffee, UtensilsCrossed, Check, Minus } from "lucide-react";
import { planFor } from "@/lib/plans";
import { cn } from "@/lib/utils";
import { useOrg } from "@/contexts/org-context";
import { createClient } from "@/lib/supabase/client";

const TYPES = [
  { value: "tea_shop" as const, icon: Coffee },
  { value: "restaurant" as const, icon: UtensilsCrossed },
];

/** Settings → Organization: switch the whole app between full restaurant and simple tea-shop mode (migration 016) */
export function BusinessTypeCard() {
  const { orgId, businessType, role } = useOrg();
  const [saving, setSaving] = useState<string | null>(null);
  const canEdit = role === "owner";

  async function choose(value: "restaurant" | "tea_shop") {
    if (value === businessType || !canEdit) return;
    setSaving(value);
    const { error } = await createClient().from("organizations")
      .update({ business_type: value, plan: value, station_done_action: value === "tea_shop" ? "served" : "ready" })
      .eq("id", orgId);
    if (error) {
      setSaving(null);
      toast.error(error.message.includes("business_type") ? "Run migration 016 in Supabase first" : error.message);
      return;
    }
    toast.success(`Switched to the ${planFor(value).name} edition`);
    // The whole nav and POS change — reload so every screen picks it up
    setTimeout(() => window.location.reload(), 400);
  }

  return (
    <section className="rounded-xl border p-5 mb-6">
      <h2 className="text-sm font-semibold">Edition</h2>
      <p className="text-xs text-muted-foreground mt-0.5 mb-4">Changes the price, the POS, the menu bar and which screens staff see.</p>
      <div className="grid sm:grid-cols-2 gap-3">
        {TYPES.map(t => {
          const active = businessType === t.value;
          const plan = planFor(t.value);
          return (
            <button
              key={t.value}
              type="button"
              disabled={!canEdit || !!saving}
              onClick={() => choose(t.value)}
              aria-pressed={active}
              className={cn(
                "press-squash text-left rounded-xl border p-4 flex flex-col gap-3 transition-colors disabled:cursor-not-allowed",
                active ? "border-foreground ring-1 ring-foreground" : "hover:border-foreground/40"
              )}
            >
              <div className="flex items-start gap-2">
                <t.icon className="size-4 mt-0.5 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold">{plan.name} edition</p>
                  <p className="text-xs text-muted-foreground">{plan.tagline}</p>
                </div>
                {active
                  ? <span className="inline-flex items-center gap-1 whitespace-nowrap text-[12px] font-semibold bg-foreground text-background rounded-full px-2 py-0.5"><Check className="size-3" />Current</span>
                  : saving === t.value && <span className="text-xs text-muted-foreground">Saving…</span>}
              </div>
              <p className="text-2xl font-bold tabular-nums">
                {plan.pricePerMonth != null ? <>₹{plan.pricePerMonth}<span className="text-sm font-medium text-muted-foreground"> / month</span></> : <span className="text-base">Full edition</span>}
              </p>
              <ul className="space-y-1">
                {plan.includes.map(f => (
                  <li key={f} className="flex gap-1.5 text-xs"><Check className="size-3.5 shrink-0 text-emerald-600 mt-px" />{f}</li>
                ))}
                {plan.excludes?.map(f => (
                  <li key={f} className="flex gap-1.5 text-xs text-muted-foreground"><Minus className="size-3.5 shrink-0 mt-px" />{f}</li>
                ))}
              </ul>
              {plan.limits && (
                <p className="text-[12px] text-muted-foreground border-t pt-2">
                  {plan.limits.outlets} outlet · {plan.limits.staff} staff logins · {plan.limits.menuItems} menu items · {plan.limits.ingredients} stock items
                </p>
              )}
            </button>
          );
        })}
      </div>
      {!canEdit && <p className="text-xs text-muted-foreground mt-3">Only the owner can change this.</p>}
    </section>
  );
}
