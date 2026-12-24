"use client";

// The pinned scroll story: the hero phone straightens, bills two teas, the ticket
// flies to the tea master, then the device becomes a TV, a stock screen and a laptop.
// Scroll position drives everything through MotionValues (no React state while scrolling).
// Reduced motion: the same scenes, stacked and static.

import { useRef } from "react";
import Link from "next/link";
import { motion, useMotionValue, useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";
import { ArrowRight } from "lucide-react";
import { Phone, Tablet, Tv, Laptop } from "./devices";
import { CounterScreen, DashboardScreen, FlyingTicket, StationScreen, StockScreen, TvScreen } from "./screens";
import { S, SCENES, at } from "./timeline";

type P = MotionValue<number>;

const COPY: { title: string; body: string }[] = [
  { title: "Run the counter, not the chaos.", body: "Billing, kitchen screens, token display and stock for tea shops and restaurants. Works on the phone you already have." },
  { title: "Two teas. One tap.", body: "The cashier taps the items, takes cash or UPI, and the order gets a token number." },
  { title: "The tea master already knows.", body: "Orders reach the station screen the moment they are billed. Make it, tap Done, hand it over." },
  { title: "Token 47, please collect.", body: "A TV by the counter shows what is being made and what is ready. Six themes to suit your shop." },
  { title: "Milk counts itself.", body: "Set a recipe once. Every sale takes milk, tea powder and sugar out of stock, and warns you before you run out." },
  { title: "Your day, at a glance.", body: "Sales, best sellers and busy hours on any phone or laptop, updated with every bill." },
];

/** Device visible from scene `from` up to scene `to`: rises in, flies up and away */
function useFly(p: P, from: number, to: number) {
  const F = 0.035;
  const first = from === 0, last = to === SCENES;
  const a = from * S, b = to * S;
  const input = [first ? 0 : a - F * 0.4, first ? 0 : a + F * 0.6, last ? 1 : b - F, last ? 1 : b];
  return {
    opacity: useTransform(p, input, [first ? 1 : 0, 1, 1, last ? 1 : 0]),
    y: useTransform(p, input, [first ? 0 : 150, 0, 0, last ? 0 : -170]),
    rotateX: useTransform(p, input, [first ? 0 : 30, 0, 0, last ? 0 : -22]),
    scale: useTransform(p, input, [first ? 1 : 0.84, 1, 1, last ? 1 : 0.8]),
  };
}

function useFade(p: P, i: number) {
  const F = 0.03;
  const first = i === 0, last = i === SCENES - 1;
  const a = i * S, b = (i + 1) * S;
  const input = [first ? 0 : a - F * 0.2, first ? 0 : a + F * 0.8, last ? 1 : b - F, last ? 1 : b - F * 0.2];
  const opacity = useTransform(p, input, [first ? 1 : 0, 1, 1, last ? 1 : 0]);
  return {
    opacity,
    y: useTransform(p, input, [first ? 0 : 36, 0, 0, last ? 0 : -36]),
    visibility: useTransform(opacity, o => (o < 0.02 ? "hidden" : "visible")),
    pointerEvents: useTransform(opacity, o => (o > 0.6 ? "auto" : "none")),
  };
}

function SceneText({ p, i }: { p: P; i: number }) {
  const style = useFade(p, i);
  return (
    <motion.div style={style} className="absolute inset-0 flex flex-col justify-center lg:pr-6">
      <Copy i={i} />
    </motion.div>
  );
}

function Copy({ i }: { i: number }) {
  const c = COPY[i];
  if (i === 0) {
    return (
      <div>
        <h1 className="text-[2.5rem] leading-[1.02] sm:text-5xl lg:text-6xl font-bold tracking-tighter text-balance">{c.title}</h1>
        <p className="mt-4 sm:mt-5 text-base sm:text-lg text-muted-foreground leading-relaxed max-w-[42ch]">{c.body}</p>
        <div className="mt-6 sm:mt-8 flex flex-wrap gap-3">
          <Link href="/login" className="press-squash h-11 px-5 rounded-full bg-foreground text-background text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap hover:opacity-90">
            Get started <ArrowRight className="size-4" />
          </Link>
          <a href="#pricing" className="press-squash h-11 px-5 rounded-full border text-sm font-semibold inline-flex items-center whitespace-nowrap hover:bg-muted">
            See pricing
          </a>
        </div>
      </div>
    );
  }
  return (
    <div>
      <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tighter leading-[1.05] text-balance">{c.title}</h2>
      <p className="mt-3 sm:mt-4 text-base sm:text-lg text-muted-foreground leading-relaxed max-w-[40ch]">{c.body}</p>
    </div>
  );
}

/** All devices for one progress value. Shared by the animated and static versions. */
function Devices({ p, only }: { p: P; only?: number }) {
  const counter = useFly(p, 0, 2);
  const station = useFly(p, 2, 3);
  const tv = useFly(p, 3, 4);
  const stock = useFly(p, 4, 5);
  const dash = useFly(p, 5, 6);
  // Hero tilt: the counter phone lies back in 3D and straightens up as you start scrolling
  const tilt = [0, at(0, 0.9)];
  const rX = useTransform(p, tilt, [24, 0]);
  const rY = useTransform(p, tilt, [-26, 0]);
  const rZ = useTransform(p, tilt, [-7, 0]);
  const tx = useTransform(p, tilt, [40, 0]);

  const show = (i: number) => only === undefined || only === i;
  const cell = "absolute inset-0 flex items-center justify-center [transform-style:preserve-3d]";
  return (
    <>
      {show(1) && (
        <motion.div style={only === undefined ? counter : undefined} className={cell}>
          <motion.div style={only === undefined ? { rotateX: rX, rotateY: rY, rotateZ: rZ, x: tx } : undefined}>
            <Phone><CounterScreen p={p} /></Phone>
          </motion.div>
        </motion.div>
      )}
      {only === undefined && <FlyingTicket p={p} />}
      {show(2) && <motion.div style={only === undefined ? station : undefined} className={cell}><Tablet><StationScreen p={p} /></Tablet></motion.div>}
      {show(3) && <motion.div style={only === undefined ? tv : undefined} className={cell}><Tv><TvScreen p={p} /></Tv></motion.div>}
      {show(4) && <motion.div style={only === undefined ? stock : undefined} className={cell}><Phone><StockScreen p={p} /></Phone></motion.div>}
      {show(5) && <motion.div style={only === undefined ? dash : undefined} className={cell}><Laptop><DashboardScreen p={p} /></Laptop></motion.div>}
    </>
  );
}

/** Fixed design-size box, scaled to fit the column */
function Stage({ children }: { children: React.ReactNode }) {
  // Absolutely centred so its 700px design width never widens the layout
  return (
    <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
      <div className="relative w-[700px] h-[560px] scale-[0.48] min-[400px]:scale-[0.54] sm:scale-[0.72] lg:scale-[0.8] xl:scale-[0.95] [perspective:1800px]">
        {children}
      </div>
    </div>
  );
}

export function Story() {
  const reduce = useReducedMotion();
  return reduce ? <StaticStory /> : <AnimatedStory />;
}

function AnimatedStory() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const discScale = useTransform(p, [0, 1], [0.9, 1.3]);
  const discY = useTransform(p, [0, 1], [0, -60]);

  return (
    <section ref={ref} id="how" className="relative h-[620vh]">
      <div className="sticky top-0 h-[100dvh] overflow-hidden">
        <div className="mx-auto max-w-7xl h-full px-5 sm:px-8 pt-16 grid grid-rows-[minmax(0,1fr)_auto] lg:grid-rows-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center">
          <div className="relative min-w-0 order-2 lg:order-1 h-[40dvh] lg:h-[460px]">
            {COPY.map((_, i) => <SceneText key={i} p={p} i={i} />)}
          </div>
          <div className="relative min-w-0 order-1 lg:order-2 h-full flex items-center justify-center">
            <motion.div style={{ scale: discScale, y: discY }} aria-hidden
              className="absolute size-[min(560px,80vw)] rounded-full bg-emerald-500/[0.07] dark:bg-emerald-400/[0.06]" />
            <Stage><Devices p={p} /></Stage>
          </div>
        </div>
      </div>
    </section>
  );
}

// ─── Reduced motion: each scene stacked, in its finished state ───────────────

function StaticScene({ i }: { i: number }) {
  const p = useMotionValue(i === 0 ? 0 : at(i, 0.95));
  const device = i === 0 ? 1 : i;
  return (
    <div className="grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] items-center gap-4 py-10">
      <Copy i={i} />
      <div className="relative h-[300px] sm:h-[420px] lg:h-[540px] overflow-hidden">
        <Stage><Devices p={p} only={device} /></Stage>
      </div>
    </div>
  );
}

function StaticStory() {
  return (
    <section id="how" className="mx-auto max-w-7xl px-5 sm:px-8 pt-20">
      {COPY.map((_, i) => <StaticScene key={i} i={i} />)}
    </section>
  );
}
