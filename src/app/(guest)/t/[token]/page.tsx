"use client";

// Token tracker: the customer scans the slip (or opens the WhatsApp link) and this page
// beeps, vibrates and shows READY when the order is done. Data: qr_my_orders([token]) (migrations 022/023).
import { use, useCallback, useEffect, useRef, useState } from "react";
import { BellRing, Check, ChefHat, ClipboardList, Volume2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";

interface Track {
  order_number: string;
  token_number: number | null;
  restaurant: string | null;
  outlet: string;
  table: string | null;
  kitchen_status: "new" | "preparing" | "ready" | "served" | "cancelled" | null;
  done_action: "ready" | "served";
  tab_status: "open" | "paid" | "cancelled";
  items: { name: string; quantity: number; notes: string | null; ready: boolean; void: boolean }[];
}

type Phase = "received" | "making" | "ready" | "collected" | "cancelled";

function phaseOf(t: Track): Phase {
  if (t.kitchen_status === "cancelled" || t.tab_status === "cancelled") return "cancelled";
  if (t.kitchen_status === "ready") return "ready";
  // Tea shops mark an order "served" when the tea master is done: it is waiting at the counter
  if (t.kitchen_status === "served") return t.done_action === "served" ? "ready" : "collected";
  if (t.kitchen_status === "preparing") return "making";
  return "received";
}

let audio: AudioContext | null = null;
function beep(times = 3) {
  if (!audio) return;
  const start = audio.currentTime + 0.05;
  for (let i = 0; i < times; i++) {
    for (const [off, f] of [[0, 880], [0.18, 1175]] as const) {
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = "sine"; o.frequency.value = f;
      const t0 = start + i * 0.9 + off;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.5, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);
      o.connect(g).connect(audio.destination);
      o.start(t0); o.stop(t0 + 0.18);
    }
  }
}

export default function TokenTracker({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const [track, setTrack] = useState<Track | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "missing">("loading");
  const [armed, setArmed] = useState(false);
  const prev = useRef<Phase | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await createClient().rpc("qr_my_orders", { p_tokens: [token] });
    const row = !error && Array.isArray(data) ? (data[0] as Track | undefined) : undefined;
    if (!row) { setState(s => (s === "ok" ? s : "missing")); return; }
    setTrack(row);
    setState("ok");
  }, [token]);

  const phase = track ? phaseOf(track) : null;
  const done = phase === "ready" || phase === "collected" || phase === "cancelled";

  // Poll while it is still being made, only while the page is visible
  useEffect(() => {
    const tick = () => { if (document.visibilityState === "visible") void load(); };
    tick();
    if (done) return;
    const id = window.setInterval(tick, 5000);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", tick); };
  }, [load, done]);

  // The moment it turns ready: beep, vibrate, notify
  useEffect(() => {
    if (!phase || !track) return;
    const was = prev.current;
    prev.current = phase;
    if (phase !== "ready" || was === null || was === "ready") return;
    const no = track.token_number ?? track.order_number.replace(/^#/, "");
    beep(3);
    navigator.vibrate?.([400, 150, 400, 150, 800]);
    if ("Notification" in window && Notification.permission === "granted" && document.visibilityState !== "visible") {
      try { new Notification(`Token ${no} is ready`, { body: `Collect it at ${track.restaurant ?? track.outlet}`, tag: token }); } catch { /* some phones only allow this from an installed app */ }
    }
  }, [phase, track, token]);

  useEffect(() => {
    if (!track) return;
    const no = track.token_number ?? track.order_number.replace(/^#/, "");
    document.title = phase === "ready" ? `READY · Token ${no}` : `Token ${no} · ${track.restaurant ?? "Restos"}`;
  }, [phase, track]);

  async function arm() {
    try {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctx) { audio ??= new Ctx(); await audio.resume(); beep(1); }
    } catch { /* no sound on this phone */ }
    if ("Notification" in window && Notification.permission === "default") {
      try { await Notification.requestPermission(); } catch { /* ignore */ }
    }
    try { await (navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<unknown> } }).wakeLock?.request("screen"); } catch { /* ignore */ }
    setArmed(true);
  }

  if (state === "loading") {
    return <main id="main" className="min-h-dvh bg-neutral-100 flex items-center justify-center" aria-busy="true"><span className="size-8 rounded-full border-2 border-neutral-300 border-t-neutral-800 animate-spin" /><span className="sr-only">Loading your token</span></main>;
  }
  if (state === "missing" || !track || !phase) {
    return (
      <main id="main" className="min-h-dvh bg-neutral-100 flex items-center justify-center p-6 text-center">
        <div className="max-w-xs">
          <h1 className="text-[20px] font-bold">This token link has expired</h1>
          <p className="mt-2 text-[14px] text-neutral-600">Links work for 30 days. Please check your token number at the counter.</p>
        </div>
      </main>
    );
  }

  const no = track.token_number ?? track.order_number.replace(/^#/, "");
  const place = track.restaurant ?? track.outlet;
  const ready = phase === "ready";
  const steps: { key: Phase; label: string; icon: typeof Check }[] = [
    { key: "received", label: "Received", icon: ClipboardList },
    { key: "making", label: "Being made", icon: ChefHat },
    { key: "ready", label: "Ready", icon: BellRing },
  ];
  const idx = phase === "collected" ? 3 : steps.findIndex(s => s.key === phase);
  const items = track.items.filter(i => !i.void);

  return (
    <main id="main" className={cn("min-h-dvh transition-colors duration-500", ready ? "bg-emerald-700 text-white" : "bg-neutral-100 text-neutral-900")}>
      <div className="mx-auto max-w-[480px] px-5 pt-8 pb-10 flex flex-col min-h-dvh">
        <p className={cn("text-[15px] font-semibold", ready ? "text-white/85" : "text-neutral-600")}>{place}{track.table ? ` · Table ${track.table}` : ""}</p>

        <section aria-live="assertive" className="mt-8 text-center">
          <p className={cn("text-[14px] font-semibold tracking-[0.2em]", ready ? "text-white/80" : "text-neutral-500")}>TOKEN</p>
          <p className={cn("font-black tabular-nums leading-none mt-1", ready ? "text-[120px] motion-safe:animate-pulse" : "text-[104px]")}>{no}</p>
          <h1 className="mt-4 text-[26px] font-bold leading-tight">
            {phase === "ready" ? "Ready! Collect it at the counter"
              : phase === "making" ? "Being made now"
              : phase === "collected" ? "Handed over. Enjoy"
              : phase === "cancelled" ? "This order was cancelled"
              : "Your order is in the queue"}
          </h1>
        </section>

        {phase !== "cancelled" && (
          <ol className="mt-8 grid grid-cols-3 gap-2" aria-label="Order progress">
            {steps.map((s, i) => {
              const reached = i <= idx;
              return (
                <li key={s.key} className="flex flex-col items-center gap-1.5" aria-current={i === idx ? "step" : undefined}>
                  <span className={cn("size-11 rounded-full flex items-center justify-center",
                    ready ? "bg-white text-emerald-700" : reached ? "bg-emerald-700 text-white" : "bg-white text-neutral-500 ring-1 ring-neutral-200")}>
                    {reached && i < idx ? <Check className="size-5" aria-hidden /> : <s.icon className="size-5" aria-hidden />}
                  </span>
                  <span className={cn("text-[13px]", reached ? "font-semibold" : ready ? "text-white/70" : "text-neutral-500")}>{s.label}</span>
                </li>
              );
            })}
          </ol>
        )}

        {!done && (
          armed ? (
            <p className="mt-8 rounded-2xl bg-white p-4 text-[14px] text-neutral-700 flex items-start gap-3 ring-1 ring-black/5">
              <Volume2 className="size-5 shrink-0 text-emerald-700" aria-hidden />
              Alert is on. Keep this page open and your phone will beep and vibrate when it is ready.
            </p>
          ) : (
            <button type="button" onClick={arm}
              className="mt-8 h-14 rounded-2xl bg-neutral-900 text-white text-[16px] font-semibold flex items-center justify-center gap-2 active:scale-[0.99] transition-transform">
              <BellRing className="size-5" aria-hidden />Beep me when it is ready
            </button>
          )
        )}

        {items.length > 0 && (
          <section aria-label="Your items" className={cn("mt-6 rounded-2xl p-4", ready ? "bg-white/10" : "bg-white ring-1 ring-black/5")}>
            <ul className="space-y-1.5 text-[15px]">
              {items.map((i, k) => (
                <li key={k} className="flex gap-2">
                  <span className="tabular-nums w-7 shrink-0 opacity-70">{i.quantity}×</span>
                  <span className="flex-1">{i.name}{i.notes && <span className="block text-[13px] opacity-75">{i.notes}</span>}</span>
                  {i.ready && !done && <span className="text-[12px] font-semibold text-emerald-700">Done</span>}
                </li>
              ))}
            </ul>
          </section>
        )}

        <p className={cn("mt-auto pt-8 text-center text-[12px]", ready ? "text-white/70" : "text-neutral-500")}>
          Updates every few seconds. <a href="/privacy" className="underline">Privacy</a>
        </p>
      </div>
    </main>
  );
}
