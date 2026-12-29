"use client";

import { useState } from "react";
import { Check, ChefHat, ClipboardList, BellRing, UtensilsCrossed, Gift, Loader2, Receipt } from "lucide-react";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import type { GuestRound } from "@/lib/guest-orders";

const STEPS = [
  { key: "new", label: "Received", icon: ClipboardList },
  { key: "preparing", label: "Preparing", icon: ChefHat },
  { key: "ready", label: "Ready", icon: BellRing },
  { key: "served", label: "Served", icon: UtensilsCrossed },
] as const;

const HEADLINE: Record<string, string> = {
  new: "The kitchen has your order",
  preparing: "Your food is being cooked",
  ready: "Ready, coming to your table",
  served: "Served. Enjoy your meal",
  cancelled: "This order was cancelled",
};

function timeAgo(iso: string, now: number) {
  const m = Math.round((now - new Date(iso).getTime()) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export function OrdersView({ rounds, live, now, onBrowse, onChanged }: {
  rounds: GuestRound[]; live: boolean | null; now: number; onBrowse: () => void; onChanged: () => void;
}) {
  if (rounds.length === 0) {
    return (
      <div className="px-6 py-20 text-center">
        <span className="mx-auto size-14 rounded-2xl bg-white flex items-center justify-center ring-1 ring-black/5"><Receipt className="size-6 text-neutral-400" aria-hidden /></span>
        <h2 className="mt-4 text-[18px] font-bold">No orders yet</h2>
        <p className="mt-1 text-[14px] text-neutral-500">Orders you place from this phone show here, with live updates from the kitchen.</p>
        <button type="button" onClick={onBrowse} className="mt-6 h-11 px-6 rounded-xl bg-neutral-900 text-white text-[15px] font-semibold">Browse the menu</button>
      </div>
    );
  }

  const current = rounds.filter(r => !r.server || r.server.tab_status === "open");
  const past = rounds.filter(r => r.server && r.server.tab_status !== "open");
  // One points box per bill, on its newest round (rounds are newest first)
  const seen = new Set<string>();
  const pointsOn = new Set(rounds.filter(r => r.server && !seen.has(r.server.tab_key) && seen.add(r.server.tab_key)).map(r => r.token));

  return (
    <div className="p-3 space-y-3">
      <h1 className="px-1 pt-2 text-[22px] font-bold">Your orders</h1>
      {live === false && (
        <p className="rounded-2xl bg-amber-50 text-amber-900 text-[13px] p-3">Live kitchen updates are not switched on at this restaurant yet. Your server can tell you how your food is doing.</p>
      )}
      {current.map(r => <RoundCard key={r.token ?? r.placedAt} r={r} now={now} showPoints={pointsOn.has(r.token)} onChanged={onChanged} />)}
      {past.length > 0 && <h2 className="px-1 pt-3 text-[15px] font-bold text-neutral-600">Earlier</h2>}
      {past.map(r => <RoundCard key={r.token ?? r.placedAt} r={r} now={now} showPoints={pointsOn.has(r.token)} onChanged={onChanged} />)}
    </div>
  );
}

function RoundCard({ r, now, showPoints, onChanged }: { r: GuestRound; now: number; showPoints: boolean; onChanged: () => void }) {
  const s = r.server;
  const status = s?.kitchen_status ?? (s ? "new" : null);
  const stepIdx = status ? STEPS.findIndex(x => x.key === status) : -1;
  const paid = s?.tab_status === "paid";
  const cancelled = s?.tab_status === "cancelled" || status === "cancelled";
  const items = s ? s.items.filter(i => !i.void) : r.items.map(i => ({ ...i, ready: false, void: false, notes: i.notes ?? null }));
  const readyCount = items.filter(i => i.ready).length;

  return (
    <article className="rounded-2xl bg-white p-4 ring-1 ring-black/5">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] text-neutral-500">{r.place} · Table {r.table} · {timeAgo(r.placedAt, now)}</p>
          <h3 className="mt-0.5 text-[17px] font-bold leading-snug">
            {paid ? "Paid. Thank you" : cancelled ? HEADLINE.cancelled : status ? HEADLINE[status] : "Order sent"}
          </h3>
        </div>
        {s && <span className="shrink-0 text-[12px] font-semibold text-neutral-500 tabular-nums">{s.order_number}</span>}
      </header>

      {!paid && !cancelled && stepIdx >= 0 && (
        <ol className="mt-4 grid grid-cols-4 gap-1" aria-label="Order progress">
          {STEPS.map((st, i) => {
            const done = i < stepIdx || (i === stepIdx && st.key === "served");
            const now = i === stepIdx && st.key !== "served";
            return (
              <li key={st.key} className="flex flex-col items-center gap-1.5 text-center" aria-current={now ? "step" : undefined}>
                <div className="relative w-full flex justify-center">
                  {i > 0 && <span aria-hidden className={cn("absolute right-1/2 top-1/2 -translate-y-1/2 h-0.5 w-full", i <= stepIdx ? "bg-emerald-600" : "bg-neutral-200")} />}
                  <span className={cn("relative size-9 rounded-full flex items-center justify-center",
                    done ? "bg-emerald-600 text-white" : now ? "bg-emerald-50 text-emerald-700 ring-2 ring-emerald-600" : "bg-neutral-100 text-neutral-500")}>
                    {done ? <Check className="size-4" aria-hidden /> : <st.icon className={cn("size-4", now && "motion-safe:animate-pulse")} aria-hidden />}
                  </span>
                </div>
                <span className={cn("text-[12px]", i <= stepIdx ? "font-semibold text-neutral-900" : "text-neutral-400")}>{st.label}</span>
              </li>
            );
          })}
        </ol>
      )}

      <ul className="mt-4 space-y-1.5 text-[14px]">
        {items.map((i, k) => (
          <li key={k} className="flex items-start gap-2">
            <span className="tabular-nums text-neutral-500 w-6 shrink-0">{i.quantity}×</span>
            <span className="flex-1">{i.name}{i.notes && <span className="block text-[12px] text-amber-700">{i.notes}</span>}</span>
            {s && !paid && i.ready && status !== "served" && <span className="text-[12px] font-semibold text-emerald-700">Ready</span>}
          </li>
        ))}
      </ul>
      {s && !paid && status === "preparing" && items.length > 1 && (
        <p className="mt-2 text-[12px] text-neutral-500">{readyCount} of {items.length} dishes ready</p>
      )}

      <footer className="mt-4 pt-3 border-t border-dashed border-neutral-200 flex items-center justify-between text-[14px]">
        <span className="text-neutral-500">This round</span>
        <span className="font-semibold tabular-nums">₹{Math.round(s?.round_total ?? r.total)}</span>
      </footer>
      {s && !paid && !cancelled && (
        <p className="mt-1 text-[12px] text-neutral-500">Table bill so far ₹{Math.round(s.tab_total)}. Pay your server when you are done.</p>
      )}

      {s && !cancelled && showPoints && <PointsLine r={r} onChanged={onChanged} />}
    </article>
  );
}

function PointsLine({ r, onChanged }: { r: GuestRound; onChanged: () => void }) {
  const s = r.server!;
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const paid = s.tab_status === "paid";

  if (s.phone_last4) {
    return (
      <p className="mt-3 flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-[13px] text-amber-900">
        <Gift className="size-4 shrink-0" aria-hidden />
        {paid ? <span><strong>{s.points} points</strong> added to the phone ending {s.phone_last4}</span>
          : <span><strong>{s.points} points</strong> for the phone ending {s.phone_last4} once the bill is paid</span>}
      </p>
    );
  }
  if (paid || !r.token) return null;

  async function save() {
    setBusy(true); setErr(null);
    const { data, error } = await createClient().rpc("qr_set_phone", { p_token: r.token, p_phone: phone, p_name: null });
    setBusy(false);
    if (error) { setErr(error.message); return; }
    if (!data) { setErr("Someone at your table already added a phone for this bill."); return; }
    onChanged();
  }

  const ok = phone.replace(/\D/g, "").length >= 10;
  return (
    <div className="mt-3 rounded-xl bg-amber-50 p-3">
      <label htmlFor={`ph-${r.token}`} className="flex items-center gap-2 text-[13px] font-semibold text-amber-900">
        <Gift className="size-4" aria-hidden />Earn {Math.floor(s.tab_total)} points on this bill
      </label>
      <div className="mt-2 flex gap-2">
        <input id={`ph-${r.token}`} type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={e => setPhone(e.target.value)}
          placeholder="10-digit mobile" className="flex-1 min-w-0 h-10 rounded-lg border border-amber-200 bg-white px-3 text-[15px] outline-none focus-visible:ring-2 focus-visible:ring-emerald-600" />
        <button type="button" onClick={save} disabled={!ok || busy} className="h-10 px-4 rounded-lg bg-neutral-900 text-white text-[14px] font-semibold disabled:opacity-50">
          {busy ? <Loader2 className="size-4 animate-spin" aria-label="Saving" /> : "Add"}
        </button>
      </div>
      {err && <p role="alert" className="mt-1.5 text-[12px] text-red-600">{err}</p>}
    </div>
  );
}
