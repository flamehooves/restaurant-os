"use client";

// First sign-in of a new owner (no invitation): asks what they run before anything is created.
import { useState } from "react";
import { Coffee, UtensilsCrossed, Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { PLANS, type Edition } from "@/lib/plans";
import { createOrganization } from "@/lib/setup";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";

const OPTIONS: { edition: Edition; title: string; line: string; icon: typeof Coffee; plan: keyof typeof PLANS; points: string[] }[] = [
  {
    edition: "tea_shop", title: "Tea shop", line: "A tea stall, coffee counter or tiffin shop", icon: Coffee, plan: "tea_free",
    points: ["One-tap counter billing with token numbers", "Tea master screen and TV token display", "Stock that goes down with every cup"],
  },
  {
    edition: "restaurant", title: "Restaurant", line: "Tables, waiters and a kitchen", icon: UtensilsCrossed, plan: "resto_free",
    points: ["POS, kitchen display and Take Orders for servers", "QR ordering at the table, with loyalty points", "Inventory, recipes and reviews"],
  },
];

export function SetupChooser({ userId, email, onDone }: { userId: string; email: string; onDone: () => void }) {
  const [edition, setEdition] = useState<Edition | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  async function start() {
    if (!edition) return;
    setBusy(true);
    try {
      await createOrganization(userId, email, edition, name);
      onDone();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not set up your business");
      setBusy(false);
    }
  }

  async function signOut() {
    await createClient().auth.signOut();
    window.location.assign("/login");
  }

  return (
    <main id="main" className="min-h-dvh bg-muted/30 flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-3xl">
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">What are you running?</h1>
        <p className="mt-2 text-muted-foreground max-w-[52ch]">We set Restos up for the way your place works. Both start free; you can switch or upgrade later in Settings.</p>

        <fieldset className="mt-8">
          <legend className="sr-only">Type of business</legend>
          <div className="grid sm:grid-cols-2 gap-3">
            {OPTIONS.map(o => {
              const plan = PLANS[o.plan];
              const on = edition === o.edition;
              return (
                <label key={o.edition} className={cn(
                  "relative cursor-pointer rounded-2xl border bg-card p-5 flex flex-col gap-4 transition-colors has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-ring",
                  on ? "border-foreground ring-1 ring-foreground" : "hover:border-foreground/40"
                )}>
                  <input type="radio" name="edition" value={o.edition} checked={on} onChange={() => setEdition(o.edition)} className="sr-only" />
                  <div className="flex items-start gap-3">
                    <span className={cn("size-10 rounded-xl flex items-center justify-center shrink-0", on ? "bg-foreground text-background" : "bg-muted")}>
                      <o.icon className="size-5" aria-hidden />
                    </span>
                    <div className="flex-1">
                      <p className="text-lg font-semibold">{o.title}</p>
                      <p className="text-sm text-muted-foreground">{o.line}</p>
                    </div>
                    {on && <Check className="size-5" aria-hidden />}
                  </div>
                  <ul className="space-y-1.5 text-sm">
                    {o.points.map(p => <li key={p} className="flex gap-2"><Check className="size-4 shrink-0 mt-0.5 text-emerald-600" aria-hidden />{p}</li>)}
                  </ul>
                  {plan.limits && (
                    <p className="text-xs text-muted-foreground border-t pt-3">
                      <strong className="text-foreground">{plan.name}:</strong> up to {plan.limits.monthlyItems} items sold a month, {plan.limits.menuItems} menu items, {plan.limits.staff} logins{plan.limits.tables ? `, ${plan.limits.tables} tables` : ""}. No card needed.
                    </p>
                  )}
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="mt-6 max-w-sm">
          <label htmlFor="biz-name" className="text-sm font-medium">Business name <span className="font-normal text-muted-foreground">(optional)</span></label>
          <input id="biz-name" value={name} onChange={e => setName(e.target.value)} maxLength={80}
            placeholder={edition === "restaurant" ? "e.g. Spice Route" : "e.g. Chai Point, Anna Nagar"}
            className="mt-1.5 w-full h-11 rounded-xl border bg-background px-3.5 text-[15px] outline-none focus-visible:ring-2 focus-visible:ring-ring" />
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Button size="lg" className="h-11 px-6" onClick={start} disabled={!edition || busy}>
            {busy ? <><Loader2 className="size-4 mr-2 animate-spin" aria-hidden />Setting up…</> : edition ? `Start free as a ${edition === "tea_shop" ? "tea shop" : "restaurant"}` : "Pick one to continue"}
          </Button>
          <button type="button" onClick={signOut} className="text-sm text-muted-foreground hover:text-foreground underline-offset-4 hover:underline">Sign out</button>
        </div>
        <p className="mt-4 text-xs text-muted-foreground max-w-[60ch]">Joining someone else&apos;s restaurant as staff? Ask the owner to invite this email ({email}) from Settings, Team, then sign in again.</p>
      </div>
    </main>
  );
}
