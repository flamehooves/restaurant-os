"use client";

// The pinned scroll story, one per edition (words in story-content.ts, screens in
// device-screens.ts). One order travels through the product. Tea shop: token 47 is
// billed, made by the tea master, called on the TV, taken out of stock and counted.
// Restaurant: Table 4 orders, the kitchen cooks, the bill unlocks, the guest reviews.
//
// The opening scene is the hero: a real food photo, the phone and three cards from
// real screens. Then each device (phone, tablet, TV, phone, laptop) takes its turn.
// Scroll drives everything through MotionValues (no React state while scrolling); a
// light spring smooths the devices so they glide rather than tick with the wheel.
// prefers-reduced-motion gets every scene stacked, finished, no scrubbing.

import { useRef } from "react";
import Link from "next/link";
import { motion, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform, type MotionValue } from "motion/react";
import { ArrowRight, Check } from "lucide-react";
import { Phone, Tablet, Tv, Laptop } from "./devices";
import { FlyingTicket } from "./screens";
import { SCREENS } from "./device-screens";
import { HeroCallouts, HeroPhoto } from "./hero-scene";
import { COPY, HERO_POINTS, RAIL, TICKET, type Edition, type RailStep, type SceneCopy } from "./story-content";
import { S, SCENES, at } from "./timeline";

type P = MotionValue<number>;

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

function SceneText({ p, i, c, edition }: { p: P; i: number; c: SceneCopy; edition: Edition }) {
  const style = useFade(p, i);
  return (
    <motion.div style={style} className="absolute inset-0 flex flex-col justify-center">
      <Copy i={i} c={c} edition={edition} />
    </motion.div>
  );
}

function Copy({ i, c, edition }: { i: number; c: SceneCopy; edition: Edition }) {
  if (i === 0) {
    return (
      <div>
        <h1 className="text-[2.5rem] leading-[1.02] sm:text-[3.4rem] lg:text-[3.9rem] xl:text-[4.3rem] font-semibold tracking-[-0.04em] text-charcoal text-balance">{c.title}</h1>
        <p className="mt-5 text-[1.05rem] sm:text-[1.12rem] text-charcoal/60 leading-relaxed max-w-[40ch]">{c.body}</p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link href="/login" className="press-squash h-12 pl-6 pr-5 rounded-full bg-charcoal text-paper text-[15px] font-medium inline-flex items-center gap-2.5 whitespace-nowrap shadow-[0_10px_24px_-12px_rgb(18_20_24/0.6)] hover:bg-forest-deep transition-colors">
            Get started <ArrowRight className="size-4" strokeWidth={2} />
          </Link>
          <a href="#pricing" className="press-squash h-12 px-6 rounded-full bg-white text-charcoal text-[15px] font-medium inline-flex items-center ring-1 ring-charcoal/10 whitespace-nowrap hover:ring-charcoal/25 transition-shadow">
            See pricing
          </a>
        </div>
        <ul className="mt-8 hidden sm:flex flex-wrap gap-x-6 gap-y-2 text-[14px] text-charcoal/60">
          {HERO_POINTS[edition].map(t => (
            <li key={t} className="flex items-center gap-2"><Check className="size-4 text-forest" strokeWidth={2.25} />{t}</li>
          ))}
        </ul>
      </div>
    );
  }
  return (
    <div>
      <h2 className="text-[2rem] sm:text-[2.6rem] lg:text-[3.1rem] xl:text-[3.4rem] font-semibold tracking-[-0.035em] leading-[1.04] text-charcoal text-balance">{c.title}</h2>
      <p className="mt-5 text-[1.02rem] sm:text-[1.1rem] text-charcoal/60 leading-relaxed max-w-[38ch]">{c.body}</p>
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
      <p className="text-[12px] text-charcoal/50 flex items-center gap-2">
        <span className="relative grid place-items-center size-4 rounded-full ring-1 ring-charcoal/20 bg-white">
          <motion.span style={{ opacity: done }} className="absolute inset-0 grid place-items-center rounded-full bg-forest text-paper">
            <Check className="size-2.5" strokeWidth={3} />
          </motion.span>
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
      <div className="mx-auto max-w-[1320px] px-8 pb-6">
        <div className="rounded-[22px] bg-white/75 backdrop-blur-xl ring-1 ring-charcoal/[0.07] shadow-[0_20px_40px_-28px_rgb(18_20_24/0.35)] px-6 pt-4 pb-4">
        <div className="relative h-[3px] rounded-full bg-charcoal/[0.07] overflow-hidden">
          <motion.div style={{ scaleX: progress }} className="absolute inset-0 origin-left rounded-full bg-forest" />
        </div>
        <ol className="mt-3.5 grid grid-cols-[130px_repeat(5,minmax(0,1fr))] gap-6">
          <li className="list-none text-[12px] text-charcoal/50 leading-relaxed"><span className="font-semibold text-charcoal">{rail.title}</span><br />{rail.sub}</li>
          {rail.steps.map(s => <Step key={s.label} p={p} step={s} />)}
        </ol>
        </div>
      </div>
    </motion.div>
  );
}

// ─── Devices ───────────────────────────────────────────────────────────────────────────────────────────────

/** Device visible from scene `from` up to scene `to`: rises in, lifts away */
function useFly(p: P, from: number, to: number) {
  const F = 0.035;
  const first = from === 0, last = to === SCENES;
  const a = from * S, b = to * S;
  const input = [first ? 0 : a - F * 0.4, first ? 0 : a + F * 0.6, last ? 1 : b - F, last ? 1 : b];
  return {
    opacity: useTransform(p, input, [first ? 1 : 0, 1, 1, last ? 1 : 0]),
    y: useTransform(p, input, [first ? 0 : 110, 0, 0, last ? 0 : -120]),
    rotateX: useTransform(p, input, [first ? 0 : 12, 0, 0, last ? 0 : -8]),
    scale: useTransform(p, input, [first ? 1 : 0.92, 1, 1, last ? 1 : 0.92]),
  };
}

function Devices({ p, only, edition }: { p: P; only?: number; edition: Edition }) {
  const Sc = SCREENS[edition];
  const counter = useFly(p, 0, 2);
  const station = useFly(p, 2, 3);
  const tv = useFly(p, 3, 4);
  const stock = useFly(p, 4, 5);
  const dash = useFly(p, 5, 6);
  // Opening pose: leaning on the photo, a little to the left; it straightens as you scroll
  const tilt = [0, at(0, 0.9)];
  const rX = useTransform(p, tilt, [6, 0]);
  const rY = useTransform(p, tilt, [-12, 0]);
  const rZ = useTransform(p, tilt, [-4, 0]);
  const tx = useTransform(p, tilt, [-70, 0]);

  const animated = only === undefined;
  const show = (i: number) => animated || only === i || (i === 1 && only === 0);
  const hero = animated || only === 0;
  const cell = "absolute inset-0 flex items-center justify-center [transform-style:preserve-3d]";
  return (
    <>
      {hero && <HeroPhoto p={p} edition={edition} />}
      {show(1) && (
        <motion.div style={animated ? counter : undefined} className={cell}>
          <motion.div style={animated ? { rotateX: rX, rotateY: rY, rotateZ: rZ, x: tx } : only === 0 ? { rotateZ: -4, x: -70 } : undefined}>
            <Phone><Sc.phone p={p} /></Phone>
          </motion.div>
        </motion.div>
      )}
      {animated && <FlyingTicket p={p} ticket={TICKET[edition]} />}
      {show(2) && <motion.div style={animated ? station : undefined} className={cell}><Tablet><Sc.tablet p={p} /></Tablet></motion.div>}
      {show(3) && <motion.div style={animated ? tv : undefined} className={cell}><Tv><Sc.tv p={p} /></Tv></motion.div>}
      {show(4) && <motion.div style={animated ? stock : undefined} className={cell}><Phone><Sc.phone2 p={p} /></Phone></motion.div>}
      {show(5) && <motion.div style={animated ? dash : undefined} className={cell}><Laptop><Sc.laptop p={p} /></Laptop></motion.div>}
      {hero && <HeroCallouts p={p} edition={edition} />}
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
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const smooth = useSpring(p, { stiffness: 170, damping: 32, mass: 0.35, restDelta: 0.0005 });

  return (
    <section ref={ref} id="how" className="relative h-[620vh]">
      <div className="sticky top-0 h-[100dvh] overflow-hidden">
        <div className="relative z-10 mx-auto max-w-[1320px] h-full px-5 sm:px-8 pt-16 grid grid-rows-[minmax(0,1fr)_auto] lg:grid-rows-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center pointer-events-none">
          <div className="relative min-w-0 order-2 lg:order-1 h-[42dvh] lg:h-[480px] lg:-mt-10 pointer-events-auto">
            {COPY[edition].map((c, i) => <SceneText key={i} p={p} i={i} c={c} edition={edition} />)}
          </div>
          <div className="relative min-w-0 order-1 lg:order-2 h-full">
            <Stage><Devices p={smooth} edition={edition} /></Stage>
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
  return (
    <div className="grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] items-center gap-6 py-14 border-t border-charcoal/10 first:border-t-0">
      <Copy i={i} c={c} edition={edition} />
      <div className="relative h-[300px] sm:h-[420px] lg:h-[540px] overflow-hidden">
        <Stage><Devices p={p} only={i} edition={edition} /></Stage>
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
