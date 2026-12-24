"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Coffee, UtensilsCrossed, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { useOrg } from "@/contexts/org-context";
import { createClient } from "@/lib/supabase/client";

const TYPES = [
  {
    value: "restaurant" as const, icon: UtensilsCrossed, title: "Restaurant",
    desc: "Tables, open tabs, kitchen display, servers, reservations, reviews.",
  },
  {
    value: "tea_shop" as const, icon: Coffee, title: "Tea shop / counter",
    desc: "One-tap counter billing, tea master & dosa station screens, no tables. Done at a station = handed out.",
  },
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
      .update({ business_type: value, station_done_action: value === "tea_shop" ? "served" : "ready" })
      .eq("id", orgId);
    if (error) {
      setSaving(null);
      toast.error(error.message.includes("business_type") ? "Run migration 016 in Supabase first" : error.message);
      return;
    }
    toast.success(value === "tea_shop" ? "Switched to tea shop mode" : "Switched to restaurant mode");
    // The whole nav and POS change — reload so every screen picks it up
    setTimeout(() => window.location.reload(), 400);
  }

  return (
    <section className="rounded-xl border p-5 mb-6">
      <h2 className="text-sm font-semibold">Business type</h2>
      <p className="text-xs text-muted-foreground mt-0.5 mb-4">Changes the POS, the menu bar and which screens staff see.</p>
      <div className="grid sm:grid-cols-2 gap-3">
        {TYPES.map(t => {
          const active = businessType === t.value;
          return (
            <button
              key={t.value}
              type="button"
              disabled={!canEdit || !!saving}
              onClick={() => choose(t.value)}
              aria-pressed={active}
              className={cn(
                "press-squash text-left rounded-xl border p-4 transition-colors disabled:cursor-not-allowed",
                active ? "border-foreground ring-1 ring-foreground" : "hover:border-foreground/40"
              )}
            >
              <div className="flex items-center gap-2">
                <t.icon className="size-4" />
                <span className="text-sm font-semibold flex-1">{t.title}</span>
                {active && <Check className="size-4" />}
                {saving === t.value && <span className="text-xs text-muted-foreground">Saving…</span>}
              </div>
              <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">{t.desc}</p>
            </button>
          );
        })}
      </div>
      {!canEdit && <p className="text-xs text-muted-foreground mt-3">Only the owner can change this.</p>}
    </section>
  );
}
