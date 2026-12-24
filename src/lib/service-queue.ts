"use client";

// Live "service queue": every kitchen ticket from today, grouped by channel and stage,
// so front-of-house can see what is waiting to be served / collected / picked up.

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export type Channel = "dine_in" | "takeaway" | "delivery";
export type Stage = "in_kitchen" | "ready" | "handed_over";

export interface QueueTicket {
  id: string;
  orderId: string | null;
  orderNumber: string;
  tableName: string;
  channel: Channel;
  /** Came from the guest QR menu */
  qr: boolean;
  stage: Stage;
  kitchenStatus: string;
  customerName: string | null;
  customerPhone: string | null;
  items: { name: string; quantity: number }[];
  createdAt: string;
  readyAt: string | null;
  servedAt: string | null;
}

export const CHANNEL_LABEL: Record<Channel, string> = { dine_in: "Dine-in", takeaway: "Takeaway", delivery: "Delivery" };

/** What "handing over" means per channel */
export const HANDOVER: Record<Channel, { action: string; done: string; waiting: string }> = {
  dine_in:  { action: "Mark served",        done: "Served",              waiting: "Ready to serve" },
  takeaway: { action: "Handed to customer", done: "Given to customer",   waiting: "Ready for collection" },
  delivery: { action: "Picked up by rider", done: "Out for delivery",    waiting: "Waiting for rider" },
};

export interface QueueCounts {
  inKitchen: number;
  dineInReady: number;
  takeawayReady: number;
  deliveryReady: number;
  takeawayInKitchen: number;
  deliveryInKitchen: number;
  /** All ready-and-waiting */
  waiting: number;
}

export function countQueue(t: QueueTicket[]): QueueCounts {
  const c = (ch: Channel | null, st: Stage) => t.filter(x => (ch === null || x.channel === ch) && x.stage === st).length;
  return {
    inKitchen: c(null, "in_kitchen"),
    dineInReady: c("dine_in", "ready"),
    takeawayReady: c("takeaway", "ready"),
    deliveryReady: c("delivery", "ready"),
    takeawayInKitchen: c("takeaway", "in_kitchen"),
    deliveryInKitchen: c("delivery", "in_kitchen"),
    waiting: c(null, "ready"),
  };
}

interface Row {
  id: string; order_id: string | null; order_number: string; table_name: string; source: string | null;
  status: string; customer_name: string | null; customer_phone: string | null;
  created_at: string; ready_at: string | null; served_at: string | null;
  orders: { type: string | null; customer_name: string | null; customer_phone: string | null } | null;
  kitchen_order_items: { name: string; quantity: number; is_void?: boolean | null }[] | null;
}

function toTicket(r: Row): QueueTicket {
  const type = r.orders?.type ?? (r.table_name === "Takeaway" ? "takeaway" : r.table_name === "Delivery" ? "delivery" : "dine_in");
  const channel: Channel = type === "takeaway" || type === "delivery" ? type : "dine_in";
  const stage: Stage = r.status === "served" ? "handed_over" : r.status === "ready" ? "ready" : "in_kitchen";
  return {
    id: r.id, orderId: r.order_id, orderNumber: r.order_number, tableName: r.table_name,
    channel, qr: r.source === "qr", stage, kitchenStatus: r.status,
    customerName: r.customer_name ?? r.orders?.customer_name ?? null,
    customerPhone: r.customer_phone ?? r.orders?.customer_phone ?? null,
    items: (r.kitchen_order_items ?? []).filter(i => !i.is_void).map(i => ({ name: i.name, quantity: Number(i.quantity) })),
    createdAt: r.created_at, readyAt: r.ready_at, servedAt: r.served_at,
  };
}

export function useServiceQueue(outletId: string | null | undefined) {
  const [tickets, setTickets] = useState<QueueTicket[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchTickets = useCallback(async () => {
    if (!outletId) return [];
    const since = new Date(); since.setHours(0, 0, 0, 0);
    const { data } = await createClient()
      .from("kitchen_orders")
      .select("*, orders(type, customer_name, customer_phone), kitchen_order_items(*)")
      .eq("outlet_id", outletId)
      .gte("created_at", since.toISOString())
      .in("status", ["new", "preparing", "ready", "served"])
      .order("created_at", { ascending: true });
    return ((data ?? []) as unknown as Row[]).map(toTicket);
  }, [outletId]);

  useEffect(() => {
    if (!outletId) return;
    let cancelled = false;
    const refresh = () => fetchTickets().then(t => { if (!cancelled) { setTickets(t); setLoading(false); } });
    refresh();
    const sb = createClient();
    const channel = sb.channel(`service-queue-${outletId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "kitchen_orders", filter: `outlet_id=eq.${outletId}` }, refresh)
      .subscribe();
    return () => { cancelled = true; sb.removeChannel(channel); };
  }, [outletId, fetchTickets]);

  /** Food left the counter: served at the table, given to the customer, or picked up by the rider */
  const handOver = useCallback(async (id: string) => {
    const servedAt = new Date().toISOString();
    setTickets(prev => prev.map(t => t.id === id ? { ...t, stage: "handed_over", kitchenStatus: "served", servedAt } : t));
    const { error } = await createClient().from("kitchen_orders").update({ status: "served", served_at: servedAt }).eq("id", id);
    if (error) setTickets(await fetchTickets());
    return error;
  }, [fetchTickets]);

  /** Undo a mistaken hand-over */
  const undoHandOver = useCallback(async (id: string) => {
    setTickets(prev => prev.map(t => t.id === id ? { ...t, stage: "ready", kitchenStatus: "ready", servedAt: null } : t));
    const { error } = await createClient().from("kitchen_orders").update({ status: "ready", served_at: null }).eq("id", id);
    if (error) setTickets(await fetchTickets());
    return error;
  }, [fetchTickets]);

  return { tickets, loading, counts: countQueue(tickets), handOver, undoHandOver };
}
