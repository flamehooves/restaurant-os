// Voids, cancellations and refunds for orders — with kitchen sync and an audit trail.
// Requires migration 015_bill_adjustments.sql.

import { createClient } from "@/lib/supabase/client";

export const TAX_RATE = 0.05;

export const VOID_REASONS = [
  "Customer cancelled",
  "Entered by mistake",
  "Item unavailable",
  "Quality issue / complaint",
  "Long wait",
  "Other",
] as const;

export type KitchenStage = "new" | "preparing" | "ready" | "served";

/** Roles allowed to void food that the kitchen has already started, cancel started orders, or refund. */
export function canOverride(role: string | null | undefined) {
  return role === "owner" || role === "manager";
}

// ─── Kitchen status for an order ──────────────────────────────────────────────

export interface KitchenSummary {
  newCount: number;
  preparing: number;
  ready: number;
  served: number;
  /** Not yet served (new + preparing + ready) */
  unserved: number;
}

export async function getKitchenSummary(orderId: string): Promise<KitchenSummary> {
  const sb = createClient();
  const { data } = await sb
    .from("kitchen_orders")
    .select("status")
    .eq("order_id", orderId)
    .in("status", ["new", "preparing", "ready", "served"]);
  const rows = data ?? [];
  const newCount = rows.filter(r => r.status === "new").length;
  const preparing = rows.filter(r => r.status === "preparing").length;
  const ready = rows.filter(r => r.status === "ready").length;
  const served = rows.filter(r => r.status === "served").length;
  return { newCount, preparing, ready, served, unserved: newCount + preparing + ready };
}

export function unservedMessage(k: KitchenSummary) {
  const parts = [
    k.newCount && `${k.newCount} not started`,
    k.preparing && `${k.preparing} preparing`,
    k.ready && `${k.ready} ready to serve`,
  ].filter(Boolean);
  return `${k.unserved} kitchen order${k.unserved > 1 ? "s" : ""} not served yet (${parts.join(", ")})`;
}

// ─── Internal helpers ────────────────────────────────────────────────────────

interface KitchenItemRow {
  id: string; name: string; quantity: number; is_void: boolean | null; order_item_id: string | null;
  kitchen_order_id: string; kitchen_orders: { id: string; status: string } | null;
}

const STAGE_ORDER: Record<string, number> = { new: 0, preparing: 1, ready: 2, served: 3 };

/** Recompute order totals from its active items. Keeps any discount / tip already on the order. */
async function recomputeTotals(orderId: string) {
  const sb = createClient();
  const [{ data: items }, { data: order }] = await Promise.all([
    sb.from("order_items").select("total, status").eq("order_id", orderId),
    sb.from("orders").select("discount_amount, tip, total").eq("id", orderId).single(),
  ]);
  const subtotal = (items ?? [])
    .filter(i => (i as { status?: string }).status !== "void")
    .reduce((s, i) => s + Number(i.total ?? 0), 0);
  const discount = Math.min(Number(order?.discount_amount ?? 0), subtotal);
  const tax = (subtotal - discount) * TAX_RATE;
  const tip = subtotal > 0 ? Number(order?.tip ?? 0) : 0;
  const total = Math.max(0, subtotal - discount + tax + tip);
  await sb.from("orders").update({ subtotal, tax_amount: tax, discount_amount: discount, tip, total }).eq("id", orderId);
  return { subtotal, tax, total, previousTotal: Number(order?.total ?? 0) };
}

/**
 * Remove `qty` of an item from the kitchen tickets for this order.
 * Prefers tickets the kitchen hasn't started (new → preparing → ready → served).
 * Returns the earliest-stage ticket status touched.
 */
async function voidInKitchen(orderId: string, orderItemId: string, name: string, qty: number): Promise<KitchenStage | null> {
  const sb = createClient();
  const { data } = await sb
    .from("kitchen_order_items")
    .select("id, name, quantity, is_void, order_item_id, kitchen_order_id, kitchen_orders!inner(id, status, order_id)")
    .eq("kitchen_orders.order_id", orderId);
  const rows = ((data ?? []) as unknown as KitchenItemRow[])
    .filter(r => !r.is_void && r.kitchen_orders?.status !== "cancelled")
    .filter(r => r.order_item_id ? r.order_item_id === orderItemId : r.name === name)
    .sort((a, b) => (STAGE_ORDER[a.kitchen_orders?.status ?? "new"] ?? 0) - (STAGE_ORDER[b.kitchen_orders?.status ?? "new"] ?? 0));

  let remaining = qty;
  let stage: KitchenStage | null = null;
  const touchedTickets = new Set<string>();
  for (const r of rows) {
    if (remaining <= 0) break;
    stage ??= (r.kitchen_orders?.status as KitchenStage) ?? "new";
    touchedTickets.add(r.kitchen_order_id);
    if (r.quantity <= remaining) {
      await sb.from("kitchen_order_items").update({ is_void: true }).eq("id", r.id);
      remaining -= r.quantity;
    } else {
      await sb.from("kitchen_order_items").update({ quantity: r.quantity - remaining }).eq("id", r.id);
      remaining = 0;
    }
  }

  // A ticket with nothing left to cook is cancelled (unless it was already served)
  for (const ticketId of touchedTickets) {
    const { data: left } = await sb.from("kitchen_order_items").select("id").eq("kitchen_order_id", ticketId).eq("is_void", false);
    if (!left?.length) {
      await sb.from("kitchen_orders").update({ status: "cancelled" }).eq("id", ticketId).neq("status", "served");
    }
  }
  return stage;
}

/** What stage is this item at in the kitchen? (for permission checks before voiding) */
export async function kitchenStageForItem(orderId: string, orderItemId: string, name: string): Promise<KitchenStage | null> {
  const sb = createClient();
  const { data } = await sb
    .from("kitchen_order_items")
    .select("name, is_void, order_item_id, kitchen_orders!inner(status, order_id)")
    .eq("kitchen_orders.order_id", orderId);
  const rows = ((data ?? []) as unknown as { name: string; is_void: boolean | null; order_item_id: string | null; kitchen_orders: { status: string } }[])
    .filter(r => !r.is_void && r.kitchen_orders.status !== "cancelled")
    .filter(r => r.order_item_id ? r.order_item_id === orderItemId : r.name === name);
  if (!rows.length) return null;
  // The least-advanced ticket is what a void would hit first
  return rows.map(r => r.kitchen_orders.status as KitchenStage)
    .sort((a, b) => STAGE_ORDER[a] - STAGE_ORDER[b])[0];
}

// ─── Public actions ───────────────────────────────────────────────────────────

export interface VoidInput {
  orderId: string;
  outletId: string;
  item: { id: string; name: string; quantity: number; unit_price: number };
  qty: number;
  reason: string;
  note?: string;
  staffName: string;
  /** For paid orders: record a refund of the difference */
  refundMethod?: string;
}

/** Void some or all of one bill line. Syncs the kitchen, recomputes totals, logs it. */
export async function voidOrderItem(input: VoidInput) {
  const sb = createClient();
  const { data: row, error } = await sb.from("order_items").select("*").eq("id", input.item.id).single();
  if (error || !row) return { error: error?.message ?? "Item not found — reload and try again", stage: null };
  if ((row as { status?: string }).status === "void") return { error: "This item is already void", stage: null };

  const lineQty = Number(row.quantity);
  const qty = Math.max(1, Math.min(input.qty, lineQty));
  const unit = Number(row.unit_price);
  const now = new Date().toISOString();
  const voidMeta = { status: "void", void_reason: input.reason, voided_at: now, voided_by: input.staffName };

  if (qty >= lineQty) {
    const { error: e } = await sb.from("order_items").update(voidMeta).eq("id", row.id);
    if (e) return { error: e.message.includes("status") ? "Run migration 015 in Supabase to enable voids" : e.message, stage: null };
  } else {
    const { error: e } = await sb.from("order_items").update({ quantity: lineQty - qty, total: (lineQty - qty) * unit }).eq("id", row.id);
    if (e) return { error: e.message, stage: null };
    await sb.from("order_items").insert({
      order_id: input.orderId, menu_item_id: row.menu_item_id ?? null, name: row.name,
      quantity: qty, unit_price: unit, total: qty * unit, variant: row.variant ?? null, ...voidMeta,
    });
  }

  const stage = await voidInKitchen(input.orderId, row.id, row.name, qty);
  const totals = await recomputeTotals(input.orderId);

  await sb.from("order_adjustments").insert({
    order_id: input.orderId, outlet_id: input.outletId, kind: "void_item",
    item_name: row.name, quantity: qty, amount: qty * unit,
    reason: input.reason, note: input.note || null, kitchen_stage: stage, staff_name: input.staffName,
  });

  if (input.refundMethod) await recordRefund(input.orderId, input.outletId, totals.previousTotal - totals.total, input);

  return { error: null, stage, ...totals };
}

/** Cancel a whole order: void every active line, cancel kitchen tickets, free the table. */
export async function cancelOrder(input: {
  orderId: string; outletId: string; tableId?: string | null;
  reason: string; note?: string; staffName: string; refundMethod?: string;
}) {
  const sb = createClient();
  const now = new Date().toISOString();
  const { data: order } = await sb.from("orders").select("total, payment_status").eq("id", input.orderId).single();
  const { data: items } = await sb.from("order_items").select("*").eq("order_id", input.orderId);
  const active = (items ?? []).filter(i => (i as { status?: string }).status !== "void");

  const { error } = await sb.from("order_items")
    .update({ status: "void", void_reason: input.reason, voided_at: now, voided_by: input.staffName })
    .eq("order_id", input.orderId).neq("status", "void");
  if (error) return { error: error.message.includes("status") ? "Run migration 015 in Supabase to enable cancellations" : error.message };

  const { data: tickets } = await sb.from("kitchen_orders").select("id, status").eq("order_id", input.orderId);
  for (const t of tickets ?? []) {
    await sb.from("kitchen_order_items").update({ is_void: true }).eq("kitchen_order_id", t.id);
    if (t.status !== "served") await sb.from("kitchen_orders").update({ status: "cancelled" }).eq("id", t.id);
  }

  const wasPaid = order?.payment_status === "paid" || order?.payment_status === "partially_refunded";
  await sb.from("orders").update({
    status: "cancelled", cancel_reason: input.reason, cancelled_at: now, cancelled_by: input.staffName,
    subtotal: 0, tax_amount: 0, discount_amount: 0, tip: 0, total: 0,
    ...(wasPaid ? {} : { payment_status: "cancelled" }),
  }).eq("id", input.orderId);

  if (input.tableId) {
    await sb.from("restaurant_tables").update({ status: "available", occupied_since: null, current_order_id: null }).eq("id", input.tableId);
    await sb.from("table_sessions").update({ vacated_at: now }).eq("order_id", input.orderId).is("vacated_at", null);
  }

  await sb.from("order_adjustments").insert({
    order_id: input.orderId, outlet_id: input.outletId, kind: "cancel_order",
    quantity: active.reduce((s, i) => s + Number(i.quantity), 0),
    amount: active.reduce((s, i) => s + Number(i.total), 0),
    reason: input.reason, note: input.note || null, staff_name: input.staffName,
  });

  if (wasPaid && input.refundMethod) await recordRefund(input.orderId, input.outletId, Number(order?.total ?? 0), input);
  return { error: null };
}

async function recordRefund(
  orderId: string, outletId: string, amount: number,
  input: { reason: string; note?: string; staffName: string; refundMethod?: string },
) {
  if (amount <= 0.005) return;
  const sb = createClient();
  const { data: o } = await sb.from("orders").select("refunded_amount, total").eq("id", orderId).single();
  const refunded = Number(o?.refunded_amount ?? 0) + amount;
  await sb.from("orders").update({
    refunded_amount: refunded,
    payment_status: Number(o?.total ?? 0) <= 0.005 ? "refunded" : "partially_refunded",
  }).eq("id", orderId);
  await sb.from("order_adjustments").insert({
    order_id: orderId, outlet_id: outletId, kind: "refund", amount,
    reason: input.reason, note: input.note || null, refund_method: input.refundMethod, staff_name: input.staffName,
  });
}

export interface Adjustment {
  id: string; kind: "void_item" | "cancel_order" | "refund"; item_name: string | null; quantity: number | null;
  amount: number; reason: string; note: string | null; kitchen_stage: string | null;
  refund_method: string | null; staff_name: string | null; created_at: string;
}

export async function getAdjustments(orderId: string): Promise<Adjustment[]> {
  const sb = createClient();
  const { data } = await sb.from("order_adjustments").select("*").eq("order_id", orderId).order("created_at", { ascending: false });
  return (data ?? []) as Adjustment[];
}
