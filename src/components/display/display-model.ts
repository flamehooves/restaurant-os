// Shared types + pure helpers for the TV "Order status" display (/display).
// Kept free of React so the board, the data hook and previews can all use it.

export type DisplayChannel = "dine_in" | "takeaway" | "delivery";
export type DisplayStatus = "new" | "preparing" | "ready" | "served";

export interface StationProgress {
  /** Station name ("Tea", "Dosa"…); items without a station are grouped as "Kitchen" */
  name: string;
  readyCount: number;
  total: number;
}

export interface DisplayTicket {
  id: string;
  /** What the customer looks for: token_number, else the digits of order_number */
  number: string;
  /** true when `number` is a token (migration 016), false when it is the bill number */
  isToken: boolean;
  channel: DisplayChannel;
  /** "Table 4" / "Takeaway" / "Delivery" */
  tableName: string;
  status: DisplayStatus;
  createdAt: string;
  readyAt: string | null;
  servedAt: string | null;
  stations: StationProgress[];
  itemCount: number;
  /** Client time (ms) this screen saw the ticket turn ready; null if it was already ready on load */
  readySeenAt: number | null;
  /** Client time (ms) this screen saw the ticket get served/collected; null if not seen live */
  servedSeenAt: number | null;
}

export const CHANNEL_LABEL: Record<DisplayChannel, string> = {
  dine_in: "Dine-in",
  takeaway: "Takeaway",
  delivery: "Delivery",
};

/** How long a newly-ready number pulses */
export const FRESH_MS = 8_000;
/** How long a collected number lingers (animating out) before it disappears */
export const COLLECTED_MS = 6_000;
/** Served tickets are fetched for this long so the screen can notice the hand-over */
export const SERVED_WINDOW_MS = 2 * 60_000;

export function displayNumber(tokenNumber: number | null | undefined, orderNumber: string | null | undefined) {
  if (tokenNumber !== null && tokenNumber !== undefined && !Number.isNaN(Number(tokenNumber))) {
    return { number: String(tokenNumber), isToken: true };
  }
  const raw = (orderNumber ?? "").trim();
  const digits = raw.replace(/\D/g, "");
  return { number: digits || raw.replace(/^#/, "") || "—", isToken: false };
}

export function channelOf(orderType: string | null | undefined, tableName: string | null | undefined): DisplayChannel {
  const t = orderType ?? (tableName === "Takeaway" ? "takeaway" : tableName === "Delivery" ? "delivery" : "dine_in");
  return t === "takeaway" || t === "delivery" ? t : "dine_in";
}

export interface RawItem {
  is_ready?: boolean | null;
  is_void?: boolean | null;
  station?: string | null;
  quantity?: number | string | null;
}

export function stationProgress(items: RawItem[]): StationProgress[] {
  const map = new Map<string, StationProgress>();
  for (const it of items) {
    if (it.is_void) continue;
    const name = (it.station ?? "").trim() || "Kitchen";
    const s = map.get(name) ?? { name, readyCount: 0, total: 0 };
    s.total += 1;
    if (it.is_ready) s.readyCount += 1;
    map.set(name, s);
  }
  // Unfinished stations first so the eye lands on what is still cooking
  return [...map.values()].sort((a, b) => {
    const ad = a.readyCount >= a.total ? 1 : 0;
    const bd = b.readyCount >= b.total ? 1 : 0;
    return ad - bd || a.name.localeCompare(b.name);
  });
}

export interface BoardColumns {
  received: DisplayTicket[];
  preparing: DisplayTicket[];
  /** Ready tickets plus just-collected ones (animating out) */
  ready: DisplayTicket[];
}

const ts = (s: string | null) => (s ? new Date(s).getTime() : 0);

/** Split tickets into columns. `now` is null until the first clock tick (SSR / hydration). */
export function splitColumns(tickets: DisplayTicket[], now: number | null, pickupOnly: boolean): BoardColumns {
  const list = pickupOnly ? tickets.filter(t => t.channel !== "dine_in") : tickets;
  const received = list.filter(t => t.status === "new").sort((a, b) => ts(a.createdAt) - ts(b.createdAt));
  const preparing = list.filter(t => t.status === "preparing").sort((a, b) => ts(a.createdAt) - ts(b.createdAt));
  const ready = list
    .filter(t => t.status === "ready" || (t.status === "served" && now !== null && t.servedSeenAt !== null && now - t.servedSeenAt < COLLECTED_MS))
    // Oldest-ready first: those customers have waited longest
    .sort((a, b) => (ts(a.readyAt) || a.readySeenAt || 0) - (ts(b.readyAt) || b.readySeenAt || 0));
  return { received, preparing, ready };
}
