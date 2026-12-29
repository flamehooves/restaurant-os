"use client";

// Items sold this calendar month, for the Tea Shop Free limit (src/lib/plans.ts).
// Uses the items_sold_this_month RPC (migration 021); before it, counts in the browser.
import { createClient } from "@/lib/supabase/client";

export async function itemsSoldThisMonth(outletId: string): Promise<number> {
  const sb = createClient();
  const rpc = await sb.rpc("items_sold_this_month", { p_outlet: outletId });
  if (!rpc.error && typeof rpc.data === "number") return rpc.data;

  const start = new Date(); start.setDate(1); start.setHours(0, 0, 0, 0);
  let sold = 0;
  for (let page = 0; page < 20; page++) {
    const { data, error } = await sb.from("order_items")
      .select("quantity, status, orders!inner(outlet_id, created_at, status)")
      .eq("orders.outlet_id", outletId)
      .gte("orders.created_at", start.toISOString())
      .range(page * 1000, page * 1000 + 999);
    if (error || !data) break;
    for (const r of data as { quantity: number; status?: string | null; orders: { status?: string | null } | { status?: string | null }[] }[]) {
      const o = Array.isArray(r.orders) ? r.orders[0] : r.orders;
      if (r.status === "void" || o?.status === "draft" || o?.status === "cancelled") continue;
      sold += r.quantity ?? 0;
    }
    if (data.length < 1000) break;
  }
  return sold;
}
