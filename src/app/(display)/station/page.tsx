"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { waReadyLink } from "@/lib/token-alerts";
import { useOrg } from "@/contexts/org-context";
import { createClient } from "@/lib/supabase/client";
import {
  ALL_STATIONS, STATION_SOUND_KEY, STATION_STORAGE_KEY,
  applyPlanLocally, fetchDoneToday, fetchOpenTickets, fetchStations, lineMatchesStation,
  markLineNotDone, persistDone, planDone, undoDone,
  type DoneReceipt, type DoneStep, type ItemGroup, type StationLine, type StationTicket,
} from "@/lib/stations";
import { StationScreen, type StationView } from "@/components/station/station-screen";

const VIEW_KEY = "restos.station.view";
const POLL_MS = 15_000;
const HIGHLIGHT_MS = 4_000;

function readStorage(key: string) {
  try { return typeof window === "undefined" ? null : window.localStorage.getItem(key); } catch { return null; }
}
function writeStorage(key: string, value: string) {
  try { window.localStorage.setItem(key, value); } catch { /* private mode */ }
}

/**
 * Station screen ("tea master app"): what this station has to make right now,
 * aggregated by item, with big Done buttons. Mobile-first, live via realtime + polling.
 */
export default function StationPage() {
  const { orgId, outletId, role, staffStation, stationDoneAction, orgName, tokenAlerts } = useOrg();
  const supabase = useMemo(() => createClient(), []);
  const doneAction = stationDoneAction;

  // ── Stations ───────────────────────────────────────────────────────────
  const [stations, setStations] = useState<string[]>([]);
  const [stationColumn, setStationColumn] = useState(true);
  const [stationsLoaded, setStationsLoaded] = useState(false);
  const [picked, setPicked] = useState<string | null>(() => staffStation ?? readStorage(STATION_STORAGE_KEY));

  const station = useMemo(() => {
    if (!stationColumn) return ALL_STATIONS;
    if (picked === ALL_STATIONS) return ALL_STATIONS;
    const match = picked ? stations.find(s => s.toLowerCase() === picked.toLowerCase()) : undefined;
    return match ?? stations[0] ?? ALL_STATIONS;
  }, [picked, stations, stationColumn]);

  useEffect(() => {
    let cancelled = false;
    fetchStations(supabase, orgId)
      .then(r => {
        if (cancelled) return;
        setStations(r.stations);
        setStationColumn(!r.missing);
        setStationsLoaded(true);
      })
      .catch(() => {
        if (cancelled) return;
        setStationsLoaded(true);
        toast.error("Couldn't load stations");
      });
    return () => { cancelled = true; };
  }, [supabase, orgId]);

  // ── Tickets ────────────────────────────────────────────────────────────
  const [tickets, setTickets] = useState<StationTicket[]>([]);
  const [ticketsLoaded, setTicketsLoaded] = useState(false);
  const [doneToday, setDoneToday] = useState(0);
  const [highlightedIds, setHighlightedIds] = useState<Set<string>>(() => new Set());
  const [now, setNow] = useState(() => Date.now());
  const [view, setView] = useState<StationView>(() => (readStorage(VIEW_KEY) === "orders" ? "orders" : "items"));
  const [soundOn, setSoundOn] = useState(() => readStorage(STATION_SOUND_KEY) === "1");

  const busyRef = useRef(0);               // mutations in flight → hold refetches
  const knownIdsRef = useRef<Set<string> | null>(null);
  const refetchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const highlightTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const audioRef = useRef<AudioContext | null>(null);
  const soundOnRef = useRef(soundOn);
  const scopeRef = useRef({ station, stationColumn });

  useEffect(() => { soundOnRef.current = soundOn; }, [soundOn]);
  useEffect(() => { scopeRef.current = { station, stationColumn }; }, [station, stationColumn]);

  const beep = useCallback(() => {
    const ctx = audioRef.current;
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.25);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.3);
    } catch { /* audio unavailable */ }
  }, []);

  const load = useCallback(async () => {
    if (busyRef.current > 0) return; // a refetch is scheduled when the mutation settles
    const { station: st, stationColumn: col } = scopeRef.current;
    try {
      const [fresh, done] = await Promise.all([
        fetchOpenTickets(supabase, outletId),
        fetchDoneToday(supabase, outletId, st, col),
      ]);
      if (busyRef.current > 0) return; // stale: a mutation started meanwhile

      // New pending lines for this station → highlight + beep + vibrate
      const known = knownIdsRef.current;
      const arrived: string[] = [];
      const all = new Set<string>();
      for (const t of fresh) for (const l of t.items) {
        all.add(l.id);
        if (known && !known.has(l.id) && !l.is_ready && lineMatchesStation(l, st, col)) arrived.push(l.id);
      }
      knownIdsRef.current = known ? new Set([...known, ...all]) : all;

      setTickets(fresh);
      setDoneToday(done);
      setTicketsLoaded(true);

      if (arrived.length) {
        setHighlightedIds(new Set(arrived));
        if (highlightTimer.current) clearTimeout(highlightTimer.current);
        highlightTimer.current = setTimeout(() => setHighlightedIds(new Set()), HIGHLIGHT_MS);
        if (soundOnRef.current) beep();
        try { navigator.vibrate?.([120, 60, 120]); } catch { /* not allowed */ }
      }
    } catch (e) {
      setTicketsLoaded(true);
      console.error("station load", e);
    }
  }, [supabase, outletId, beep]);

  const loadRef = useRef(load);
  useEffect(() => { loadRef.current = load; }, [load]);

  const scheduleRefetch = useCallback((delay = 400) => {
    if (refetchTimer.current) clearTimeout(refetchTimer.current);
    refetchTimer.current = setTimeout(() => { loadRef.current(); }, delay);
  }, []);

  // Initial load + reload when the station changes (done-today counter depends on it)
  useEffect(() => {
    if (!stationsLoaded) return;
    scheduleRefetch(0);
  }, [stationsLoaded, station, stationColumn, scheduleRefetch]);

  // Realtime + polling fallback + refresh when the screen comes back
  useEffect(() => {
    const channel = supabase
      .channel(`station-${outletId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "kitchen_order_items" }, () => scheduleRefetch())
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "kitchen_order_items" }, () => scheduleRefetch())
      .on("postgres_changes", { event: "*", schema: "public", table: "kitchen_orders", filter: `outlet_id=eq.${outletId}` }, () => scheduleRefetch())
      .subscribe();
    const poll = setInterval(() => loadRef.current(), POLL_MS);
    const onVisible = () => { if (document.visibilityState === "visible") scheduleRefetch(0); };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      supabase.removeChannel(channel);
      clearInterval(poll);
      document.removeEventListener("visibilitychange", onVisible);
      if (refetchTimer.current) clearTimeout(refetchTimer.current);
      if (highlightTimer.current) clearTimeout(highlightTimer.current);
    };
  }, [supabase, outletId, scheduleRefetch]);

  // Clock for "waiting 4m"
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(t);
  }, []);

  // Keep the screen awake while open
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    let cancelled = false;
    const request = async () => {
      try {
        if (document.visibilityState !== "visible" || !("wakeLock" in navigator)) return;
        const l = await navigator.wakeLock.request("screen");
        if (cancelled) { l.release().catch(() => {}); return; }
        lock = l;
      } catch { /* not supported / denied */ }
    };
    request();
    document.addEventListener("visibilitychange", request);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", request);
      lock?.release().catch(() => {});
    };
  }, []);

  // ── Actions ────────────────────────────────────────────────────────────
  const doneWord = doneAction === "served" ? "served" : "done";

  const undo = useCallback(async (receipt: DoneReceipt) => {
    busyRef.current++;
    setDoneToday(d => Math.max(0, d - receipt.count));
    try {
      await undoDone(supabase, receipt);
      toast.success("Undone");
    } catch (e) {
      toast.error("Couldn't undo — " + (e instanceof Error ? e.message : "please retry"));
    } finally {
      busyRef.current--;
      scheduleRefetch(0);
    }
  }, [supabase, scheduleRefetch]);

  const runDone = useCallback(async (steps: DoneStep[], label: string) => {
    if (steps.length === 0) return;
    const planned = steps.reduce((s, x) => s + x.take, 0);
    busyRef.current++;
    setTickets(prev => applyPlanLocally(prev, steps));
    setDoneToday(d => d + planned);
    try {
      const receipt = await persistDone(supabase, steps, { doneAction, stationColumn: scopeRef.current.stationColumn });
      if (receipt.count === 0) {
        toast.info("Already done on another screen");
        return;
      }
      const finished = receipt.completed.map(c => c.label).filter(Boolean);
      toast.success(`${receipt.count} × ${label} ${doneWord}`, {
        description: finished.length
          ? `${finished.join(", ")} — order ${doneAction === "served" ? "served" : "ready"}`
          : undefined,
        action: { label: "Undo", onClick: () => { undo(receipt); } },
        duration: 6000,
      });
      // Settings → Token alerts: offer a one-tap WhatsApp "ready" to customers who left a phone
      if (tokenAlerts.whatsappTap && receipt.completed.length) {
        const { data: rows } = await supabase.from("kitchen_orders")
          .select("id, order_number, token_number, customer_phone")
          .in("id", receipt.completed.map(c => c.id)).not("customer_phone", "is", null);
        for (const r of (rows ?? []) as { id: string; order_number: string | null; token_number: number | null; customer_phone: string }[]) {
          const no = r.token_number ?? (r.order_number ?? "").replace(/^#/, "");
          const href = waReadyLink(r.customer_phone, orgName, no);
          if (href) toast(`Token ${no} is done`, {
            description: "Tell the customer on WhatsApp",
            action: { label: "WhatsApp", onClick: () => { window.open(href, "_blank", "noopener"); } },
            duration: 12000,
          });
        }
      }
    } catch (e) {
      toast.error("Couldn't save — " + (e instanceof Error ? e.message : "please retry"));
    } finally {
      busyRef.current--;
      scheduleRefetch(0);
    }
  }, [supabase, doneAction, doneWord, undo, scheduleRefetch, orgName, tokenAlerts.whatsappTap]);

  const onDone = useCallback((group: ItemGroup, n: number) => {
    runDone(planDone(group.lines, n), group.name);
  }, [runDone]);

  const onToggleLine = useCallback(async (line: StationLine, ticket: StationTicket) => {
    if (line.id.startsWith("tmp-")) return; // optimistic row, not saved yet
    if (!line.is_ready) {
      runDone([{ line: { ...line, ticket }, take: line.quantity, split: false }], line.name);
      return;
    }
    busyRef.current++;
    setTickets(prev => prev.map(t => t.id !== ticket.id ? t : {
      ...t, items: t.items.map(i => i.id === line.id ? { ...i, is_ready: false, ready_at: null } : i),
    }));
    setDoneToday(d => Math.max(0, d - line.quantity));
    try {
      await markLineNotDone(supabase, line.id);
    } catch (e) {
      toast.error("Couldn't update — " + (e instanceof Error ? e.message : "please retry"));
    } finally {
      busyRef.current--;
      scheduleRefetch(0);
    }
  }, [supabase, runDone, scheduleRefetch]);

  const onStationChange = useCallback((s: string) => {
    setPicked(s);
    writeStorage(STATION_STORAGE_KEY, s);
  }, []);

  const onViewChange = useCallback((v: StationView) => {
    setView(v);
    writeStorage(VIEW_KEY, v);
  }, []);

  const onSoundToggle = useCallback(() => {
    const next = !soundOn;
    setSoundOn(next);
    writeStorage(STATION_SOUND_KEY, next ? "1" : "0");
    if (next) {
      // Created/resumed inside the tap so browsers allow playback later
      try {
        const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (Ctor) {
          audioRef.current ??= new Ctor();
          audioRef.current.resume().catch(() => {});
          beep();
        }
      } catch { /* no audio */ }
    }
  }, [soundOn, beep]);

  return (
    <StationScreen
      stations={stations}
      station={station}
      onStationChange={onStationChange}
      stationColumn={stationColumn}
      tickets={tickets}
      now={now}
      view={view}
      onViewChange={onViewChange}
      onDone={onDone}
      onToggleLine={onToggleLine}
      doneToday={doneToday}
      doneWord={doneWord}
      highlightedIds={highlightedIds}
      soundOn={soundOn}
      onSoundToggle={onSoundToggle}
      backHref={role !== "station" ? "/dashboard" : null}
      loading={!stationsLoaded || !ticketsLoaded}
    />
  );
}
