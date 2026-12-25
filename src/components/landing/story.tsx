"use client";

// The pinned scroll story, one per edition (words in story-content.ts, screens in
// device-screens.ts). One order travels through the product. Tea shop: token 47 is
// billed, made by the tea master, called on the TV, taken out of stock and counted.
// Restaurant: Table 4 orders, the kitchen cooks, the bill unlocks, the guest reviews.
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
import { FlyingTicket } from "./screens";
import { SCREENS } from "./device-screens";
import { COPY, RAIL, TICKET, type Edition, type RailStep, type SceneCopy } from "./story-content";
import { S, SCENES, at } from "./timeline";

const StudioCanvas = dynamic(() => import("./three/studio"), { ssr: false });

type P = MotionValue<number>;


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

function SceneText({ p, i, c }: { p: P; i: number; c: SceneCopy }) {
  const style = useFade(p, i);
  return (
    <motion.div style={style} className="absolute inset-0 flex flex-col justify-center">
      <Copy i={i} c={c} />
    </motion.div>
  );
}

function Copy({ i, c }: { i: number; c: SceneCopy }) {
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


function Step({ p, step }: { p: P; step: RailStep }) {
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

function OrderRail({ p, edition }: { p: P; edition: Edition }) {
  const rail = RAIL[edition];
  const progress = useTransform(p, [at(1, 0), at(5, 0.4)], [0, 1]);
  const show = useTransform(p, [at(0, 0.55), at(0, 0.85)], [0, 1]);
  return (
    <motion.div style={{ opacity: show }} className="hidden md:block absolute inset-x-0 bottom-0 z-10 pointer-events-none">
      <div className="mx-auto max-w-[1320px] px-8 pb-7">
        <div className="relative h-px bg-charcoal/12">
          <motion.div style={{ scaleX: progress }} className="absolute inset-0 origin-left bg-forest" />
        </div>
        <ol className="mt-4 grid grid-cols-[130px_repeat(5,minmax(0,1fr))] gap-6">
          <li className="list-none font-mono text-[10px] uppercase tracking-[0.2em] text-charcoal/55 leading-relaxed">{rail.title}<br /><span className="text-charcoal">{rail.sub}</span></li>
          {rail.steps.map(s => <Step key={s.label} p={p} step={s} />)}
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

function Devices({ p, only, edition }: { p: P; only?: number; edition: Edition }) {
  const Sc = SCREENS[edition];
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
            <Phone><Sc.phone p={p} /></Phone>
          </motion.div>
        </motion.div>
      )}
      {animated && <FlyingTicket p={p} ticket={TICKET[edition]} />}
      {show(2) && <motion.div style={animated ? station : undefined} className={cell}><Tablet><Sc.tablet p={p} /></Tablet></motion.div>}
      {show(3) && <motion.div style={animated ? tv : undefined} className={cell}><Tv><Sc.tv p={p} /></Tv></motion.div>}
      {show(4) && <motion.div style={animated ? stock : undefined} className={cell}><Phone><Sc.phone2 p={p} /></Phone></motion.div>}
      {show(5) && <motion.div style={animated ? dash : undefined} className={cell}><Laptop><Sc.laptop p={p} /></Laptop></motion.div>}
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

export function Story({ edition }: { edition: Edition }) {
  const reduce = useReducedMotion();
  return reduce ? <StaticStory edition={edition} /> : <AnimatedStory edition={edition} />;
}

function AnimatedStory({ edition }: { edition: Edition }) {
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
            <StudioCanvas p={p} edition={edition} onReady={() => setReady(true)} />
          </div>
        )}
        <div className="relative z-10 mx-auto max-w-[1320px] h-full px-5 sm:px-8 pt-16 grid grid-rows-[minmax(0,1fr)_auto] lg:grid-rows-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center pointer-events-none">
          <div className="relative min-w-0 order-2 lg:order-1 h-[40dvh] lg:h-[480px] lg:-mt-10 pointer-events-auto">
            {COPY[edition].map((c, i) => <SceneText key={i} p={p} i={i} c={c} />)}
          </div>
          <div className="relative min-w-0 order-1 lg:order-2 h-full">
            {!(use3d && ready) && <Stage><Devices p={p} edition={edition} /></Stage>}
          </div>
        </div>
        <OrderRail p={p} edition={edition} />
      </div>
    </section>
  );
}

// ─── Reduced motion: each scene stacked, in its finished state ───────────────

function StaticScene({ i, c, edition }: { i: number; c: SceneCopy; edition: Edition }) {
  const p = useMotionValue(i === 0 ? 0 : at(i, 0.95));
  const device = i === 0 ? 1 : i;
  return (
    <div className="grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] items-center gap-6 py-14 border-t border-charcoal/10 first:border-t-0">
      <Copy i={i} c={c} />
      <div className="relative h-[300px] sm:h-[420px] lg:h-[540px] overflow-hidden">
        <Stage><Devices p={p} only={device} edition={edition} /></Stage>
      </div>
    </div>
  );
}

function StaticStory({ edition }: { edition: Edition }) {
  return (
    <section id="how" className="mx-auto max-w-[1320px] px-5 sm:px-8 pt-24">
      {COPY[edition].map((c, i) => <StaticScene key={i} i={i} c={c} edition={edition} />)}
    </section>
  );
}
