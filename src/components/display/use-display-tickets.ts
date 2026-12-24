"use client";

// Live, read-only feed of today's kitchen tickets for the TV order-status display.
// Realtime on kitchen_orders (outlet filter) + kitchen_order_items (no outlet column → refetch),
// debounced, with a 20s poll as a fallback. Never writes to the DB.

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  channelOf, displayNumber, stationProgress, SERVED_WINDOW_MS,
  type DisplayStatus, type DisplayTicket, type RawItem,
} from "./display-model";
import { runViewTransition } from "./view-transition";

interface Row {
  id: string;
  order_number: string | null;
  table_name: string | null;
  status: string;
  created_at: string;
  ready_at: string | null;
  served_at: string | null;
  token_number?: number | null;
  orders: { type: string | null } | null;
  kitchen_order_items: RawItem[] | null;
}

interface FeedState {
  tickets: DisplayTicket[];
  loading: boolean;
  error: string | null;
  /** Client ms of the last successful fetch */
  updatedAt: number | null;
}

const DEBOUNCE_MS = 300;
const POLL_MS = 20_000;

export function useDisplayTickets(outletId: string | null | undefined) {
  const [state, setState] = useState<FeedState>({ tickets: [], loading: true, error: null, updatedAt: null });
  /** Last seen status + the moments this screen saw it turn ready / get served */
  const seenRef = useRef(new Map<string, { status: DisplayStatus; readySeenAt: number | null; servedSeenAt: number | null }>());
  const loadedOnceRef = useRef(false);

  useEffect(() => {
    if (!outletId) return;
    let cancelled = false;
    let debounce: ReturnType<typeof setTimeout> | null = null;
    let inFlight = false;
    let again = false;
    const sb = createClient();

    async function load() {
      if (inFlight) { again = true; return; }
      inFlight = true;
      try {
        const since = new Date(); since.setHours(0, 0, 0, 0);
        const { data, error } = await sb
          .from("kitchen_orders")
          .select("*, kitchen_order_items(*), orders(type)")
          .eq("outlet_id", outletId!)
          .gte("created_at", since.toISOString())
          .in("status", ["new", "preparing", "ready", "served"])
          .order("created_at", { ascending: true });
        if (cancelled) return;
        if (error) {
          setState(s => ({ ...s, loading: false, error: error.message }));
          return;
        }
        const now = Date.now();
        const firstLoad = !loadedOnceRef.current;
        loadedOnceRef.current = true;
        const seen = seenRef.current;
        const nextSeen = new Map<string, { status: DisplayStatus; readySeenAt: number | null; servedSeenAt: number | null }>();
        const tickets: DisplayTicket[] = [];

        for (const r of (data ?? []) as unknown as Row[]) {
          const status = r.status as DisplayStatus;
          if (status === "served") {
            const servedAt = r.served_at ? new Date(r.served_at).getTime() : 0;
            // Only keep recently served tickets — and only ones we watched while they were still up
            if (!servedAt || now - servedAt > SERVED_WINDOW_MS) continue;
          }
          const items = (r.kitchen_order_items ?? []).filter(i => !i.is_void);
          if (items.length === 0 && status !== "served") continue; // fully voided ticket

          const prev = seen.get(r.id);
          if (status === "served" && !prev) continue; // never shown here; nothing to animate out

          const readySeenAt =
            status === "ready" && prev?.status !== "ready"
              ? (firstLoad ? null : now)
              : prev?.readySeenAt ?? null;
          const servedSeenAt =
            status === "served"
              ? (prev && prev.status !== "served" ? now : prev?.servedSeenAt ?? null)
              : null;
          nextSeen.set(r.id, { status, readySeenAt, servedSeenAt });

          const { number, isToken } = displayNumber(r.token_number, r.order_number);
          tickets.push({
            id: r.id,
            number,
            isToken,
            channel: channelOf(r.orders?.type, r.table_name),
            tableName: r.table_name ?? "",
            status,
            createdAt: r.created_at,
            readyAt: r.ready_at,
            servedAt: r.served_at,
            stations: stationProgress(items),
            itemCount: items.reduce((n, i) => n + (Number(i.quantity) || 1), 0),
            readySeenAt,
            servedSeenAt,
          });
        }
        seenRef.current = nextSeen;
        runViewTransition(() => setState({ tickets, loading: false, error: null, updatedAt: now }));
      } finally {
        inFlight = false;
        if (again && !cancelled) { again = false; schedule(); }
      }
    }

    function schedule() {
      if (debounce) clearTimeout(debounce);
      debounce = setTimeout(() => { void load(); }, DEBOUNCE_MS);
    }

    void load();
    const channel = sb
      .channel(`tv-display-${outletId}-${Math.random().toString(36).slice(2, 8)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "kitchen_orders", filter: `outlet_id=eq.${outletId}` }, schedule)
      .on("postgres_changes", { event: "*", schema: "public", table: "kitchen_order_items" }, schedule)
      .subscribe();
    const poll = setInterval(() => { void load(); }, POLL_MS);
    const onWake = () => { if (document.visibilityState === "visible") schedule(); };
    document.addEventListener("visibilitychange", onWake);
    window.addEventListener("online", schedule);

    return () => {
      cancelled = true;
      if (debounce) clearTimeout(debounce);
      clearInterval(poll);
      document.removeEventListener("visibilitychange", onWake);
      window.removeEventListener("online", schedule);
      sb.removeChannel(channel);
    };
  }, [outletId]);

  return state;
}
