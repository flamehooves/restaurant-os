import { createClient } from "@/lib/supabase/client";

// ─────────────────────────────────────────────
// Organizations
// ─────────────────────────────────────────────
export async function getOrganization(id: string) {
  const sb = createClient();
  const { data } = await sb.from("organizations").select("*").eq("id", id).single();
  return data;
}

export async function updateOrganization(id: string, data: Record<string, unknown>) {
  const sb = createClient();
  const { error } = await sb.from("organizations").update(data).eq("id", id);
  return error;
}

// ─────────────────────────────────────────────
// Outlets
// ─────────────────────────────────────────────
export async function getOutlets(orgId: string) {
  const sb = createClient();
  const { data } = await sb.from("outlets").select("*").eq("organization_id", orgId).order("created_at");
  return data ?? [];
}

export async function createOutlet(orgId: string, payload: { name: string; address?: string; city?: string }) {
  const sb = createClient();
  const { data, error } = await sb.from("outlets").insert({ organization_id: orgId, ...payload }).select().single();
  return { data, error };
}

export async function updateOutlet(id: string, payload: Record<string, unknown>) {
  const sb = createClient();
  const { error } = await sb.from("outlets").update(payload).eq("id", id);
  return error;
}

export async function deleteOutlet(id: string) {
  const sb = createClient();
  const { error } = await sb.from("outlets").delete().eq("id", id);
  return error;
}

// ─────────────────────────────────────────────
// Staff
// ─────────────────────────────────────────────
export async function getStaff(orgId: string) {
  const sb = createClient();
  const { data } = await sb.from("staff").select("*").eq("organization_id", orgId).order("created_at");
  return data ?? [];
}

export async function updateStaffRole(id: string, role: string) {
  const sb = createClient();
  const { error } = await sb.from("staff").update({ role }).eq("id", id);
  return error;
}

export async function setStaffActive(id: string, isActive: boolean) {
  const sb = createClient();
  const { error } = await sb.from("staff").update({ is_active: isActive }).eq("id", id);
  return error;
}

// ─────────────────────────────────────────────
// Invitations
// ─────────────────────────────────────────────
export async function getPendingInvitations(orgId: string) {
  const sb = createClient();
  const { data } = await sb
    .from("invitations")
    .select("*")
    .eq("organization_id", orgId)
    .is("accepted_at", null)
    .order("created_at", { ascending: false });
  return data ?? [];
}

export async function createInvitation(payload: {
  organization_id: string;
  outlet_id: string;
  email: string;
  role: string;
  invited_by: string;
}) {
  const sb = createClient();
  const { data, error } = await sb.from("invitations").insert(payload).select().single();
  return { data, error };
}

export async function cancelInvitation(id: string) {
  const sb = createClient();
  const { error } = await sb.from("invitations").delete().eq("id", id);
  return error;
}

// ─────────────────────────────────────────────
// Menu Categories
// ─────────────────────────────────────────────
export async function getMenuCategories(orgId: string) {
  const sb = createClient();
  const { data } = await sb.from("menu_categories").select("*").eq("organization_id", orgId).order("sort_order");
  return data ?? [];
}

export async function createMenuCategory(orgId: string, name: string, sortOrder: number) {
  const sb = createClient();
  const { data, error } = await sb
    .from("menu_categories")
    .insert({ organization_id: orgId, name, sort_order: sortOrder })
    .select()
    .single();
  return { data, error };
}

export async function updateMenuCategory(id: string, name: string) {
  const sb = createClient();
  const { error } = await sb.from("menu_categories").update({ name }).eq("id", id);
  return error;
}

export async function deleteMenuCategory(id: string) {
  const sb = createClient();
  const { error } = await sb.from("menu_categories").delete().eq("id", id);
  return error;
}

// ─────────────────────────────────────────────
// Menu Items
// ─────────────────────────────────────────────
export interface MenuItemPayload {
  category_id: string;
  item_code: number;
  name: string;
  description?: string;
  price: number;
  image_url?: string;
  is_available?: boolean;
  is_popular?: boolean;
  /** Prep station (migration 016), e.g. "Tea"; null = no prep */
  station?: string | null;
}

export async function getMenuItems(orgId: string) {
  const sb = createClient();
  const { data } = await sb
    .from("menu_items")
    .select("*, menu_categories(name)")
    .eq("organization_id", orgId)
    .order("item_code");
  return data ?? [];
}

export async function createMenuItem(orgId: string, payload: MenuItemPayload) {
  const sb = createClient();
  const { data, error } = await sb
    .from("menu_items")
    .insert({ organization_id: orgId, ...payload })
    .select()
    .single();
  return { data, error };
}

export async function updateMenuItem(id: string, payload: Partial<MenuItemPayload>) {
  const sb = createClient();
  const { error } = await sb.from("menu_items").update(payload).eq("id", id);
  return error;
}

export async function deleteMenuItem(id: string) {
  const sb = createClient();
  const { error } = await sb.from("menu_items").delete().eq("id", id);
  return error;
}

export async function toggleMenuItemAvailability(id: string, available: boolean) {
  const sb = createClient();
  const { error } = await sb.from("menu_items").update({ is_available: available }).eq("id", id);
  return error;
}

// ─────────────────────────────────────────────
// Restaurant Tables
// ─────────────────────────────────────────────
export async function getRestaurantTables(outletId: string) {
  const sb = createClient();
  const { data } = await sb.from("restaurant_tables").select("*").eq("outlet_id", outletId).order("number");
  return data ?? [];
}

export async function createRestaurantTable(
  outletId: string,
  payload: { number: string; section?: string; capacity?: number }
) {
  const sb = createClient();
  const { data, error } = await sb
    .from("restaurant_tables")
    .insert({ outlet_id: outletId, ...payload })
    .select()
    .single();
  return { data, error };
}

export async function updateRestaurantTable(
  id: string,
  payload: { number?: string; section?: string; capacity?: number; status?: string }
) {
  const sb = createClient();
  const { error } = await sb.from("restaurant_tables").update(payload).eq("id", id);
  return error;
}

export async function deleteRestaurantTable(id: string) {
  const sb = createClient();
  const { error } = await sb.from("restaurant_tables").delete().eq("id", id);
  return error;
}

export async function markTableOccupied(
  tableId: string,
  outletId: string,
  tableNumber: string,
  orderId: string,
  orderNumber: string
) {
  const sb = createClient();
  const now = new Date().toISOString();
  await sb.from("restaurant_tables").update({
    status: "occupied",
    occupied_since: now,
    current_order_id: orderId,
  }).eq("id", tableId);
  const { data, error } = await sb.from("table_sessions").insert({
    outlet_id: outletId,
    table_id: tableId,
    table_number: tableNumber,
    order_id: orderId,
    order_number: orderNumber,
    occupied_at: now,
  }).select().single();
  return { data, error };
}

export async function markTableFree(tableId: string) {
  const sb = createClient();
  const now = new Date().toISOString();
  await sb.from("restaurant_tables").update({
    status: "available",
    occupied_since: null,
    current_order_id: null,
  }).eq("id", tableId);
  await sb.from("table_sessions").update({ vacated_at: now }).eq("table_id", tableId).is("vacated_at", null);
}

export async function markSessionServed(orderId: string) {
  const sb = createClient();
  await sb.from("table_sessions")
    .update({ first_served_at: new Date().toISOString() })
    .eq("order_id", orderId)
    .is("first_served_at", null);
}

export async function getTableSessions(
  outletId: string,
  opts?: { days?: number; limit?: number }
) {
  const sb = createClient();
  let q = sb
    .from("table_sessions")
    .select("*")
    .eq("outlet_id", outletId)
    .not("vacated_at", "is", null)
    .order("occupied_at", { ascending: false });
  if (opts?.days) {
    const from = new Date();
    from.setDate(from.getDate() - opts.days);
    q = q.gte("occupied_at", from.toISOString());
  }
  if (opts?.limit) q = q.limit(opts.limit);
  const { data } = await q;
  return data ?? [];
}

// ─────────────────────────────────────────────
// Draft / Tab Orders
// ─────────────────────────────────────────────

export interface DraftItem {
  id: string;
  name: string;
  quantity: number;
  unit_price: number;
  total: number;
  notes?: string | null;
}

export interface DraftOrder {
  id: string;
  order_number: string;
  table_number: string;
  customer_name: string | null;
  customer_phone: string | null;
  customer_id: string | null;
  subtotal: number;
  tax_amount: number;
  discount_amount: number;
  tip: number;
  total: number;
  items: DraftItem[];
}

/** Returns the open draft (status='draft') for a given table, or null. */
export async function getActiveDraftForTable(
  outletId: string,
  tableNumber: string
): Promise<DraftOrder | null> {
  const sb = createClient();
  const { data } = await sb
    .from("orders")
    .select("*, order_items(*)")
    .eq("outlet_id", outletId)
    .eq("table_number", tableNumber)
    .eq("status", "draft")
    .order("created_at", { ascending: false })
    .limit(1)
    .single();
  if (!data) return null;
  const row = data as Record<string, unknown>;
  return {
    id:            data.id,
    order_number:  data.order_number,
    table_number:  data.table_number,
    customer_name: data.customer_name as string | null,
    customer_phone: data.customer_phone as string | null,
    customer_id:   data.customer_id as string | null,
    subtotal:      Number(row.subtotal ?? 0),
    tax_amount:    Number(row.tax_amount ?? 0),
    discount_amount: Number(row.discount_amount ?? 0),
    tip:           Number(row.tip ?? 0),
    total:         Number(row.total ?? 0),
    // Voided lines stay in the DB for the audit trail but are not part of the tab
    items:         ((row.order_items as (DraftItem & { status?: string })[]) ?? [])
      .filter(i => i.status !== "void")
      .map(i => ({ id: i.id, name: i.name, quantity: Number(i.quantity), unit_price: Number(i.unit_price), total: Number(i.total), notes: i.notes ?? null })),
  };
}

/**
 * Inserts kitchen ticket lines linked to their bill lines (order_item_id, migration 015).
 * Falls back to unlinked lines if the column doesn't exist yet.
 */
async function insertKitchenItems(
  kitchenOrderId: string,
  lines: { name: string; quantity: number; orderItemId?: string; notes?: string | null }[],
) {
  const sb = createClient();
  const linked = lines.map(l => ({ kitchen_order_id: kitchenOrderId, name: l.name, quantity: l.quantity, notes: l.notes || null, order_item_id: l.orderItemId ?? null }));
  const { error } = await sb.from("kitchen_order_items").insert(linked);
  if (error) {
    await sb.from("kitchen_order_items").insert(lines.map(l => ({ kitchen_order_id: kitchenOrderId, name: l.name, quantity: l.quantity, notes: l.notes || null })));
  }
}

/** Creates a new draft order + first kitchen order. Returns the draft. */
export async function openTableTab(payload: {
  outletId: string;
  orgId: string;
  orderNumber: string;
  tableNumber: string;
  tableId: string;
  staffName: string;
  customerName?: string;
  customerPhone?: string;
  customerId?: string;
  items: { name: string; quantity: number; unitPrice: number; total: number; notes?: string | null }[];
}) {
  const sb = createClient();
  const now = new Date().toISOString();
  const subtotal = payload.items.reduce((s, i) => s + i.total, 0);
  const tax      = subtotal * 0.05;
  const total    = subtotal + tax;

  // 1. Create draft order
  const { data: order, error } = await sb.from("orders").insert({
    outlet_id:      payload.outletId,
    order_number:   payload.orderNumber,
    type:           "dine_in",
    status:         "draft",
    table_number:   payload.tableNumber,
    customer_id:    payload.customerId ?? null,
    customer_name:  payload.customerName ?? null,
    customer_phone: payload.customerPhone ?? null,
    source:         "pos",
    subtotal,
    tax_amount:     tax,
    discount_amount: 0,
    tip:            0,
    total,
    payment_status: "pending",
    cashier_name:   payload.staffName,
  }).select().single();
  if (error || !order) return { draft: null, error };

  // 2. Order items
  const { data: insertedItems } = await sb.from("order_items").insert(
    payload.items.map(i => ({
      order_id:   order.id,
      name:       i.name,
      quantity:   i.quantity,
      unit_price: i.unitPrice,
      total:      i.total,
      notes:      i.notes || null,
    }))
  ).select("id");

  // 3. Kitchen order
  const { data: ko } = await sb.from("kitchen_orders").insert({
    order_id:     order.id,
    outlet_id:    payload.outletId,
    order_number: payload.orderNumber,
    table_name:   `Table ${payload.tableNumber}`,
    source:       "pos",
    status:       "new",
    customer_name: payload.customerName ?? null,
    customer_phone: payload.customerPhone ?? null,
    priority:     "normal",
  }).select().single();

  if (ko) {
    await insertKitchenItems(ko.id, payload.items.map((i, idx) => ({ name: i.name, quantity: i.quantity, notes: i.notes, orderItemId: insertedItems?.[idx]?.id })));
  }

  // 4. Mark table occupied + open session
  await sb.from("restaurant_tables").update({
    status:           "occupied",
    occupied_since:   now,
    current_order_id: order.id,
  }).eq("id", payload.tableId);

  await sb.from("table_sessions").insert({
    outlet_id:    payload.outletId,
    table_id:     payload.tableId,
    table_number: payload.tableNumber,
    order_id:     order.id,
    order_number: payload.orderNumber,
    occupied_at:  now,
  });

  const draft: DraftOrder = {
    id:            order.id,
    order_number:  order.order_number,
    table_number:  payload.tableNumber,
    customer_name: payload.customerName ?? null,
    customer_phone: payload.customerPhone ?? null,
    customer_id:   payload.customerId ?? null,
    subtotal,
    tax_amount:    tax,
    discount_amount: 0,
    tip:           0,
    total,
    items: payload.items.map((i, idx) => ({
      id: insertedItems?.[idx]?.id ?? `local-${idx}`,
      name: i.name,
      quantity: i.quantity,
      unit_price: i.unitPrice,
      total: i.total,
    })),
  };
  return { draft, error: null };
}

/** Adds another round of items to an existing draft. Creates a new kitchen order. */
export async function addRoundToTab(payload: {
  orderId: string;
  outletId: string;
  orderNumber: string;
  tableNumber: string;
  staffName: string;
  items: { name: string; quantity: number; unitPrice: number; total: number; notes?: string | null }[];
  existingSubtotal: number;
}) {
  const sb = createClient();
  const roundSubtotal = payload.items.reduce((s, i) => s + i.total, 0);
  const newSubtotal   = payload.existingSubtotal + roundSubtotal;
  const newTax        = newSubtotal * 0.05;
  const newTotal      = newSubtotal + newTax;

  // Update order totals
  await sb.from("orders").update({
    subtotal:   newSubtotal,
    tax_amount: newTax,
    total:      newTotal,
  }).eq("id", payload.orderId);

  // Add order items
  const { data: insertedItems } = await sb.from("order_items").insert(
    payload.items.map(i => ({
      order_id:   payload.orderId,
      name:       i.name,
      quantity:   i.quantity,
      unit_price: i.unitPrice,
      total:      i.total,
      notes:      i.notes || null,
    }))
  ).select("id");

  // New kitchen order for this round
  const { data: ko } = await sb.from("kitchen_orders").insert({
    order_id:     payload.orderId,
    outlet_id:    payload.outletId,
    order_number: payload.orderNumber,
    table_name:   `Table ${payload.tableNumber}`,
    source:       "pos",
    status:       "new",
    priority:     "normal",
  }).select().single();

  if (ko) {
    await insertKitchenItems(ko.id, payload.items.map((i, idx) => ({ name: i.name, quantity: i.quantity, notes: i.notes, orderItemId: insertedItems?.[idx]?.id })));
  }

  return { newSubtotal, newTax, newTotal, itemIds: (insertedItems ?? []).map(r => r.id as string) };
}

/** Finalises a draft: marks paid, updates order, frees table. */
export async function finaliseTab(payload: {
  orderId: string;
  tableId: string;
  paymentMethod: string;
  staffName: string;
  discount: number;
  tip: number;
  subtotal: number;
}) {
  const sb = createClient();
  const taxable = payload.subtotal - payload.discount;
  const tax     = taxable * 0.05;
  const total   = taxable + tax + payload.tip;

  // Complete the order
  await sb.from("orders").update({
    status:          "completed",
    payment_status:  "paid",
    payment_method:  payload.paymentMethod,
    cashier_name:    payload.staffName,
    discount_amount: payload.discount,
    tip:             payload.tip,
    tax_amount:      tax,
    total,
  }).eq("id", payload.orderId);

  // Free the table
  await sb.from("restaurant_tables").update({
    status:           "available",
    occupied_since:   null,
    current_order_id: null,
  }).eq("id", payload.tableId);

  // Close session
  await sb.from("table_sessions").update({
    vacated_at: new Date().toISOString(),
  }).eq("order_id", payload.orderId).is("vacated_at", null);

  return { total };
}

// ─────────────────────────────────────────────
// Customers
// ─────────────────────────────────────────────
export async function getCustomers(orgId: string, opts?: { search?: string; tier?: string; limit?: number }) {
  const sb = createClient();
  let q = sb.from("customers").select("*").eq("organization_id", orgId).order("last_visit_at", { ascending: false });
  if (opts?.tier) q = q.eq("tier", opts.tier);
  if (opts?.search) q = q.or(`name.ilike.%${opts.search}%,phone.ilike.%${opts.search}%`);
  if (opts?.limit) q = q.limit(opts.limit);
  const { data } = await q;
  return data ?? [];
}

export async function getCustomerByPhone(orgId: string, phone: string) {
  const sb = createClient();
  const { data } = await sb.from("customers").select("*").eq("organization_id", orgId).eq("phone", phone).single();
  return data;
}

export async function createCustomer(
  orgId: string,
  payload: { name: string; phone: string; email?: string; is_demo?: boolean }
) {
  const sb = createClient();
  const { data, error } = await sb
    .from("customers")
    .insert({ organization_id: orgId, ...payload })
    .select()
    .single();
  return { data, error };
}

export async function updateCustomer(id: string, payload: Record<string, unknown>) {
  const sb = createClient();
  const { error } = await sb.from("customers").update(payload).eq("id", id);
  return error;
}

export async function deleteCustomer(id: string) {
  const sb = createClient();
  const { error } = await sb.from("customers").delete().eq("id", id);
  return error;
}

// ─────────────────────────────────────────────
// Orders
// ─────────────────────────────────────────────
export async function getOrders(outletId: string, opts?: { limit?: number; status?: string; fromDate?: string }) {
  const sb = createClient();
  let q = sb
    .from("orders")
    .select("*, order_items(*)")
    .eq("outlet_id", outletId)
    .order("created_at", { ascending: false });
  if (opts?.status) q = q.eq("status", opts.status);
  if (opts?.fromDate) q = q.gte("created_at", opts.fromDate);
  if (opts?.limit) q = q.limit(opts.limit);
  const { data } = await q;
  return data ?? [];
}

export async function getOrder(id: string) {
  const sb = createClient();
  const { data } = await sb.from("orders").select("*, order_items(*)").eq("id", id).single();
  return data;
}

export async function updateOrderStatus(id: string, status: string) {
  const sb = createClient();
  const { error } = await sb
    .from("orders")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", id);
  return error;
}

export async function getDailyRevenue(outletId: string, date: Date) {
  const sb = createClient();
  const start = new Date(date); start.setHours(0, 0, 0, 0);
  const end = new Date(date); end.setHours(23, 59, 59, 999);
  const { data } = await sb
    .from("orders")
    .select("total, payment_status")
    .eq("outlet_id", outletId)
    .eq("payment_status", "paid")
    .gte("created_at", start.toISOString())
    .lte("created_at", end.toISOString());
  const total = (data ?? []).reduce((sum, o) => sum + Number(o.total ?? 0), 0);
  return total;
}

// ─────────────────────────────────────────────
// Kitchen Orders
// ─────────────────────────────────────────────
export async function getKitchenOrders(outletId: string, statuses?: string[]) {
  const sb = createClient();
  let q = sb
    .from("kitchen_orders")
    .select("*, kitchen_order_items(*)")
    .eq("outlet_id", outletId)
    .order("created_at");
  if (statuses?.length) q = q.in("status", statuses);
  const { data } = await q;
  return data ?? [];
}

export async function advanceKitchenOrder(id: string, from: string) {
  const sb = createClient();
  const next = from === "new" ? "preparing" : from === "preparing" ? "ready" : "served";
  const update: Record<string, string> = { status: next };
  if (next === "preparing") update.accepted_at = new Date().toISOString();
  if (next === "ready") update.ready_at = new Date().toISOString();
  const { error } = await sb.from("kitchen_orders").update(update).eq("id", id);
  return { next, error };
}

/** Merges all items from one draft into another table's draft, then frees the source table. */
export async function mergeTabToTable(payload: {
  fromOrderId: string;
  fromTableId: string;
  toOrderId: string;
  toTableId: string;
}) {
  const sb = createClient();

  // 1. Get source order items
  const { data: fromItems } = await sb
    .from("order_items")
    .select("name, quantity, unit_price, total, notes")
    .eq("order_id", payload.fromOrderId);

  // 2. Get source order subtotal
  const { data: fromOrder } = await sb
    .from("orders")
    .select("subtotal")
    .eq("id", payload.fromOrderId)
    .single();

  if (!fromItems || !fromOrder) return { error: "Source order not found" };

  // 3. Copy items to target order
  if (fromItems.length > 0) {
    await sb.from("order_items").insert(
      fromItems.map(i => ({ ...i, order_id: payload.toOrderId }))
    );
  }

  // 4. Update target order totals
  const { data: toOrder } = await sb
    .from("orders")
    .select("subtotal")
    .eq("id", payload.toOrderId)
    .single();

  const newSubtotal = Number(toOrder?.subtotal ?? 0) + Number(fromOrder.subtotal ?? 0);
  const newTax = newSubtotal * 0.05;
  const newTotal = newSubtotal + newTax;

  await sb.from("orders").update({
    subtotal: newSubtotal,
    tax_amount: newTax,
    total: newTotal,
  }).eq("id", payload.toOrderId);

  // 5. Cancel source order
  await sb.from("orders").update({ status: "cancelled" }).eq("id", payload.fromOrderId);

  // 6. Free source table
  await sb.from("restaurant_tables").update({
    status: "available",
    occupied_since: null,
    current_order_id: null,
  }).eq("id", payload.fromTableId);

  // 7. Close source table session
  await sb.from("table_sessions").update({
    vacated_at: new Date().toISOString(),
  }).eq("order_id", payload.fromOrderId).is("vacated_at", null);

  return { error: null, newSubtotal, newTotal };
}

// ─────────────────────────────────────────────
// Loyalty
// ─────────────────────────────────────────────
export async function getLoyaltyConfig(orgId: string) {
  const sb = createClient();
  const { data } = await sb.from("loyalty_config").select("*").eq("organization_id", orgId).single();
  return data;
}

export async function updateLoyaltyConfig(id: string, payload: Record<string, unknown>) {
  const sb = createClient();
  const { error } = await sb.from("loyalty_config").update(payload).eq("id", id);
  return error;
}

export async function getLoyaltyTiers(orgId: string) {
  const sb = createClient();
  const { data } = await sb.from("loyalty_tiers").select("*").eq("organization_id", orgId).order("sort_order");
  return data ?? [];
}

export async function updateLoyaltyTier(id: string, payload: Record<string, unknown>) {
  const sb = createClient();
  const { error } = await sb.from("loyalty_tiers").update(payload).eq("id", id);
  return error;
}

// ─────────────────────────────────────────────
// Referral Events
// ─────────────────────────────────────────────
export interface ReferralEvent {
  id: string;
  organization_id: string;
  referrer_id: string;
  referred_id: string | null;
  referral_code: string;
  status: "pending" | "completed" | "expired";
  referrer_bonus_pts: number;
  referred_bonus_pts: number;
  order_id: string | null;
  created_at: string;
  completed_at: string | null;
  referrer: { name: string; phone: string } | null;
  referred: { name: string; phone: string } | null;
}

export async function getReferralEvents(orgId: string): Promise<ReferralEvent[]> {
  const sb = createClient();
  const { data } = await sb
    .from("referral_events")
    .select(`
      *,
      referrer:customers!referrer_id(name, phone),
      referred:customers!referred_id(name, phone)
    `)
    .eq("organization_id", orgId)
    .order("created_at", { ascending: false })
    .limit(200);
  return (data ?? []) as ReferralEvent[];
}

export async function createReferralEvent(payload: {
  organization_id: string;
  referrer_id: string;
  referral_code: string;
  referrer_bonus_pts: number;
  referred_bonus_pts: number;
  referred_id?: string;
  order_id?: string;
  status?: "pending" | "completed" | "expired";
  completed_at?: string;
}) {
  const sb = createClient();
  const { data, error } = await sb
    .from("referral_events")
    .insert(payload)
    .select()
    .single();
  return { data, error };
}

export async function completeReferralEvent(
  id: string,
  referrerId: string,
  referredId: string,
  referrerBonusPts: number,
  orderId?: string
) {
  const sb = createClient();
  const now = new Date().toISOString();

  // Update the event
  const { error } = await sb
    .from("referral_events")
    .update({
      status: "completed",
      referred_id: referredId,
      order_id: orderId ?? null,
      completed_at: now,
    })
    .eq("id", id);
  if (error) return error;

  // Increment referrer's referral_count and add bonus points
  const { data: referrer } = await sb
    .from("customers")
    .select("loyalty_points, referral_count")
    .eq("id", referrerId)
    .single();
  if (referrer) {
    await sb
      .from("customers")
      .update({
        referral_count: (referrer.referral_count ?? 0) + 1,
        loyalty_points: (referrer.loyalty_points ?? 0) + referrerBonusPts,
      })
      .eq("id", referrerId);
  }

  return null;
}

export async function adjustCustomerPoints(customerId: string, delta: number) {
  const sb = createClient();
  const { data: customer } = await sb
    .from("customers")
    .select("loyalty_points")
    .eq("id", customerId)
    .single();
  if (!customer) return new Error("Customer not found");
  const newPoints = Math.max(0, (customer.loyalty_points ?? 0) + delta);
  const { error } = await sb
    .from("customers")
    .update({ loyalty_points: newPoints })
    .eq("id", customerId);
  return error;
}

// ─────────────────────────────────────────────
// Waste Logs
// ─────────────────────────────────────────────
export interface WasteLogPayload {
  outlet_id: string;
  staff_id?: string;
  staff_name: string;
  item_name: string;
  menu_item_id?: string;
  quantity: number;
  unit: string;
  reason: string;
  cost: number;
  notes?: string;
  logged_at?: string;
}

export async function getWasteLogs(
  outletId: string,
  opts?: { fromDate?: string; toDate?: string; limit?: number }
) {
  const sb = createClient();
  let q = sb
    .from("waste_logs")
    .select("*")
    .eq("outlet_id", outletId)
    .order("logged_at", { ascending: false });
  if (opts?.fromDate) q = q.gte("logged_at", opts.fromDate);
  if (opts?.toDate)   q = q.lte("logged_at", opts.toDate);
  if (opts?.limit)    q = q.limit(opts.limit);
  const { data } = await q;
  return data ?? [];
}

export async function createWasteLog(payload: WasteLogPayload) {
  const sb = createClient();
  const { data, error } = await sb
    .from("waste_logs")
    .insert(payload)
    .select()
    .single();
  return { data, error };
}

export async function deleteWasteLog(id: string) {
  const sb = createClient();
  const { error } = await sb.from("waste_logs").delete().eq("id", id);
  return error;
}

// ─────────────────────────────────────────────
// Campaigns
// ─────────────────────────────────────────────
export interface CampaignPayload {
  name: string;
  type: string;
  status?: string;
  description?: string;
  promo_code?: string;
  discount_type?: string;
  discount_value?: number;
  min_order_value?: number;
  max_uses?: number | null;
  budget?: number | null;
  target_audience?: string;
  start_date?: string | null;
  end_date?: string | null;
  days_of_week?: number[] | null;
  influencer_name?: string;
  notes?: string;
  created_by?: string;
}

export async function getCampaigns(orgId: string) {
  const sb = createClient();
  const { data } = await sb
    .from("campaigns")
    .select("*")
    .eq("organization_id", orgId)
    .order("created_at", { ascending: false });
  return data ?? [];
}

export async function createCampaign(orgId: string, payload: CampaignPayload) {
  const sb = createClient();
  const { data, error } = await sb
    .from("campaigns")
    .insert({ organization_id: orgId, ...payload })
    .select()
    .single();
  return { data, error };
}

export async function updateCampaign(id: string, payload: Partial<CampaignPayload>) {
  const sb = createClient();
  const { error } = await sb
    .from("campaigns")
    .update({ ...payload, updated_at: new Date().toISOString() })
    .eq("id", id);
  return error;
}

export async function deleteCampaign(id: string) {
  const sb = createClient();
  const { error } = await sb.from("campaigns").delete().eq("id", id);
  return error;
}

// ─────────────────────────────────────────────
// Ingredients (convenience export)
// ─────────────────────────────────────────────
export async function getIngredients(outletId: string) {
  const sb = createClient();
  const { data } = await sb
    .from("ingredients")
    .select("*")
    .eq("outlet_id", outletId)
    .order("name");
  return data ?? [];
}

// ─────────────────────────────────────────────
// Suppliers
// ─────────────────────────────────────────────

export interface Supplier {
  id: string;
  organization_id: string;
  name: string;
  contact_person: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  payment_terms: string;
  category: string;
  notes: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface SupplierPayload {
  name: string;
  contact_person?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  payment_terms: string;
  category: string;
  notes?: string | null;
  is_active?: boolean;
}

export async function getSuppliers(orgId: string) {
  const sb = createClient();
  const { data } = await sb
    .from("suppliers")
    .select("*")
    .eq("organization_id", orgId)
    .order("name");
  return (data ?? []) as Supplier[];
}

export async function createSupplier(orgId: string, payload: SupplierPayload) {
  const sb = createClient();
  const { data, error } = await sb
    .from("suppliers")
    .insert({ organization_id: orgId, ...payload })
    .select()
    .single();
  return { data: data as Supplier | null, error };
}

export async function updateSupplier(id: string, payload: Partial<SupplierPayload>) {
  const sb = createClient();
  const { error } = await sb
    .from("suppliers")
    .update({ ...payload, updated_at: new Date().toISOString() })
    .eq("id", id);
  return error;
}

export async function deleteSupplier(id: string) {
  const sb = createClient();
  const { error } = await sb.from("suppliers").delete().eq("id", id);
  return error;
}

export async function getIngredientsBySupplier(orgId: string, supplierName: string) {
  const sb = createClient();
  const { data } = await sb
    .from("ingredients")
    .select("id, name, category, unit, current_stock, min_stock, cost_per_unit, outlet_id")
    .eq("organization_id", orgId)
    .eq("supplier", supplierName)
    .order("name");
  return data ?? [];
}
