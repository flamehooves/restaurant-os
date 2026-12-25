"use client";

// Miniature, scroll-driven restaurant screens: waiter phone, kitchen display,
// counter billing with the floor plan, guest review, and the owner's outlets view.
// Same rules as screens.tsx: every value comes from the scroll MotionValue `p`.

import { motion, useTransform, type MotionValue } from "motion/react";
import { Check, Lock, Minus, Plus, Star, Smartphone, CreditCard, Banknote, Users } from "lucide-react";
import { TableGraphic } from "@/components/tables/table-graphic";
import { cn } from "@/lib/utils";
import { at } from "./timeline";
import { inr, usePress, useStep } from "./screens";

type P = MotionValue<number>;

// ─── 1. Waiter phone ─────────────────────────────────────────────────────────

const T_PANEER = at(1, 0.14), T_NAAN = [at(1, 0.26), at(1, 0.32), at(1, 0.38)], T_DAL = at(1, 0.48), T_SEND = at(1, 0.65);

const WAITER_MENU = [
  { name: "Paneer Tikka", price: 280, taps: [T_PANEER] },
  { name: "Butter Naan", price: 50, taps: T_NAAN },
  { name: "Dal Makhani", price: 240, taps: [T_DAL] },
  { name: "Jeera Rice", price: 180, taps: [] },
  { name: "Sweet Lime Soda", price: 90, taps: [] },
];

function WaiterRow({ p, name, price, taps }: { p: P; name: string; price: number; taps: number[] }) {
  const qty = useStep(p, taps);
  const press = usePress(p, taps.length ? taps : [2]);
  const on = useTransform(qty, n => (n > 0 ? 1 : 0));
  return (
    <div className="flex items-center gap-2 py-2.5 border-b border-border/70">
      <div className="flex-1 min-w-0">
        <p className="text-[12px] font-semibold leading-tight">{name}</p>
        <p className="text-[10.5px] text-muted-foreground tabular-nums">₹{price}</p>
      </div>
      <motion.div style={{ opacity: on }} className="flex items-center gap-1.5">
        <span className="size-6 rounded-full border inline-flex items-center justify-center"><Minus className="size-3" /></span>
        <motion.span className="w-3 text-center text-[12px] font-bold tabular-nums">{qty}</motion.span>
      </motion.div>
      <motion.span style={{ scale: press }} className="size-6 rounded-full bg-forest text-white inline-flex items-center justify-center"><Plus className="size-3.5" /></motion.span>
    </div>
  );
}

export function WaiterScreen({ p }: { p: P }) {
  const total = useTransform(p, v => {
    let t = 0;
    for (const it of WAITER_MENU) t += it.taps.filter(x => v >= x).length * it.price;
    return inr(t);
  });
  const items = useTransform(p, v => WAITER_MENU.reduce((n, it) => n + it.taps.filter(x => v >= x).length, 0) + " items");
  const send = usePress(p, [T_SEND]);
  const toast = useTransform(p, [T_SEND + 0.003, T_SEND + 0.012], [0, 1]);
  const toastY = useTransform(p, [T_SEND + 0.003, T_SEND + 0.012], [12, 0]);
  return (
    <div className="h-full flex flex-col pt-9">
      <div className="px-3.5 flex items-center justify-between">
        <div>
          <p className="text-sm font-bold">Table 4</p>
          <p className="text-[10px] text-muted-foreground inline-flex items-center gap-1"><Users className="size-3" />3 guests, Ravi</p>
        </div>
        <span className="text-[10px] px-2 py-1 rounded-full bg-red-50 text-red-700 font-semibold">Occupied</span>
      </div>
      <div className="px-3.5 mt-2.5 flex gap-1.5 text-[10px]">
        {["Starters", "Mains", "Breads", "Drinks"].map((c, i) => (
          <span key={c} className={cn("px-2.5 py-1 rounded-full border", i === 1 && "bg-foreground text-background border-foreground")}>{c}</span>
        ))}
      </div>
      <div className="px-3.5 mt-1.5">
        {WAITER_MENU.map(it => <WaiterRow key={it.name} p={p} {...it} />)}
      </div>
      <div className="mt-auto border-t px-3.5 pt-2.5 pb-4 space-y-2">
        <div className="flex items-baseline justify-between">
          <motion.span className="text-[11px] text-muted-foreground">{items}</motion.span>
          <motion.span className="text-lg font-bold tabular-nums">{total}</motion.span>
        </div>
        <motion.span style={{ scale: send }} className="h-9 rounded-lg bg-forest text-white text-[11.5px] font-semibold flex items-center justify-center">Send to kitchen</motion.span>
      </div>
      <motion.div style={{ opacity: toast, y: toastY }}
        className="absolute left-3 right-3 bottom-[92px] rounded-lg bg-foreground text-background text-[10.5px] px-3 py-2 flex items-center gap-2 shadow-lg">
        <Check className="size-3.5 text-forest-soft shrink-0" />Sent to the kitchen, ticket 112
      </motion.div>
    </div>
  );
}

// ─── 2. Kitchen display ──────────────────────────────────────────────────────

const K_LAND = at(2, 0.18);
const K_TICKS = [at(2, 0.36), at(2, 0.5), at(2, 0.64)];

function Toggle({ on }: { on: MotionValue<number> }) {
  const x = useTransform(on, [0, 1], [0, 12]);
  return (
    <span className="relative w-7 h-4 rounded-full bg-muted-foreground/25 shrink-0">
      <motion.span style={{ opacity: on }} className="absolute inset-0 rounded-full bg-forest" />
      <motion.span style={{ x }} className="absolute left-0.5 top-0.5 size-3 rounded-full bg-white shadow-sm" />
    </span>
  );
}

function KitchenLine({ p, name, at: t }: { p: P; name: string; at: number }) {
  const on = useTransform(p, [t, t + 0.006], [0, 1]);
  const strike = useTransform(on, o => (o > 0.5 ? "line-through" : "none"));
  const dim = useTransform(on, [0, 1], [1, 0.45]);
  return (
    <div className="flex items-center justify-between gap-2 py-1.5">
      <motion.span style={{ textDecoration: strike, opacity: dim }} className="text-[12.5px] font-medium">{name}</motion.span>
      <Toggle on={on} />
    </div>
  );
}

function StaticTicket({ title, time, lines, tone }: { title: string; time: string; lines: [string, boolean][]; tone: "prep" | "ready" }) {
  return (
    <div className={cn("rounded-xl border bg-card p-3", tone === "ready" && "border-forest/40")}>
      <div className="flex justify-between text-[12px] font-bold"><span>{title}</span><span className="font-mono font-medium text-muted-foreground">{time}</span></div>
      <div className="mt-1.5 space-y-1">
        {lines.map(([n, done]) => <p key={n} className={cn("text-[11.5px]", done && "line-through text-muted-foreground")}>{n}</p>)}
      </div>
    </div>
  );
}

export function KitchenScreen({ p }: { p: P }) {
  const appear = useTransform(p, [K_LAND - 0.004, K_LAND + 0.006], [0, 1]);
  const appearY = useTransform(p, [K_LAND - 0.004, K_LAND + 0.006], [14, 0]);
  const status = useTransform<number, string>(p, v => (v < K_TICKS[0] ? "New" : v < K_TICKS[2] + 0.006 ? "Preparing" : "Ready"));
  const ready = useTransform(p, [K_TICKS[2] + 0.004, K_TICKS[2] + 0.012], [0, 1]);
  const count = useTransform<number, number>(p, v => (v < K_LAND ? 1 : v < K_TICKS[2] + 0.006 ? 2 : 1));
  const mins = useTransform(p, v => `${v < K_LAND ? 0 : Math.min(9, Math.round((v - K_LAND) * 120))} min`);
  return (
    <div className="h-full flex flex-col">
      <div className="px-5 py-3 border-b flex items-center gap-4">
        <div className="flex-1">
          <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Kitchen</p>
          <p className="font-bold">Main line</p>
        </div>
        <div className="text-right">
          <motion.p className="text-2xl font-bold tabular-nums leading-none">{count}</motion.p>
          <p className="text-[10px] text-muted-foreground">cooking</p>
        </div>
      </div>
      <div className="flex-1 p-4 grid grid-cols-3 gap-3 content-start">
        <StaticTicket title="Table 2" time="14 min" tone="prep" lines={[["Veg Biryani", true], ["Raita", false]]} />
        <motion.div style={{ opacity: appear, y: appearY }} className="relative rounded-xl border-2 border-foreground bg-card p-3 overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-bold">Table 4</span>
            <motion.span className="text-[10px] px-2 py-0.5 rounded-full bg-muted font-semibold">{status}</motion.span>
          </div>
          <motion.p className="font-mono text-[10px] text-muted-foreground">{mins}</motion.p>
          <div className="mt-1.5 divide-y">
            <KitchenLine p={p} name="Paneer Tikka" at={K_TICKS[0]} />
            <KitchenLine p={p} name="Butter Naan × 3" at={K_TICKS[1]} />
            <KitchenLine p={p} name="Dal Makhani" at={K_TICKS[2]} />
          </div>
          <motion.div style={{ opacity: ready }} className="absolute inset-x-0 bottom-0 h-1.5 bg-forest" />
        </motion.div>
        <StaticTicket title="Takeaway 18" time="ready" tone="ready" lines={[["Chicken Roll × 2", true]]} />
      </div>
    </div>
  );
}

// ─── 3. Counter billing with the floor ───────────────────────────────────────

const B_SERVED = at(3, 0.14), B_PAY = at(3, 0.45), B_FREE = at(3, 0.58);

const FLOOR = [
  { number: "T1", capacity: 2, status: "occupied", minutes: 18 },
  { number: "T2", capacity: 4, status: "occupied", minutes: 31 },
  { number: "T3", capacity: 4, status: "reserved" },
  { number: "T5", capacity: 2, status: "available" },
  { number: "T6", capacity: 4, status: "cleaning" },
];

export function FloorScreen({ p }: { p: P }) {
  const unlocked = useTransform(p, [B_SERVED, B_SERVED + 0.008], [0, 1]);
  const locked = useTransform(unlocked, u => 1 - u);
  const pay = usePress(p, [B_PAY]);
  const paid = useTransform(p, [B_PAY + 0.003, B_PAY + 0.012], [0, 1]);
  const free = useTransform(p, [B_FREE, B_FREE + 0.01], [0, 1]);
  const busy = useTransform(free, f => 1 - f);
  return (
    <div className="h-full grid grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] bg-background text-foreground">
      <div className="p-4 border-r">
        <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Floor</p>
        <div className="mt-3 grid grid-cols-3 gap-x-2 gap-y-3 place-items-center">
          {FLOOR.slice(0, 3).map(t => <TableGraphic key={t.number} {...t} scale={0.95} />)}
          <div className="relative">
            <motion.div style={{ opacity: busy }}><TableGraphic number="T4" capacity={6} status="occupied" minutes={48} scale={0.95} /></motion.div>
            <motion.div style={{ opacity: free }} className="absolute inset-0"><TableGraphic number="T4" capacity={6} status="available" scale={0.95} /></motion.div>
          </div>
          {FLOOR.slice(3).map(t => <TableGraphic key={t.number} {...t} scale={0.95} />)}
        </div>
      </div>
      <div className="relative p-4 flex flex-col">
        <div className="flex items-baseline justify-between">
          <p className="text-sm font-bold">Bill, Table 4</p>
          <p className="text-[10px] text-muted-foreground">Ravi</p>
        </div>
        <div className="mt-2 space-y-1 text-[11.5px]">
          {[["Paneer Tikka", 280], ["Butter Naan × 3", 150], ["Dal Makhani", 240]].map(([n, v]) => (
            <div key={n} className="flex justify-between"><span>{n}</span><span className="tabular-nums">₹{v}</span></div>
          ))}
          <div className="flex justify-between text-muted-foreground"><span>GST 5%</span><span className="tabular-nums">₹34</span></div>
        </div>
        <div className="mt-2 pt-2 border-t flex justify-between items-baseline">
          <span className="text-[11px] text-muted-foreground">Total</span>
          <span className="text-xl font-bold tabular-nums">₹704</span>
        </div>
        <div className="relative mt-auto">
          <motion.div style={{ opacity: locked }} className="absolute inset-0 rounded-lg border border-dashed flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
            <Lock className="size-3.5" />Waiting for 1 dish
          </motion.div>
          <motion.div style={{ opacity: unlocked }} className="grid grid-cols-3 gap-1.5">
            <span className="h-9 rounded-lg border text-[10.5px] font-semibold inline-flex items-center justify-center gap-1"><Banknote className="size-3.5" />Cash</span>
            <span className="h-9 rounded-lg border text-[10.5px] font-semibold inline-flex items-center justify-center gap-1"><CreditCard className="size-3.5" />Card</span>
            <motion.span style={{ scale: pay }} className="h-9 rounded-lg bg-forest text-white text-[10.5px] font-semibold inline-flex items-center justify-center gap-1"><Smartphone className="size-3.5" />UPI</motion.span>
          </motion.div>
        </div>
        <motion.div style={{ opacity: paid }} className="absolute inset-0 bg-forest text-white flex flex-col items-center justify-center gap-1">
          <Check className="size-8" />
          <span className="font-semibold">Paid, ₹704 by UPI</span>
          <span className="text-[11px] opacity-75">Table 4 is free</span>
        </motion.div>
      </div>
    </div>
  );
}

// ─── 4. Guest review ─────────────────────────────────────────────────────────

const R_STARS = [at(4, 0.1), at(4, 0.14), at(4, 0.18), at(4, 0.22), at(4, 0.26)];
const R_SUBMIT = at(4, 0.55);

function StarRow({ p, label, times, of = 5 }: { p: P; label: string; times: number[]; of?: number }) {
  return (
    <div className="flex items-center justify-between py-2 border-b border-border/70">
      <span className="text-[12px] font-medium">{label}</span>
      <span className="flex gap-0.5">
        {Array.from({ length: of }, (_, i) => <ReviewStar key={i} p={p} t={times[i]} />)}
      </span>
    </div>
  );
}

function ReviewStar({ p, t }: { p: P; t?: number }) {
  const on = useTransform(p, v => (t !== undefined && v >= t ? 1 : 0));
  return (
    <span className="relative size-4">
      <Star className="absolute inset-0 size-4 text-muted-foreground/40" />
      <motion.span style={{ opacity: on }} className="absolute inset-0"><Star className="size-4 text-amber-500 fill-amber-500" /></motion.span>
    </span>
  );
}

export function ReviewScreen({ p }: { p: P }) {
  const submit = usePress(p, [R_SUBMIT]);
  const thanks = useTransform(p, [R_SUBMIT + 0.003, R_SUBMIT + 0.014], [0, 1]);
  const later = (k: number) => R_STARS.map(t => t + 0.12 + k * 0.03);
  return (
    <div className="h-full flex flex-col pt-9 px-3.5">
      <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Spice Route, Anna Nagar</p>
      <p className="mt-1 text-[15px] font-bold leading-snug">How was your meal?</p>
      <div className="mt-3">
        <StarRow p={p} label="Overall" times={R_STARS} />
        <StarRow p={p} label="Food" times={later(0)} />
        <StarRow p={p} label="Service" times={later(1).slice(0, 4)} />
      </div>
      <p className="mt-4 text-[10px] uppercase tracking-widest text-muted-foreground">Your dishes</p>
      <div>
        <StarRow p={p} label="Paneer Tikka" times={later(2)} />
        <StarRow p={p} label="Dal Makhani" times={later(3)} />
      </div>
      <motion.span style={{ scale: submit }} className="mt-auto mb-4 h-9 rounded-lg bg-forest text-white text-[11.5px] font-semibold flex items-center justify-center">Send review</motion.span>
      <motion.div style={{ opacity: thanks }} className="absolute inset-0 bg-background flex flex-col items-center justify-center gap-2 px-6 text-center">
        <span className="size-12 rounded-full bg-forest text-white inline-flex items-center justify-center"><Check className="size-6" /></span>
        <p className="font-bold">Thank you</p>
        <p className="text-[11px] text-muted-foreground">Spice Route will read every word.</p>
      </motion.div>
    </div>
  );
}

// ─── 5. Owner: outlets ───────────────────────────────────────────────────────

const OUTLETS = [
  { name: "Anna Nagar", sales: 62400 },
  { name: "T Nagar", sales: 54100 },
  { name: "Velachery", sales: 41300 },
  { name: "OMR (franchise)", sales: 26400, royalty: true },
];

function OutletBar({ p, i, name, sales, royalty }: { p: P; i: number; name: string; sales: number; royalty?: boolean }) {
  const range = [at(5, 0.05 + i * 0.05), at(5, 0.4 + i * 0.05)];
  const scaleX = useTransform(p, range, [0.02, sales / 62400]);
  const text = useTransform(useTransform(p, range, [0, sales]), inr);
  return (
    <div>
      <div className="flex justify-between text-[11px]">
        <span className="font-medium">{name}</span>
        <motion.span className="font-semibold tabular-nums">{text}</motion.span>
      </div>
      <div className="mt-1 h-2 bg-muted rounded-full overflow-hidden">
        <motion.div style={{ scaleX }} className={cn("h-full origin-left rounded-full", royalty ? "bg-forest/45" : "bg-forest")} />
      </div>
      {royalty && <p className="mt-0.5 text-[9.5px] text-muted-foreground">Royalty 6%: ₹1,584 due on the 5th</p>}
    </div>
  );
}

export function OutletsScreen({ p }: { p: P }) {
  const range = [at(5, 0.05), at(5, 0.7)];
  const total = useTransform(useTransform(p, range, [0, 184200]), inr);
  const covers = useTransform(useTransform(p, range, [0, 412]), v => String(Math.round(v)));
  return (
    <div className="h-full p-4 flex flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <p className="text-sm font-bold">All outlets, today</p>
        <p className="text-[10px] text-muted-foreground">Spice Route</p>
      </div>
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-xl border p-2.5"><p className="text-[10px] text-muted-foreground">Sales</p><motion.p className="text-xl font-bold tabular-nums">{total}</motion.p></div>
        <div className="rounded-xl border p-2.5"><p className="text-[10px] text-muted-foreground">Guests</p><motion.p className="text-xl font-bold tabular-nums">{covers}</motion.p></div>
        <div className="rounded-xl border p-2.5"><p className="text-[10px] text-muted-foreground">Rating</p><p className="text-xl font-bold tabular-nums">4.6</p></div>
      </div>
      <div className="flex-1 rounded-xl border p-3 space-y-2.5">
        {OUTLETS.map((o, i) => <OutletBar key={o.name} p={p} i={i} {...o} />)}
      </div>
    </div>
  );
}
