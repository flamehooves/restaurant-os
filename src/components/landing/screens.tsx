"use client";

// Miniature, scroll-driven versions of the real Restos screens.
// Every value is derived from the story's scroll progress `p` (a MotionValue), so
// nothing re-renders React while scrolling.

import { motion, useMotionValue, useTransform, type MotionValue } from "motion/react";
import { Check, CheckCheck, Clock, AlertTriangle, IndianRupee, Smartphone, Banknote } from "lucide-react";
import { cn } from "@/lib/utils";
import { at } from "./timeline";

type P = MotionValue<number>;

/** How many of the thresholds have been passed */
export function useStep(p: P, thresholds: number[]) {
  return useTransform(p, v => thresholds.filter(t => v >= t).length);
}
/** A quick press (scale dip) at each time */
export function usePress(p: P, times: number[], e = 0.005) {
  return useTransform(p, times.flatMap(t => [t - e, t, t + e]), times.flatMap(() => [1, 0.92, 1]));
}
export const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");

// ─── 1. Counter ───────────────────────────────────────────────────────────────

const T_TEA1 = at(1, 0.15), T_TEA2 = at(1, 0.3), T_COFFEE = at(1, 0.45), T_UPI = at(1, 0.65);

const COUNTER_ITEMS = [
  { name: "Masala Chai", price: 20 },
  { name: "Ginger Tea", price: 20 },
  { name: "Filter Coffee", price: 25 },
  { name: "Lemon Tea", price: 15 },
  { name: "Bun Butter", price: 30 },
  { name: "Osmania Biscuit", price: 10 },
];

function CounterTile({ name, price, count, press }: { name: string; price: number; count: MotionValue<number>; press?: MotionValue<number> }) {
  const badge = useTransform(count, n => (n > 0 ? 1 : 0));
  const ring = badge;
  return (
    <motion.div style={{ scale: press ?? 1 }} className="relative rounded-xl border bg-card p-2.5 h-[66px] flex flex-col justify-between">
      <motion.div style={{ opacity: ring }} className="absolute inset-0 rounded-xl ring-2 ring-forest pointer-events-none" />
      <p className="text-[11px] font-semibold leading-tight">{name}</p>
      <p className="text-[11px] text-muted-foreground tabular-nums">₹{price}</p>
      {(
        <motion.span style={{ opacity: badge }}
          className="absolute -top-1.5 -right-1.5 size-5 rounded-full bg-forest text-white text-[10px] font-bold inline-flex items-center justify-center tabular-nums">
          <motion.span>{count}</motion.span>
        </motion.span>
      )}
    </motion.div>
  );
}

export function CounterScreen({ p }: { p: P }) {
  const zero = useMotionValue(0);
  const tea = useStep(p, [T_TEA1, T_TEA2]);
  const coffee = useStep(p, [T_COFFEE]);
  const teaPress = usePress(p, [T_TEA1, T_TEA2]);
  const coffeePress = usePress(p, [T_COFFEE]);
  const upiPress = usePress(p, [T_UPI]);
  const total = useTransform(p, v => inr((v >= T_TEA1 ? 20 : 0) + (v >= T_TEA2 ? 20 : 0) + (v >= T_COFFEE ? 25 : 0)));
  const toast = useTransform(p, [T_UPI + 0.003, T_UPI + 0.012], [0, 1]);
  const toastY = useTransform(p, [T_UPI + 0.003, T_UPI + 0.012], [12, 0]);

  return (
    <div className="h-full flex flex-col pt-9">
      <div className="px-3.5 flex items-baseline justify-between">
        <p className="text-sm font-bold">Counter</p>
        <p className="text-[10px] text-muted-foreground">Next token <b className="text-foreground">47</b></p>
      </div>
      <div className="px-3.5 mt-2 flex gap-1.5 text-[10px]">
        {["Tea", "Coffee", "Snacks"].map((c, i) => (
          <span key={c} className={cn("px-2.5 py-1 rounded-full border", i === 0 && "bg-foreground text-background border-foreground")}>{c}</span>
        ))}
      </div>
      <div className="px-3.5 mt-3 grid grid-cols-2 gap-2">
        {COUNTER_ITEMS.map(it => (
          <CounterTile key={it.name} {...it}
            count={it.name === "Masala Chai" ? tea : it.name === "Filter Coffee" ? coffee : zero}
            press={it.name === "Masala Chai" ? teaPress : it.name === "Filter Coffee" ? coffeePress : undefined} />
        ))}
      </div>
      <div className="mt-auto border-t px-3.5 pt-2.5 pb-4 space-y-2">
        <div className="flex items-baseline justify-between">
          <span className="text-[11px] text-muted-foreground">Total</span>
          <motion.span className="text-lg font-bold tabular-nums">{total}</motion.span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <span className="h-9 rounded-lg border text-[11px] font-semibold inline-flex items-center justify-center gap-1"><Banknote className="size-3.5" />Cash</span>
          <motion.span style={{ scale: upiPress }} className="h-9 rounded-lg bg-forest text-white text-[11px] font-semibold inline-flex items-center justify-center gap-1"><Smartphone className="size-3.5" />UPI</motion.span>
        </div>
      </div>
      <motion.div style={{ opacity: toast, y: toastY }}
        className="absolute left-3 right-3 bottom-[104px] rounded-lg bg-foreground text-background text-[10.5px] px-3 py-2 flex items-center gap-2 shadow-lg">
        <Check className="size-3.5 text-forest-soft shrink-0" />Token 47 sent to the tea master
      </motion.div>
    </div>
  );
}

// ─── Ticket flying from the counter to the station ───────────────────────────

export function FlyingTicket({ p, ticket }: { p: P; ticket: { label: string; number: string; lines: string[] } }) {
  const r = [at(2, -0.2), at(2, 0.02), at(2, 0.18), at(2, 0.24)];
  const opacity = useTransform(p, r, [0, 1, 1, 0]);
  const x = useTransform(p, r, [-60, 40, 20, 20]);
  const y = useTransform(p, r, [180, -40, -70, -70]);
  const rotate = useTransform(p, r, [-14, 4, 0, 0]);
  const scale = useTransform(p, r, [0.7, 1.05, 0.9, 0.8]);
  return (
    <motion.div style={{ opacity, x, y, rotate, scale }}
      className="absolute left-1/2 top-1/2 -ml-[110px] -mt-8 w-[220px] bg-[#fffdf7] text-charcoal shadow-[0_24px_50px_-20px_rgb(40_38_28/0.45)] px-4 py-3.5 z-20 pointer-events-none font-mono">
      <div className="flex items-baseline justify-between border-b border-dashed border-charcoal/25 pb-1.5">
        <span className="text-[10px] uppercase tracking-[0.18em] text-charcoal/60">{ticket.label}</span>
        <span className="text-2xl font-semibold tabular-nums">{ticket.number}</span>
      </div>
      <div className="mt-2 space-y-0.5">{ticket.lines.map(l => <p key={l} className="text-[13px]">{l}</p>)}</div>
    </motion.div>
  );
}

// ─── 2. Tea master station ───────────────────────────────────────────────────

const T_LAND = at(2, 0.18), T_DONE_CHAI = at(2, 0.5), T_DONE_COFFEE = at(2, 0.7);

function StationTile({ p, name, qty, doneAt, landAt }: { p: P; name: string; qty: number; doneAt: number; landAt: number }) {
  const appear = useTransform(p, [landAt - 0.004, landAt + 0.006], [0, 1]);
  const appearY = useTransform(p, [landAt - 0.004, landAt + 0.006], [16, 0]);
  const done = useTransform(p, [doneAt + 0.002, doneAt + 0.01], [0, 1]);
  const press = usePress(p, [doneAt]);
  const wait = useTransform(p, v => `waiting ${v < landAt ? 0 : Math.min(59, Math.round((v - landAt) * 900))}s`);
  return (
    <motion.div style={{ opacity: appear, y: appearY }} className="relative rounded-2xl border bg-card p-4 flex flex-col gap-3 overflow-hidden">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-lg font-bold leading-tight">{name}</p>
          <p className="text-[11px] text-muted-foreground inline-flex items-center gap-1 mt-0.5"><Clock className="size-3" /><motion.span>{wait}</motion.span></p>
        </div>
        <p className="text-4xl font-black tabular-nums leading-none"><span className="text-base text-muted-foreground font-bold">×</span>{qty}</p>
      </div>
      <div className={cn("grid gap-2", qty > 1 && "grid-cols-2")}>
        <motion.span style={{ scale: press }} className="h-11 rounded-xl bg-forest text-white font-semibold text-sm inline-flex items-center justify-center gap-1.5 whitespace-nowrap">
          <Check className="size-4" />Done 1
        </motion.span>
        {qty > 1 && <span className="h-11 rounded-xl border-2 border-forest/40 text-forest dark:text-forest-soft font-semibold text-sm inline-flex items-center justify-center gap-1.5 whitespace-nowrap"><CheckCheck className="size-4" />All {qty}</span>}
      </div>
      <motion.div style={{ opacity: done }} className="absolute inset-0 bg-forest text-white flex flex-col items-center justify-center gap-1">
        <CheckCheck className="size-8" />
        <span className="font-semibold">Handed over</span>
      </motion.div>
    </motion.div>
  );
}

export function StationScreen({ p }: { p: P }) {
  const toMake = useTransform<number, number>(p, v => (v < T_LAND ? 0 : v < T_DONE_CHAI ? 3 : v < T_DONE_COFFEE ? 1 : 0));
  const served = useTransform<number, number>(p, v => (v < T_DONE_COFFEE ? 46 : 47));
  const empty = useTransform(p, [T_LAND - 0.006, T_LAND], [1, 0]);
  return (
    <div className="h-full flex flex-col">
      <div className="px-5 py-3 border-b flex items-center gap-4">
        <div className="flex-1">
          <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Station</p>
          <p className="font-bold">Tea master</p>
        </div>
        <div className="text-right">
          <motion.p className="text-2xl font-bold tabular-nums leading-none">{toMake}</motion.p>
          <p className="text-[10px] text-muted-foreground">to make</p>
        </div>
        <div className="text-right border-l pl-4">
          <motion.p className="text-2xl font-bold tabular-nums leading-none text-forest">{served}</motion.p>
          <p className="text-[10px] text-muted-foreground">served today</p>
        </div>
      </div>
      <div className="relative flex-1 p-5 grid grid-cols-2 gap-4 content-start">
        <motion.p style={{ opacity: empty }} className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">Nothing to make right now</motion.p>
        <StationTile p={p} name="Masala Chai" qty={2} landAt={T_LAND} doneAt={T_DONE_CHAI} />
        <StationTile p={p} name="Filter Coffee" qty={1} landAt={T_LAND + 0.004} doneAt={T_DONE_COFFEE} />
      </div>
    </div>
  );
}

// ─── 3. TV token display ─────────────────────────────────────────────────────

export function TvScreen({ p }: { p: P }) {
  const move = [at(3, 0.14), at(3, 0.28)];
  const x = useTransform(p, move, [0, 296]);
  const pulse = useTransform(p, [at(3, 0.28), at(3, 0.32), at(3, 0.36)], [1, 1.12, 1]);
  const th = [at(3, 0.42), at(3, 0.5), at(3, 0.62), at(3, 0.7)];
  const bg = useTransform(p, th, ["#0b1220", "#f5f5f4", "#f5f5f4", "#2b130a"]);
  const fg = useTransform(p, th, ["#e6ecfa", "#18181b", "#18181b", "#ffe2bd"]);
  const accent = useTransform(p, th, ["#34d399", "#047857", "#047857", "#fbbf24"]);
  const theme = useTransform<number, string>(p, v => (v < th[1] ? "Midnight" : v < th[3] ? "Daylight" : "Masala"));

  const tokenBox = "absolute w-[124px] h-[92px] rounded-xl border-2 border-current/15 flex items-center justify-center text-5xl font-black tabular-nums";
  return (
    <motion.div style={{ backgroundColor: bg, color: fg }} className="relative h-full">
      <div className="absolute left-6 top-5 text-sm font-semibold opacity-70">Preparing</div>
      <motion.div style={{ color: accent }} className="absolute left-[322px] top-5 text-sm font-bold">Ready, please collect</motion.div>
      <div className="absolute left-[300px] top-4 bottom-4 w-px bg-current opacity-15" />
      <div className={tokenBox} style={{ left: 24, top: 64 }}>46</div>
      <motion.div className={tokenBox} style={{ left: 24, top: 176, x, scale: pulse }}>47</motion.div>
      <motion.div className={tokenBox} style={{ left: 320, top: 64, color: accent }}>44</motion.div>
      <motion.div className={tokenBox} style={{ left: 460, top: 64, color: accent }}>45</motion.div>
      <motion.span className="absolute right-4 bottom-3 text-[11px] font-medium opacity-60">{theme}</motion.span>
    </motion.div>
  );
}

// ─── 4. Stock ────────────────────────────────────────────────────────────────

export function StockScreen({ p }: { p: P }) {
  const cupsRaw = useTransform(p, [at(4, 0.08), at(4, 0.8)], [0, 13]);
  const cups = useTransform(cupsRaw, v => Math.round(v));
  const litres = useTransform(cups, c => 4.2 - c * 0.12);
  const milkText = useTransform(litres, l => l.toFixed(2));
  const fill = useTransform(litres, l => l / 5);
  const low = useTransform(litres, l => (l < 3 ? 1 : 0));
  const tea = useTransform(cups, c => (0.82 - c * 0.004).toFixed(2));
  const sugar = useTransform(cups, c => (2.1 - c * 0.008).toFixed(2));
  return (
    <div className="h-full flex flex-col pt-9 px-3.5 gap-2.5">
      <div className="flex items-baseline justify-between">
        <p className="text-sm font-bold">Stock</p>
        <p className="text-[10px] text-muted-foreground"><motion.span className="font-semibold text-foreground">{cups}</motion.span> chai sold</p>
      </div>
      <div className="rounded-2xl border bg-card p-3 flex gap-3 items-end">
        <div className="relative w-14 h-24 rounded-b-2xl rounded-t-md border-2 border-foreground/15 overflow-hidden">
          <motion.div style={{ scaleY: fill }} className="absolute inset-x-0 bottom-0 h-full origin-bottom bg-sky-200 dark:bg-sky-300/80" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold">Milk</p>
          <p className="text-2xl font-bold tabular-nums leading-tight"><motion.span>{milkText}</motion.span> <span className="text-xs text-muted-foreground font-medium">L</span></p>
          <p className="text-[10px] text-muted-foreground">Reorder below 3 L</p>
        </div>
      </div>
      <motion.div style={{ opacity: low }} className="rounded-lg border border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-400 text-[10.5px] px-2.5 py-2 flex gap-1.5">
        <AlertTriangle className="size-3.5 shrink-0" />Milk is running low
      </motion.div>
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl border bg-card p-2.5">
          <p className="text-[10px] text-muted-foreground">Tea powder</p>
          <p className="text-base font-bold tabular-nums"><motion.span>{tea}</motion.span> <span className="text-[10px] font-medium text-muted-foreground">kg</span></p>
        </div>
        <div className="rounded-xl border bg-card p-2.5">
          <p className="text-[10px] text-muted-foreground">Sugar</p>
          <p className="text-base font-bold tabular-nums"><motion.span>{sugar}</motion.span> <span className="text-[10px] font-medium text-muted-foreground">kg</span></p>
        </div>
      </div>
      <div className="rounded-xl bg-muted/60 p-2.5 mb-4 mt-auto">
        <p className="text-[10px] text-muted-foreground">Recipe</p>
        <p className="text-[11px] font-semibold leading-snug">1 Masala Chai uses 120 ml milk, 4 g tea powder and 8 g sugar</p>
      </div>
    </div>
  );
}

// ─── 5. Owner dashboard ──────────────────────────────────────────────────────

const HOURS = [0.22, 0.48, 0.86, 0.62, 0.38, 0.3, 0.44, 0.7, 0.95, 0.58];

function Bar({ p, i, h }: { p: P; i: number; h: number }) {
  const scaleY = useTransform(p, [at(5, 0.05 + i * 0.035), at(5, 0.3 + i * 0.035)], [0.02, h]);
  return <motion.div style={{ scaleY }} className={cn("flex-1 h-full origin-bottom rounded-t-[4px]", h > 0.8 ? "bg-forest" : "bg-forest/35")} />;
}

export function DashboardScreen({ p }: { p: P }) {
  const range = [at(5, 0.05), at(5, 0.7)];
  const sales = useTransform(p, range, [0, 8460]);
  const salesText = useTransform(sales, inr);
  const orders = useTransform(p, range, [0, 212]);
  const ordersText = useTransform(orders, v => String(Math.round(v)));
  return (
    <div className="h-full p-4 flex flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <p className="text-sm font-bold">Today</p>
        <p className="text-[10px] text-muted-foreground">Chai Point, Anna Nagar</p>
      </div>
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-xl border p-2.5">
          <p className="text-[10px] text-muted-foreground inline-flex items-center gap-1"><IndianRupee className="size-3" />Sales</p>
          <motion.p className="text-xl font-bold tabular-nums">{salesText}</motion.p>
        </div>
        <div className="rounded-xl border p-2.5">
          <p className="text-[10px] text-muted-foreground">Orders</p>
          <motion.p className="text-xl font-bold tabular-nums">{ordersText}</motion.p>
        </div>
        <div className="rounded-xl border p-2.5">
          <p className="text-[10px] text-muted-foreground">Best seller</p>
          <p className="text-sm font-bold leading-7">Masala Chai</p>
        </div>
      </div>
      <div className="flex-1 grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-3 min-h-0">
        <div className="rounded-xl border p-3 flex flex-col">
          <p className="text-[10px] text-muted-foreground mb-2">Orders by hour</p>
          <div className="flex-1 flex items-end gap-1.5">
            {HOURS.map((h, i) => <Bar key={i} p={p} i={i} h={h} />)}
          </div>
          <div className="flex justify-between text-[9px] text-muted-foreground mt-1"><span>7 am</span><span>12 pm</span><span>5 pm</span></div>
        </div>
        <div className="rounded-xl border p-3 space-y-2">
          <p className="text-[10px] text-muted-foreground">Top items</p>
          {[["Masala Chai", 118], ["Filter Coffee", 64], ["Bun Butter", 30], ["Ginger Tea", 27]].map(([n, c]) => (
            <div key={n} className="flex justify-between text-[11px]"><span>{n}</span><span className="font-semibold tabular-nums">{c}</span></div>
          ))}
        </div>
      </div>
    </div>
  );
}
