"use client";

// The QR guest's own orders, remembered on their phone (localStorage) and kept live from
// qr_my_orders(tokens) (migration 022). Each order round has a private token from place_qr_order.

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { createClient } from "@/lib/supabase/client";

const KEY = "restos.qr.orders";
const EVENT = "restos:qr-orders";

export interface LocalRound {
  token?: string;
  tableId: string;
  /** The restaurant (organization), so each restaurant's page shows only its own orders */
  orgId: string;
  table: string;
  place: string;
  placedAt: string;
  items: { name: string; quantity: number; notes?: string | null }[];
  total: number;
  phone?: string | null;
}

export interface ServerRound {
  token: string;
  /** Same for every round on one bill */
  tab_key: string;
  placed_at: string;
  order_number: string;
  table: string;
  outlet: string;
  tab_status: "open" | "paid" | "cancelled";
  tab_total: number;
  phone_last4: string | null;
  kitchen_status: "new" | "preparing" | "ready" | "served" | "cancelled" | null;
  items: { name: string; quantity: number; notes: string | null; ready: boolean; void: boolean }[];
  round_total: number;
  points: number;
  balance: number | null;
  tier: string | null;
  redeem_at: number | null;
  redeem_value: number | null;
}

export type GuestRound = LocalRound & { server?: ServerRound };

const DAY = 86_400_000;
let cache: LocalRound[] | null = null;
let raw: string | null = null;

function read(): LocalRound[] {
  if (typeof window === "undefined") return [];
  const now = localStorage.getItem(KEY);
  if (cache && now === raw) return cache;
  raw = now;
  try {
    const list = JSON.parse(now ?? "[]") as LocalRound[];
    cache = list.filter(r => Date.now() - new Date(r.placedAt).getTime() < 30 * DAY);
  } catch { cache = []; }
  return cache;
}

export function rememberRound(r: LocalRound) {
  const list = [r, ...read()].slice(0, 50);
  localStorage.setItem(KEY, JSON.stringify(list));
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => { window.removeEventListener(EVENT, cb); window.removeEventListener("storage", cb); };
}

const EMPTY: LocalRound[] = [];

/** All remembered rounds, newest first, with live status when the server knows them */
export function useGuestOrders() {
  const local = useSyncExternalStore(subscribe, read, () => EMPTY);
  const [server, setServer] = useState<Record<string, ServerRound>>({});
  const [live, setLive] = useState<boolean | null>(null); // null = unknown, false = before migration 022
  // A clock for "placed 5 min ago" and for which rounds still need polling
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const id = window.setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(id); }, []);

  const tokens = local.map(r => r.token).filter((t): t is string => !!t);
  const tokenKey = tokens.join(",");

  const refresh = useCallback(async () => {
    const list = tokenKey ? tokenKey.split(",") : [];
    if (!list.length) return;
    const { data, error } = await createClient().rpc("qr_my_orders", { p_tokens: list });
    if (error) { setLive(false); return; }
    setLive(true);
    setServer(Object.fromEntries(((data ?? []) as ServerRound[]).map(s => [s.token, s])));
  }, [tokenKey]);

  const rounds: GuestRound[] = local.map(r => ({ ...r, server: r.token ? server[r.token] : undefined }));
  const active = rounds.some(r => !r.server ? now - new Date(r.placedAt).getTime() < DAY / 4
    : r.server.tab_status === "open");

  // Poll while something is still cooking or unpaid, and only while the page is visible
  useEffect(() => {
    if (!tokenKey) return;
    let stop = false;
    const tick = () => { if (!stop && document.visibilityState === "visible") void refresh(); };
    tick();
    const id = active ? window.setInterval(tick, 8000) : undefined;
    document.addEventListener("visibilitychange", tick);
    return () => { stop = true; if (id) clearInterval(id); document.removeEventListener("visibilitychange", tick); };
  }, [tokenKey, active, refresh]);

  return { rounds, live, refresh, now };
}
