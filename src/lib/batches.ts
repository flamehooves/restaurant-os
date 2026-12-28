// Stock batches (lots): each delivery has its own lot number and expiry date.
// Tables, triggers and RPCs are in supabase/migrations/018_ingredient_batches.sql.

import type { SupabaseClient } from "@supabase/supabase-js";

export interface Batch {
  id: string;
  ingredient_id: string;
  outlet_id: string;
  lot_number: string;
  quantity_received: number;
  quantity_left: number;
  cost_per_unit: number;
  supplier: string | null;
  received_on: string; // YYYY-MM-DD
  expires_on: string | null;
  status: "open" | "used" | "written_off";
  written_off_at: string | null;
  notes: string | null;
}

/** Suggested shelf life by ingredient category, in days (fridge where it applies) */
export const DEFAULT_SHELF_LIFE: Record<string, number | null> = {
  meat: 2,
  dairy: 3,
  produce: 5,
  beverages: 30,
  "dry-goods": 180,
  spices: 365,
  other: null,
};

/** Days in the near-expiry window (same rule as the inventory badge) */
export const NEAR_EXPIRY_DAYS = 5;

const DAY = 86_400_000;
const atMidnight = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };

/** Local YYYY-MM-DD */
export function isoDate(d: Date = new Date()): string {
  const x = atMidnight(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return isoDate(new Date(y, m - 1, d + days));
}

/** Whole days from today until `iso` (negative once it has passed) */
export function daysUntil(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return Math.round((new Date(y, m - 1, d).getTime() - atMidnight(new Date()).getTime()) / DAY);
}

export type ExpiryState = "expired" | "near" | "ok" | "none";
export function expiryState(expires_on: string | null): ExpiryState {
  if (!expires_on) return "none";
  const d = daysUntil(expires_on);
  if (d < 0) return "expired";
  if (d <= NEAR_EXPIRY_DAYS) return "near";
  return "ok";
}

export function expiryLabel(expires_on: string | null): string {
  if (!expires_on) return "No expiry";
  const d = daysUntil(expires_on);
  if (d < -1) return `Expired ${-d} days ago`;
  if (d === -1) return "Expired yesterday";
  if (d === 0) return "Expires today";
  if (d === 1) return "Expires tomorrow";
  return `Expires in ${d} days`;
}

/** e.g. TOM-261228 for Tomatoes received on 28 Dec 2026 */
export function suggestLot(name: string, receivedOn: string = isoDate()): string {
  const code = name.replace(/[^a-z]/gi, "").slice(0, 3).toUpperCase() || "LOT";
  return `${code}-${receivedOn.slice(2).replaceAll("-", "")}`;
}

export function fmtDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

/** Open batches for an outlet, soonest expiry first. `null` means migration 018 has not been run. */
export async function loadOpenBatches(sb: SupabaseClient, outletId: string): Promise<Batch[] | null> {
  const { data, error } = await sb
    .from("ingredient_batches")
    .select("*")
    .eq("outlet_id", outletId)
    .eq("status", "open")
    .gt("quantity_left", 0)
    .order("expires_on", { ascending: true, nullsFirst: false })
    .order("received_on", { ascending: true });
  if (error) return null;
  return (data ?? []).map(b => ({ ...b, quantity_left: Number(b.quantity_left), quantity_received: Number(b.quantity_received), cost_per_unit: Number(b.cost_per_unit) })) as Batch[];
}

export async function receiveStock(sb: SupabaseClient, input: {
  ingredientId: string; quantity: number; lot: string; receivedOn: string; expiresOn: string | null;
  costPerUnit: number | null; supplier: string | null; notes: string | null;
}) {
  return sb.rpc("receive_stock", {
    p_ingredient_id: input.ingredientId,
    p_quantity: input.quantity,
    p_lot_number: input.lot,
    p_received_on: input.receivedOn,
    p_expires_on: input.expiresOn,
    p_cost_per_unit: input.costPerUnit,
    p_supplier: input.supplier,
    p_notes: input.notes,
  });
}

export async function writeOffBatch(sb: SupabaseClient, batchId: string, reason: string, staff: { id: string | null; name: string }) {
  return sb.rpc("write_off_batch", { p_batch_id: batchId, p_reason: reason, p_staff_id: staff.id, p_staff_name: staff.name });
}
