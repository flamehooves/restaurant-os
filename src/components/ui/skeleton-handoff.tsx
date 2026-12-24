"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Skeleton handoff for loading delays.
 * - Fast loads (< `delay` ms) never flash a skeleton.
 * - Once a skeleton is shown it stays at least `minVisible` ms, so it doesn't blink.
 * - The real content then takes over with a soft rise/fade (`.handoff-in`).
 */
export function useSkeletonHandoff(loading: boolean, delay = 180, minVisible = 420) {
  const [phase, setPhase] = useState<"idle" | "skeleton" | "content">(loading ? "idle" : "content");
  const [shownAt, setShownAt] = useState(0);

  useEffect(() => {
    if (loading) {
      const t = setTimeout(() => { setPhase("skeleton"); setShownAt(performance.now()); }, delay);
      return () => clearTimeout(t);
    }
    // Done loading: honour the minimum skeleton time, then hand off
    const wait = phase === "skeleton" ? Math.max(0, minVisible - (performance.now() - shownAt)) : 0;
    const t = setTimeout(() => setPhase("content"), wait);
    return () => clearTimeout(t);
    // phase/shownAt intentionally read at the moment loading flips
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, delay, minVisible]);

  return phase;
}

export function SkeletonHandoff({
  loading, skeleton, children, className, delay, minVisible,
}: {
  loading: boolean;
  skeleton: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  delay?: number;
  minVisible?: number;
}) {
  const phase = useSkeletonHandoff(loading, delay, minVisible);
  if (phase === "idle") return <div className={className} aria-busy="true" />;
  if (phase === "skeleton") return <div className={className} aria-busy="true">{skeleton}</div>;
  return <div className={cn("handoff-in", className)}>{children}</div>;
}
