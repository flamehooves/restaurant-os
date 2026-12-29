"use client";

import { Gift, Clock, Crown } from "lucide-react";
import type { GuestRound } from "@/lib/guest-orders";
import type { TableHeader } from "./types";

const TIERS = [
  { name: "bronze", min: 0 }, { name: "silver", min: 1000 }, { name: "gold", min: 5000 }, { name: "platinum", min: 15000 },
];

export function RewardsView({ info, rounds, onOrders }: { info: TableHeader; rounds: GuestRound[]; onOrders: () => void }) {
  // One entry per bill (several rounds share a bill); rounds are already this restaurant's
  const here = rounds.filter(r => r.server).map(r => r.server!);
  const bills = new Map(here.map(s => [s.tab_key, s]));
  const pending = [...bills.values()].filter(s => s.tab_status === "open" && s.phone_last4).reduce((n, s) => n + s.points, 0);
  const latest = here.find(s => s.balance != null);
  const balance = latest?.balance ?? 0;
  const tier = (latest?.tier ?? "bronze").toLowerCase();
  const redeemAt = latest?.redeem_at ?? info.loyalty?.redeem_at ?? null;
  const redeemValue = latest?.redeem_value ?? info.loyalty?.redeem_value ?? null;
  const progress = redeemAt ? Math.min(1, balance / redeemAt) : 0;
  const phone = here.find(s => s.phone_last4)?.phone_last4;
  const next = TIERS.find(t => t.min > (TIERS.find(x => x.name === tier)?.min ?? 0));

  return (
    <div className="p-3 space-y-3">
      <h1 className="px-1 pt-2 text-[22px] font-bold">Rewards</h1>

      <section aria-label="Your points" className="rounded-3xl bg-neutral-900 text-white p-5 overflow-hidden relative">
        <div aria-hidden className="absolute -right-10 -top-10 size-40 rounded-full bg-emerald-500/20" />
        <p className="text-[13px] text-white/70">{info.name}{phone ? ` · phone ending ${phone}` : ""}</p>
        <p className="mt-3 text-[44px] font-bold leading-none tabular-nums">{balance.toLocaleString("en-IN")}</p>
        <p className="mt-1 text-[14px] text-white/80">points</p>
        <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[13px] capitalize"><Crown className="size-3.5" aria-hidden />{tier} member</p>
        {redeemAt && redeemValue != null && (
          <div className="mt-5">
            <div className="h-2 rounded-full bg-white/15 overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={redeemAt} aria-valuenow={Math.min(balance, redeemAt)} aria-label="Points towards your next reward">
              <div className="h-full rounded-full bg-emerald-400 transition-[width] duration-500" style={{ width: `${progress * 100}%` }} />
            </div>
            <p className="mt-2 text-[13px] text-white/80">
              {balance >= redeemAt ? `You can take ₹${redeemValue} off a bill. Ask your server at checkout.` : `${(redeemAt - balance).toLocaleString("en-IN")} more points for ₹${redeemValue} off a bill`}
            </p>
          </div>
        )}
      </section>

      {pending > 0 && (
        <section className="rounded-2xl bg-white p-4 ring-1 ring-black/5 flex items-start gap-3">
          <span className="size-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0"><Clock className="size-5" aria-hidden /></span>
          <div>
            <h2 className="text-[15px] font-semibold">{pending} points on the way</h2>
            <p className="text-[13px] text-neutral-500">They are added when your table&apos;s bill is paid.</p>
          </div>
        </section>
      )}

      {!phone && (
        <section className="rounded-2xl bg-white p-4 ring-1 ring-black/5 flex items-start gap-3">
          <span className="size-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0"><Gift className="size-5" aria-hidden /></span>
          <div className="flex-1">
            <h2 className="text-[15px] font-semibold">Earn on every order</h2>
            <p className="text-[13px] text-neutral-500">Add your phone number when you order, or on an open order, and get 1 point for every ₹1 you spend here.</p>
            {rounds.length > 0 && <button type="button" onClick={onOrders} className="mt-2 text-[14px] font-semibold text-emerald-700">Add it to your order</button>}
          </div>
        </section>
      )}

      <section aria-labelledby="how-h" className="rounded-2xl bg-white p-4 ring-1 ring-black/5">
        <h2 id="how-h" className="text-[15px] font-semibold">How points work</h2>
        <ul className="mt-2 space-y-2 text-[13px] text-neutral-600">
          <li>1 point for every ₹1 on a paid bill, credited to your phone number.</li>
          {redeemAt && redeemValue != null && <li>{redeemAt} points take ₹{redeemValue} off. Ask your server when you pay.</li>}
          {next && <li>Spend ₹{next.min.toLocaleString("en-IN")} in total here to reach {next.name}.</li>}
          <li>Points are kept by this restaurant only.</li>
        </ul>
      </section>
    </div>
  );
}
