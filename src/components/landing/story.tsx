"use client";

// The pinned scroll story. One order (token 47) travels through the product:
// billed on the counter phone, made at the tea master tablet, called on the TV,
// taken out of stock, and counted on the owner's laptop.
//
// Three tiers, picked on the client:
//  - 3D: desktops with a fine pointer, WebGL2 and enough cores/memory get the
//    React Three Fiber studio (lazy-loaded; the 2D stage shows until it is ready).
//  - Lite: phones, tablets and low-powered machines get the CSS device mockups.
//  - Static: prefers-reduced-motion gets every scene stacked, finished, no scrubbing.
// Scroll position drives everything through MotionValues (no React state while scrolling).

import { useRef, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { motion, useMotionValue, useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";
import { ArrowRight } from "lucide-react";
import { Phone, Tablet, Tv, Laptop } from "./devices";
import { CounterScreen, DashboardScreen, FlyingTicket, StationScreen, StockScreen, TvScreen } from "./screens";
import { S, SCENES, at } from "./timeline";

const StudioCanvas = dynamic(() => import("./three/studio"), { ssr: false });

type P = MotionValue<number>;

const COPY: { tag: string; title: string; body: string }[] = [
  { tag: "Restos", title: "Run the counter, not the chaos.", body: "Billing, kitchen screens, token display and stock for tea shops and restaurants. Works on the phone you already have." },
  { tag: "Counter", title: "Two teas. One tap.", body: "The cashier taps the items, takes cash or UPI, and the order gets a token number." },
  { tag: "Tea master", title: "The tea master already knows.", body: "Orders reach the station screen the moment they are billed. Make it, tap Done, hand it over." },
  { tag: "Token display", title: "Token 47, please collect.", body: "A TV by the counter shows what is being made and what is ready. Six themes to suit your shop." },
  { tag: "Stock", title: "Milk counts itself.", body: "Set a recipe once. Every sale takes milk, tea powder and sugar out of stock, and warns you before you run out." },
  { tag: "Owner", title: "Your day, at a glance.", body: "Sales, best sellers and busy hours on any phone or laptop, updated with every bill." },
];

// ─── Device tier ─────────────────────────────────────────────────────────────

type Tier = "pending" | "3d" | "lite";
let cachedTier: Tier | null = null;

function detectTier(): Tier {
  if (cachedTier) return cachedTier;
  const q = new URLSearchParams(window.location.search);
  if (q.has("lite")) return (cachedTier = "lite");
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  const wide = window.matchMedia("(min-width: 1024px) and (pointer: fine)").matches;
  const strong = (nav.hardwareConcurrency ?? 8) > 4 && (nav.deviceMemory ?? 8) >= 4 && !nav.connection?.saveData;
  let webgl2 = false;
  try {
    const ctx = document.createElement("canvas").getContext("webgl2");
    webgl2 = !!ctx;
    ctx?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch { /* no WebGL */ }
  return (cachedTier = (wide && strong && webgl2) || q.has("3d") ? "3d" : "lite");
}
const noSubscribe = () => () => {};
function useTier(): Tier {
  return useSyncExternalStore(noSubscribe, detectTier, () => "pending");
}

// ─── Copy ────────────────────────────────────────────────────────────────────

function useFade(p: P, i: number) {
  const F = 0.03;
  const first = i === 0, last = i === SCENES - 1;
  const a = i * S, b = (i + 1) * S;
  const input = [first ? 0 : a - F * 0.2, first ? 0 : a + F * 0.8, last ? 1 : b - F, last ? 1 : b - F * 0.2];
  const opacity = useTransform(p, input, [first ? 1 : 0, 1, 1, last ? 1 : 0]);
  return {
    opacity,
    y: useTransform(p, input, [first ? 0 : 28, 0, 0, last ? 0 : -28]),
    visibility: useTransform(opacity, o => (o < 0.02 ? "hidden" : "visible")),
    pointerEvents: useTransform(opacity, o => (o > 0.6 ? "auto" : "none")),
  };
}

function SceneText({ p, i }: { p: P; i: number }) {
  const style = useFade(p, i);
  return (
    <motion.div style={style} className="absolute inset-0 flex flex-col justify-center">
      <Copy i={i} />
    </motion.div>
  );
}

function Copy({ i }: { i: number }) {
  const c = COPY[i];
  const tag = (
    <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-charcoal/50">
      <span className="text-forest">{String(i + 1).padStart(2, "0")}</span>
      <span className="mx-3 inline-block w-6 h-px align-middle bg-charcoal/25" />
      {c.tag}
    </p>
  );
  if (i === 0) {
    return (
      <div>
        {tag}
        <h1 className="mt-6 text-[2.6rem] leading-[1] sm:text-[3.6rem] lg:text-[4.4rem] xl:text-[5rem] font-semibold tracking-[-0.04em] text-charcoal text-balance">{c.title}</h1>
        <p className="mt-6 text-[1.05rem] sm:text-[1.15rem] text-charcoal/65 leading-relaxed max-w-[38ch]">{c.body}</p>
        <div className="mt-9 flex flex-wrap items-center gap-6">
          <Link href="/login" className="press-squash h-12 pl-6 pr-5 rounded-full bg-charcoal text-ivory text-[15px] font-medium inline-flex items-center gap-2.5 whitespace-nowrap hover:bg-forest-deep transition-colors">
            Get started <ArrowRight className="size-4" strokeWidth={1.75} />
          </Link>
          <a href="#pricing" className="text-[15px] font-medium text-charcoal underline decoration-charcoal/25 underline-offset-[6px] hover:decoration-charcoal whitespace-nowrap">
            See pricing
          </a>
        </div>
      </div>
    );
  }
  return (
    <div>
      {tag}
      <h2 className="mt-5 text-[2.1rem] sm:text-[2.8rem] lg:text-[3.4rem] xl:text-[3.8rem] font-semibold tracking-[-0.035em] leading-[1.02] text-charcoal text-balance">{c.title}</h2>
      <p className="mt-5 text-[1.02rem] sm:text-[1.1rem] text-charcoal/65 leading-relaxed max-w-[36ch]">{c.body}</p>
    </div>
  );
}

// ─── Order 47 rail: the same order, step by step ─────────────────────────────

const STEPS = [
  { scene: 1, label: "Billed", before: "Waiting", after: "₹65 by UPI", t: at(1, 0.65) },
  { scene: 2, label: "Tea master", before: "Queued", after: "Handed over", t: at(2, 0.7) },
  { scene: 3, label: "Token display", before: "Preparing", after: "Ready", t: at(3, 0.28) },
  { scene: 4, label: "Stock", before: "Recipe set", after: "Milk 240 ml out", t: at(4, 0.2) },
  { scene: 5, label: "Sales", before: "Not yet", after: "Counted", t: at(5, 0.3) },
];

function Step({ p, step }: { p: P; step: (typeof STEPS)[number] }) {
  const opacity = useTransform(p, [at(step.scene, -0.25), at(step.scene, -0.05)], [0.4, 1]);
  const done = useTransform(p, v => (v >= step.t ? 1 : 0));
  const value = useTransform(p, v => (v >= step.t ? step.after : step.before));
  return (
    <motion.li style={{ opacity }} className="min-w-0 list-none">
      <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-charcoal/55 flex items-center gap-2">
        <span className="relative size-2 rounded-full border border-forest">
          <motion.span style={{ opacity: done }} className="absolute inset-0 rounded-full bg-forest" />
        </span>
        {step.label}
      </p>
      <motion.p className="mt-1.5 text-[13px] font-medium text-charcoal truncate">{value}</motion.p>
    </motion.li>
  );
}

function OrderRail({ p }: { p: P }) {
  const progress = useTransform(p, [at(1, 0), at(5, 0.4)], [0, 1]);
  const show = useTransform(p, [at(0, 0.55), at(0, 0.85)], [0, 1]);
  return (
    <motion.div style={{ opacity: show }} className="hidden md:block absolute inset-x-0 bottom-0 z-10 pointer-events-none">
      <div className="mx-auto max-w-[1320px] px-8 pb-7">
        <div className="relative h-px bg-charcoal/12">
          <motion.div style={{ scaleX: progress }} className="absolute inset-0 origin-left bg-forest" />
        </div>
        <ol className="mt-4 grid grid-cols-[130px_repeat(5,minmax(0,1fr))] gap-6">
          <li className="list-none font-mono text-[10px] uppercase tracking-[0.2em] text-charcoal/55 leading-relaxed">Order 47<br /><span className="text-charcoal">2 chai, 1 coffee</span></li>
          {STEPS.map(s => <Step key={s.label} p={p} step={s} />)}
        </ol>
      </div>
    </motion.div>
  );
}

// ─── 2D devices (lite tier and reduced motion) ───────────────────────────────

/** Device visible from scene `from` up to scene `to`: rises in, lifts away */
function useFly(p: P, from: number, to: number) {
  const F = 0.035;
  const first = from === 0, last = to === SCENES;
  const a = from * S, b = to * S;
  const input = [first ? 0 : a - F * 0.4, first ? 0 : a + F * 0.6, last ? 1 : b - F, last ? 1 : b];
  return {
    opacity: useTransform(p, input, [first ? 1 : 0, 1, 1, last ? 1 : 0]),
    y: useTransform(p, input, [first ? 0 : 120, 0, 0, last ? 0 : -140]),
    rotateX: useTransform(p, input, [first ? 0 : 24, 0, 0, last ? 0 : -18]),
    scale: useTransform(p, input, [first ? 1 : 0.88, 1, 1, last ? 1 : 0.86]),
  };
}

function Devices({ p, only }: { p: P; only?: number }) {
  const counter = useFly(p, 0, 2);
  const station = useFly(p, 2, 3);
  const tv = useFly(p, 3, 4);
  const stock = useFly(p, 4, 5);
  const dash = useFly(p, 5, 6);
  const tilt = [0, at(0, 0.9)];
  const rX = useTransform(p, tilt, [14, 4]);
  const rY = useTransform(p, tilt, [-30, -14]);
  const rZ = useTransform(p, tilt, [-3, 0]);

  const animated = only === undefined;
  const show = (i: number) => animated || only === i;
  const cell = "absolute inset-0 flex items-center justify-center [transform-style:preserve-3d]";
  return (
    <>
      {show(1) && (
        <motion.div style={animated ? counter : undefined} className={cell}>
          <motion.div style={animated ? { rotateX: rX, rotateY: rY, rotateZ: rZ } : undefined}>
            <Phone><CounterScreen p={p} /></Phone>
          </motion.div>
        </motion.div>
      )}
      {animated && <FlyingTicket p={p} />}
      {show(2) && <motion.div style={animated ? station : undefined} className={cell}><Tablet><StationScreen p={p} /></Tablet></motion.div>}
      {show(3) && <motion.div style={animated ? tv : undefined} className={cell}><Tv><TvScreen p={p} /></Tv></motion.div>}
      {show(4) && <motion.div style={animated ? stock : undefined} className={cell}><Phone><StockScreen p={p} /></Phone></motion.div>}
      {show(5) && <motion.div style={animated ? dash : undefined} className={cell}><Laptop><DashboardScreen p={p} /></Laptop></motion.div>}
    </>
  );
}

/** Fixed design-size box, scaled to fit the column */
function Stage({ children }: { children: React.ReactNode }) {
  return (
    <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
      <div className="relative w-[700px] h-[560px] scale-[0.48] min-[400px]:scale-[0.54] sm:scale-[0.72] lg:scale-[0.8] xl:scale-[0.92] [perspective:1800px]">
        {children}
      </div>
    </div>
  );
}

// ─── Story ───────────────────────────────────────────────────────────────────

export function Story() {
  const reduce = useReducedMotion();
  return reduce ? <StaticStory /> : <AnimatedStory />;
}

function AnimatedStory() {
  const ref = useRef<HTMLDivElement>(null);
  const tier = useTier();
  const [ready, setReady] = useState(false);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const use3d = tier === "3d";

  return (
    <section ref={ref} id="how" className="relative h-[620vh]">
      <div className="sticky top-0 h-[100dvh] overflow-hidden">
        {use3d && (
          <div className={`absolute inset-0 z-0 isolate transition-opacity duration-700 ${ready ? "opacity-100" : "opacity-0"}`}>
            <StudioCanvas p={p} onReady={() => setReady(true)} />
          </div>
        )}
        <div className="relative z-10 mx-auto max-w-[1320px] h-full px-5 sm:px-8 pt-16 grid grid-rows-[minmax(0,1fr)_auto] lg:grid-rows-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center pointer-events-none">
          <div className="relative min-w-0 order-2 lg:order-1 h-[40dvh] lg:h-[480px] lg:-mt-10 pointer-events-auto">
            {COPY.map((_, i) => <SceneText key={i} p={p} i={i} />)}
          </div>
          <div className="relative min-w-0 order-1 lg:order-2 h-full">
            {!(use3d && ready) && <Stage><Devices p={p} /></Stage>}
          </div>
        </div>
        <OrderRail p={p} />
      </div>
    </section>
  );
}

// ─── Reduced motion: each scene stacked, in its finished state ───────────────

function StaticScene({ i }: { i: number }) {
  const p = useMotionValue(i === 0 ? 0 : at(i, 0.95));
  const device = i === 0 ? 1 : i;
  return (
    <div className="grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] items-center gap-6 py-14 border-t border-charcoal/10 first:border-t-0">
      <Copy i={i} />
      <div className="relative h-[300px] sm:h-[420px] lg:h-[540px] overflow-hidden">
        <Stage><Devices p={p} only={device} /></Stage>
      </div>
    </div>
  );
}

function StaticStory() {
  return (
    <section id="how" className="mx-auto max-w-[1320px] px-5 sm:px-8 pt-24">
      {COPY.map((_, i) => <StaticScene key={i} i={i} />)}
    </section>
  );
}
