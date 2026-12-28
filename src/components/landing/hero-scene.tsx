"use client";

// What sits around the phone in the opening scene: a real food photo behind it and
// three cards taken from real Restos screens (paid at the counter, ready on the TV,
// low on stock). They float gently, and slide away as the story scrolls on.

import { memo } from "react";
import Image from "next/image";
import { motion, useReducedMotion, useTransform, type MotionValue } from "motion/react";
import { AlertTriangle, CheckCheck, IndianRupee, Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { CALLOUTS, HERO_PHOTO, type Callout, type Edition } from "./story-content";
import { at } from "./timeline";

const ICON = { paid: IndianRupee, ready: CheckCheck, low: AlertTriangle, review: Star } as const;
const TONE = {
  paid: "bg-forest text-paper",
  ready: "bg-forest text-paper",
  review: "bg-charcoal text-paper",
  low: "bg-red-600 text-white",
} as const;

// Design-box positions (the stage is 700 x 560)
const SPOTS = [
  "left-[-10px] top-[70px]",
  "left-[470px] top-[318px]",
  "left-[10px] top-[388px]",
];

const CalloutCard = memo(function CalloutCard({ c, i, still }: { c: Callout; i: number; still: boolean }) {
  const Icon = ICON[c.kind];
  return (
    <motion.div
      initial={still ? false : { opacity: 0, y: 18, scale: 0.92 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 210, damping: 18, delay: 0.5 + i * 0.35 }}
      className={cn("absolute w-[250px]", SPOTS[i])}
    >
      <motion.div
        animate={still ? undefined : { y: [0, -7, 0] }}
        transition={{ duration: 5 + i * 0.8, repeat: Infinity, ease: "easeInOut", delay: i * 0.6 }}
        className="flex gap-3 rounded-[20px] border border-white/70 bg-white/80 p-3.5 pr-4 backdrop-blur-xl shadow-[0_24px_40px_-22px_rgb(18_20_24/0.45),inset_0_1px_0_rgb(255_255_255/0.9)]"
      >
        <span className={cn("grid size-9 shrink-0 place-items-center rounded-[11px]", TONE[c.kind])}>
          <Icon className="size-[18px]" strokeWidth={2} />
        </span>
        <span className="min-w-0">
          <span className="block text-[14px] font-semibold leading-snug tracking-[-0.01em] text-charcoal">{c.title}</span>
          <span className="mt-0.5 block text-[12px] leading-snug text-charcoal/60">{c.body}</span>
        </span>
      </motion.div>
    </motion.div>
  );
});

/** Photo behind the phone */
export function HeroPhoto({ p, edition }: { p: MotionValue<number>; edition: Edition }) {
  const photo = HERO_PHOTO[edition];
  const out = [at(0, 0.35), at(0, 0.95)];
  const opacity = useTransform(p, out, [1, 0]);
  const x = useTransform(p, out, [0, 90]);
  const scale = useTransform(p, out, [1, 0.92]);
  const y = useTransform(p, [0, at(0, 0.95)], [0, -40]);
  return (
    <motion.div style={{ opacity, x, y, scale }} className="absolute left-[300px] top-[34px] h-[480px] w-[380px] rotate-[3deg]">
      <div className="relative h-full w-full overflow-hidden rounded-[34px] shadow-[0_50px_70px_-40px_rgb(18_20_24/0.5)]">
        <Image src={photo.src} alt={photo.alt} fill sizes="380px" className="object-cover" priority />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_55%,rgb(18_20_24/0.35))]" />
      </div>
    </motion.div>
  );
}

/** Floating cards beside the phone */
export function HeroCallouts({ p, edition }: { p: MotionValue<number>; edition: Edition }) {
  const still = !!useReducedMotion();
  const opacity = useTransform(p, [at(0, 0.25), at(0, 0.7)], [1, 0]);
  const y = useTransform(p, [0, at(0, 0.7)], [0, -70]);
  return (
    <motion.div style={{ opacity, y }} className="absolute inset-0 z-20 hidden sm:block pointer-events-none">
      {CALLOUTS[edition].map((c, i) => <CalloutCard key={c.title} c={c} i={i} still={still} />)}
    </motion.div>
  );
}
