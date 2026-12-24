"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/**
 * Progress bar whose fill moves on a spring and leans (skewX) in proportion to
 * how fast it is moving — "velocity tilt". It settles flat when it stops.
 * Respects prefers-reduced-motion (jumps straight to the value).
 */
export function VelocityBar({
  value, max = 100, className, fillClassName, fillStyle, ariaLabel,
}: {
  value: number;
  max?: number;
  className?: string;
  fillClassName?: string;
  fillStyle?: React.CSSProperties;
  ariaLabel?: string;
}) {
  const fillRef = useRef<HTMLDivElement>(null);
  const state = useRef({ x: 0, v: 0, raf: 0, mounted: false });
  const target = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;

  useEffect(() => {
    const el = fillRef.current;
    if (!el) return;
    const s = state.current;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduce) {
      s.x = target; s.v = 0;
      el.style.width = `${target}%`;
      el.style.transform = "none";
      return;
    }

    cancelAnimationFrame(s.raf);
    let last = performance.now();
    const STIFF = 170, DAMP = 22;          // spring constants (per second)
    const TILT = 0.06, MAX_TILT = 10;      // degrees of lean per %/s, capped

    const step = (t: number) => {
      const dt = Math.min(0.032, (t - last) / 1000);
      last = t;
      const force = STIFF * (target - s.x) - DAMP * s.v;
      s.v += force * dt;
      s.x += s.v * dt;
      const skew = Math.max(-MAX_TILT, Math.min(MAX_TILT, -s.v * TILT));
      el.style.width = `${Math.max(0, s.x)}%`;
      el.style.transform = `skewX(${skew.toFixed(2)}deg)`;
      if (Math.abs(target - s.x) > 0.05 || Math.abs(s.v) > 0.5) {
        s.raf = requestAnimationFrame(step);
      } else {
        s.x = target; s.v = 0;
        el.style.width = `${target}%`;
        el.style.transform = "skewX(0deg)";
      }
    };
    s.raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(s.raf);
  }, [target]);

  return (
    <div
      role="progressbar"
      aria-label={ariaLabel}
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={max}
      className={cn("h-1.5 w-full rounded-full bg-muted overflow-hidden", className)}
    >
      <div
        ref={fillRef}
        className={cn("h-full rounded-full origin-left will-change-[width,transform]", fillClassName)}
        style={{ width: 0, ...fillStyle }}
      />
    </div>
  );
}
