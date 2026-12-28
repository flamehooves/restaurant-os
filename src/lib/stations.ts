/**
 * Station screen ("tea master app") data helpers — migration 016.
 *
 * A station (Tea, Dosa, Grill…) is just a text tag on menu items, copied onto each
 * kitchen line by a DB trigger. The station screen shows pending lines for one station,
 * aggregated by item name, and marks them done oldest-first (FIFO across tickets).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { markSessionServed } from "@/lib/crud";

export const ALL_STATIONS = "__all__";
export const STATION_STORAGE_KEY = "restos.station";
export const STATION_SOUND_KEY = "restos.station.sound";

export type TicketStatus = "new" | "preparing" | "ready" | "served" | "cancelled";
export type DoneAction = "ready" | "served";

export interface StationLine {
  id: string;
  kitchen_order_id: string;
  name: string;
  quantity: number;
  is_ready: boolean;
  ready_at: string | null;
  is_void: boolean;
  station: string | null;
  variant?: string | null;
  notes?: string | null;
  /** Full DB row — used to copy unknown columns (order_item_id…) when splitting */
  raw: Record<string, unknown>;
}

export interface StationTicket {
  id: string;
  order_id: string | null;
  order_number: string;
  table_name: string;
  status: TicketStatus;
  created_at: string;
  accepted_at: string | null;
  ready_at: string | null;
  served_at: string | null;
  token_number: number | null;
  /** All lines of the ticket (every station), voids removed */
  items: StationLine[];
}

/** A pending line enriched with its ticket — what the station actually works on */
export interface PendingLine extends StationLine {
  ticket: StationTicket;
}

export interface ItemGroup {
  key: string;
  name: string;
  /** Special request shared by every line in the group ("Less sugar"); null = plain */
  notes: string | null;
  station: string | null;
  total: number;
  /** FIFO: oldest ticket first */
  lines: PendingLine[];
  oldestAt: string;
}

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

function isMissingColumn(err: { message?: string; code?: string } | null | undefined, col: string) {
  if (!err) return false;
  return err.code === "42703" || err.code === "PGRST204" || (err.message ?? "").includes(col);
}

// ─── Stations ─────────────────────────────────────────────────────────────────

/** Distinct non-null menu_items.station for the org. `missing` = migration 016 not run. */
export async function fetchStations(sb: SupabaseClient, orgId: string): Promise<{ stations: string[]; missing: boolean }> {
  const { data, error } = await sb
    .from("menu_items")
    .select("station")
    .eq("organization_id", orgId)
    .not("station", "is", null);
  if (error) {
    if (isMissingColumn(error, "station")) return { stations: [], missing: true };
    throw error;
  }
  const seen = new Map<string, string>();
  for (const r of (data ?? []) as { station: string | null }[]) {
    const s = (r.station ?? "").trim();
    if (s && !seen.has(s.toLowerCase())) seen.set(s.toLowerCase(), s);
  }
  return { stations: [...seen.values()].sort((a, b) => a.localeCompare(b)), missing: false };
}

// ─── Tickets / pending lines ──────────────────────────────────────────────────

function toLine(r: Record<string, unknown>): StationLine {
  return {
    id: String(r.id),
    kitchen_order_id: String(r.kitchen_order_id),
    name: String(r.name ?? ""),
    quantity: Number(r.quantity ?? 0),
    is_ready: !!r.is_ready,
    ready_at: (r.ready_at as string | null) ?? null,
    is_void: !!r.is_void,
    station: typeof r.station === "string" && r.station.trim() ? r.station.trim() : null,
    variant: (r.variant as string | null) ?? null,
    notes: (r.notes as string | null) ?? null,
    raw: r,
  };
}

/** Today's open tickets (new / preparing) with all their non-void lines. */
export async function fetchOpenTickets(sb: SupabaseClient, outletId: string): Promise<StationTicket[]> {
  const { data, error } = await sb
    .from("kitchen_orders")
    .select("*, kitchen_order_items(*)")
    .eq("outlet_id", outletId)
    .in("status", ["new", "preparing"])
    .gte("created_at", startOfToday())
    .order("created_at", { ascending: true });
  if (error) throw error;
  return ((data ?? []) as Record<string, unknown>[]).map(t => ({
    id: String(t.id),
    order_id: (t.order_id as string | null) ?? null,
    order_number: String(t.order_number ?? ""),
    table_name: String(t.table_name ?? ""),
    status: t.status as TicketStatus,
    created_at: String(t.created_at),
    accepted_at: (t.accepted_at as string | null) ?? null,
    ready_at: (t.ready_at as string | null) ?? null,
    served_at: (t.served_at as string | null) ?? null,
    token_number: t.token_number == null ? null : Number(t.token_number),
    items: ((t.kitchen_order_items as Record<string, unknown>[]) ?? [])
      .map(toLine)
      .filter(l => !l.is_void && l.quantity > 0),
  }));
}

/** Does a line belong on this station's screen? */
export function lineMatchesStation(line: StationLine, station: string, stationColumn: boolean) {
  if (!stationColumn) return true; // migration missing → show everything
  if (!line.station) return false;  // NULL station = no prep needed
  if (station === ALL_STATIONS) return true;
  return line.station.toLowerCase() === station.toLowerCase();
}

/** All not-ready lines for a station, oldest ticket first. */
export function pendingLines(tickets: StationTicket[], station: string, stationColumn: boolean): PendingLine[] {
  const out: PendingLine[] = [];
  for (const t of tickets) {
    for (const l of t.items) {
      if (!l.is_ready && lineMatchesStation(l, station, stationColumn)) out.push({ ...l, ticket: t });
    }
  }
  return out.sort((a, b) =>
    a.ticket.created_at.localeCompare(b.ticket.created_at) ||
    String(a.raw.created_at ?? "").localeCompare(String(b.raw.created_at ?? "")) ||
    a.id.localeCompare(b.id));
}

/** Tile key: item name, plus the note when there is one, so "Tea, less sugar" is made apart from plain Tea */
export function itemKey(l: { name: string; notes?: string | null }) {
  const note = (l.notes ?? "").trim().toLowerCase();
  return l.name.trim().toLowerCase() + (note ? ` | ${note}` : "");
}

/** Aggregate pending lines by item name + note (case-insensitive), oldest-waiting group first. */
export function groupByItem(lines: PendingLine[]): ItemGroup[] {
  const map = new Map<string, ItemGroup>();
  for (const l of lines) {
    const key = itemKey(l);
    const g = map.get(key);
    if (g) { g.total += l.quantity; g.lines.push(l); }
    else map.set(key, { key, name: l.name.trim(), notes: l.notes?.trim() || null, station: l.station, total: l.quantity, lines: [l], oldestAt: l.ticket.created_at });
  }
  return [...map.values()].sort((a, b) => a.oldestAt.localeCompare(b.oldestAt));
}

// ─── Marking done (FIFO + split) ──────────────────────────────────────────────

export interface DoneStep {
  line: PendingLine;
  /** How many of this line's quantity to mark done */
  take: number;
  /** take < line.quantity → the row is split */
  split: boolean;
}

/** Plan which lines to consume for N done, oldest first. Pure — also drives the optimistic UI. */
export function planDone(fifoLines: PendingLine[], n: number): DoneStep[] {
  const steps: DoneStep[] = [];
  let remaining = Math.max(0, Math.floor(n));
  for (const line of fifoLines) {
    if (remaining <= 0) break;
    const take = Math.min(line.quantity, remaining);
    steps.push({ line, take, split: take < line.quantity });
    remaining -= take;
  }
  return steps;
}

/** Apply a plan to local ticket state (optimistic). Split rows get a temporary id. */
export function applyPlanLocally(tickets: StationTicket[], steps: DoneStep[]): StationTicket[] {
  const now = new Date().toISOString();
  const byTicket = new Map<string, DoneStep[]>();
  for (const s of steps) {
    const arr = byTicket.get(s.line.kitchen_order_id) ?? [];
    arr.push(s);
    byTicket.set(s.line.kitchen_order_id, arr);
  }
  return tickets.map(t => {
    const ts = byTicket.get(t.id);
    if (!ts) return t;
    const items: StationLine[] = [];
    for (const it of t.items) {
      const s = ts.find(x => x.line.id === it.id);
      if (!s) { items.push(it); continue; }
      if (!s.split) { items.push({ ...it, is_ready: true, ready_at: now }); continue; }
      items.push({ ...it, quantity: it.quantity - s.take });
      items.push({ ...it, id: `tmp-${it.id}-${now}`, quantity: s.take, is_ready: true, ready_at: now });
    }
    return { ...t, status: t.status === "new" ? "preparing" : t.status, items };
  });
}

interface TicketSnapshot {
  id: string;
  status: TicketStatus;
  accepted_at: string | null;
  ready_at: string | null;
  served_at: string | null;
}

/** Everything needed to undo one "Done" action */
export interface DoneReceipt {
  /** Rows set to is_ready = true (whole lines and the inserted split rows) */
  readyIds: string[];
  /** Tickets whose status we changed, with their previous values */
  tickets: TicketSnapshot[];
  /** Units actually marked done */
  count: number;
  /** Tickets that became complete (ready / served) */
  completed: { id: string; label: string; status: TicketStatus }[];
}

/** Copy a row for the split insert, dropping identity / generated columns */
function copyForSplit(raw: Record<string, unknown>) {
  const copy: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (k === "id" || k === "created_at" || k === "updated_at") continue;
    if (v !== null && typeof v === "object" && !Array.isArray(v)) continue; // embedded relations
    copy[k] = v;
  }
  return copy;
}

/**
 * Persist a done plan. Whole lines → is_ready = true. A partially consumed line is split:
 * its quantity is reduced by `take` and a new ready row (same ticket/name/station, quantity
 * `take`) is inserted, so per-ticket totals never change. Then ticket statuses are settled.
 */
export async function persistDone(
  sb: SupabaseClient,
  steps: DoneStep[],
  opts: { doneAction: DoneAction; stationColumn: boolean },
): Promise<DoneReceipt> {
  const now = new Date().toISOString();
  const readyIds: string[] = [];
  let count = 0;
  const touched = new Set<string>();
  let firstError: string | null = null;

  for (const s of steps) {
    const { line, take } = s;
    if (!s.split) {
      // .eq("is_ready", false) guards against another device having just done it
      const { data, error } = await sb
        .from("kitchen_order_items")
        .update({ is_ready: true, ready_at: now })
        .eq("id", line.id)
        .eq("is_ready", false)
        .select("id");
      if (error) { firstError ??= error.message; continue; }
      if (data && data.length > 0) { readyIds.push(line.id); count += take; touched.add(line.kitchen_order_id); }
      continue;
    }

    // Split: shrink the pending row first, then insert the done part.
    const { data: shrunk, error: shrinkErr } = await sb
      .from("kitchen_order_items")
      .update({ quantity: line.quantity - take })
      .eq("id", line.id)
      .eq("is_ready", false)
      .eq("quantity", line.quantity) // optimistic concurrency: row unchanged since we read it
      .select("id");
    if (shrinkErr) { firstError ??= shrinkErr.message; continue; }
    if (!shrunk || shrunk.length === 0) continue;

    const base = {
      kitchen_order_id: line.kitchen_order_id,
      name: line.name,
      quantity: take,
      is_ready: true,
      ready_at: now,
      ...(opts.stationColumn ? { station: line.station } : {}),
    };
    let ins = await sb.from("kitchen_order_items")
      .insert({ ...copyForSplit(line.raw), ...base })
      .select("id").single();
    if (ins.error) {
      // Unknown/generated column in the copy — retry with the essentials only
      ins = await sb.from("kitchen_order_items").insert(base).select("id").single();
    }
    if (ins.error || !ins.data) {
      firstError ??= ins.error?.message ?? "insert failed";
      await sb.from("kitchen_order_items").update({ quantity: line.quantity }).eq("id", line.id);
      continue;
    }
    readyIds.push(String((ins.data as { id: string }).id));
    count += take;
    touched.add(line.kitchen_order_id);
  }

  if (count === 0 && firstError) throw new Error(firstError);

  const { snapshots, completed } = await settleTickets(sb, [...touched], opts);
  return { readyIds, tickets: snapshots, count, completed };
}

/** Mark a single line not-done again (By order view). */
export async function markLineNotDone(sb: SupabaseClient, lineId: string) {
  const { error } = await sb.from("kitchen_order_items").update({ is_ready: false, ready_at: null }).eq("id", lineId);
  if (error) throw error;
}

/**
 * Ticket rules, checked against the DB (all stations):
 *  - every non-void line that needs prep is ready → 'served' (tea shop) or 'ready'
 *  - otherwise, something is ready and the ticket is still 'new' → 'preparing'
 * "Needs prep" = has a station; lines with NULL station (biscuits…) are ignored once
 * migration 016 exists. Without the column every line counts.
 */
export async function settleTickets(
  sb: SupabaseClient,
  ticketIds: string[],
  opts: { doneAction: DoneAction; stationColumn: boolean },
): Promise<{ snapshots: TicketSnapshot[]; completed: DoneReceipt["completed"] }> {
  const snapshots: TicketSnapshot[] = [];
  const completed: DoneReceipt["completed"] = [];
  if (ticketIds.length === 0) return { snapshots, completed };

  const [{ data: tickets }, { data: items }] = await Promise.all([
    sb.from("kitchen_orders").select("*").in("id", ticketIds),
    sb.from("kitchen_order_items").select("*").in("kitchen_order_id", ticketIds),
  ]);
  const now = new Date().toISOString();

  for (const t of (tickets ?? []) as Record<string, unknown>[]) {
    const status = t.status as TicketStatus;
    if (status !== "new" && status !== "preparing") continue;
    const lines = ((items ?? []) as Record<string, unknown>[])
      .filter(i => i.kitchen_order_id === t.id && !i.is_void && Number(i.quantity ?? 0) > 0);
    // Tea shops: no-station lines (biscuits) need no making, so they never hold a ticket back.
    // Restaurants: a no-station line is cooked by the main kitchen, so every line must be ready.
    const prep = opts.stationColumn && opts.doneAction === "served"
      ? lines.filter(i => typeof i.station === "string" && i.station.trim())
      : lines;
    const allReady = prep.length > 0 && prep.every(i => !!i.is_ready);
    const anyReady = prep.some(i => !!i.is_ready);

    const snap: TicketSnapshot = {
      id: String(t.id), status,
      accepted_at: (t.accepted_at as string | null) ?? null,
      ready_at: (t.ready_at as string | null) ?? null,
      served_at: (t.served_at as string | null) ?? null,
    };

    let update: Record<string, string> | null = null;
    if (allReady) {
      update = opts.doneAction === "served"
        ? { status: "served", served_at: now, accepted_at: snap.accepted_at ?? now, ready_at: snap.ready_at ?? now }
        : { status: "ready", ready_at: now, accepted_at: snap.accepted_at ?? now };
    } else if (anyReady && status === "new") {
      update = { status: "preparing", accepted_at: snap.accepted_at ?? now };
    }
    if (!update) continue;

    const { data: ok } = await sb.from("kitchen_orders").update(update).eq("id", snap.id).eq("status", status).select("id");
    if (!ok || ok.length === 0) continue;
    snapshots.push(snap);
    if (allReady) {
      completed.push({ id: snap.id, label: String(t.table_name ?? t.order_number ?? ""), status: update.status as TicketStatus });
      if (update.status === "served" && t.order_id) markSessionServed(String(t.order_id)).catch(() => {});
    }
  }
  return { snapshots, completed };
}

/**
 * Undo a done action: the rows go back to pending and tickets get their previous status.
 * Split rows are not merged back (that would need DELETE rights); they simply stay as a
 * separate pending row of the same item, so totals are unchanged.
 */
export async function undoDone(sb: SupabaseClient, receipt: DoneReceipt) {
  if (receipt.readyIds.length) {
    const { error } = await sb.from("kitchen_order_items")
      .update({ is_ready: false, ready_at: null })
      .in("id", receipt.readyIds);
    if (error) throw error;
  }
  for (const s of receipt.tickets) {
    await sb.from("kitchen_orders")
      .update({ status: s.status, accepted_at: s.accepted_at, ready_at: s.ready_at, served_at: s.served_at })
      .eq("id", s.id);
  }
}

/** Units this station has finished today (counter in the header). */
export async function fetchDoneToday(sb: SupabaseClient, outletId: string, station: string, stationColumn: boolean): Promise<number> {
  const { data, error } = await sb
    .from("kitchen_order_items")
    .select("*, kitchen_orders!inner(outlet_id, status)")
    .eq("kitchen_orders.outlet_id", outletId)
    .eq("is_ready", true)
    .gte("ready_at", startOfToday());
  if (error) return 0;
  let n = 0;
  for (const r of (data ?? []) as Record<string, unknown>[]) {
    const l = toLine(r);
    if (l.is_void) continue;
    if ((r.kitchen_orders as { status?: string } | null)?.status === "cancelled") continue;
    if (lineMatchesStation(l, station, stationColumn)) n += l.quantity;
  }
  return n;
}
