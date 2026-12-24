"use client";

import { useCallback, useEffect, useState, type RefObject } from "react";

/** Wall clock in ms, ticking every `ms`. null until mounted (keeps SSR/hydration pure). */
export function useNow(ms = 1000) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, ms);
    return () => { clearTimeout(first); clearInterval(id); };
  }, [ms]);
  return now;
}

/** true while the pointer/keyboard has been used within the last `ms` */
export function useActivity(ms = 3000) {
  const [active, setActive] = useState(true);
  useEffect(() => {
    let timer = setTimeout(() => setActive(false), ms);
    const poke = () => {
      setActive(true);
      clearTimeout(timer);
      timer = setTimeout(() => setActive(false), ms);
    };
    const events = ["mousemove", "pointerdown", "keydown", "touchstart", "wheel"] as const;
    events.forEach(e => window.addEventListener(e, poke, { passive: true }));
    return () => {
      clearTimeout(timer);
      events.forEach(e => window.removeEventListener(e, poke));
    };
  }, [ms]);
  return active;
}

/** True fullscreen for the given element (the "Expand" switch) */
export function useFullscreen(ref: RefObject<HTMLElement | null>) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [supported, setSupported] = useState(true);

  useEffect(() => {
    const onChange = () => setIsFullscreen(document.fullscreenElement != null);
    document.addEventListener("fullscreenchange", onChange);
    const t = setTimeout(() => setSupported(typeof document.documentElement.requestFullscreen === "function"), 0);
    return () => { document.removeEventListener("fullscreenchange", onChange); clearTimeout(t); };
  }, []);

  const toggle = useCallback(async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await (ref.current ?? document.documentElement).requestFullscreen({ navigationUI: "hide" });
    } catch {
      /* user agent refused (iframe / iOS Safari) — stay windowed */
    }
  }, [ref]);

  return { isFullscreen, supported, toggle };
}

// ─── Chime ────────────────────────────────────────────────────────────────────
let audioCtx: AudioContext | null = null;

function getAudio() {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  audioCtx ??= new Ctor();
  return audioCtx;
}

/** Call from a click so the browser lets audio play later */
export function unlockChime() {
  const ctx = getAudio();
  if (ctx?.state === "suspended") void ctx.resume();
}

/** Short two-note "ding-dong" via Web Audio (no asset files) */
export function playChime() {
  const ctx = getAudio();
  if (!ctx) return;
  if (ctx.state === "suspended") void ctx.resume();
  const t0 = ctx.currentTime + 0.02;
  const notes: [number, number][] = [[880, 0], [659.25, 0.22]];
  for (const [freq, at] of notes) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t0 + at);
    gain.gain.exponentialRampToValueAtTime(0.35, t0 + at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + at + 0.6);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0 + at);
    osc.stop(t0 + at + 0.65);
  }
}
