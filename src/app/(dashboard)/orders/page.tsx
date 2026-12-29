"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { Topbar } from "@/components/layout/topbar";
import { useOrg } from "@/contexts/org-context";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import {
  Search, X, ChevronRight, Clock, Timer, UtensilsCrossed,
  ShoppingBag, Bike, QrCode, Monitor, TrendingUp,
  CheckCircle2, Circle, AlertCircle, ChevronDown,
  User, Phone, CreditCard, Receipt, ArrowUpDown, MessageSquareHeart,
} from "lucide-react";
import { useReviewQr } from "@/components/reviews/review-qr-dialog";
import { VoidItemDialog, CancelOrderDialog, type VoidTarget } from "@/components/pos/adjust-dialogs";
import { voidOrderItem, cancelOrder, getAdjustments, type Adjustment } from "@/lib/bill-adjustments";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { format, formatDistanceToNow, isToday, isYesterday, subDays, startOfDay } from "date-fns";

// ─── Types ────────────────────────────────────────────────────────────────────

interface OrderItem {
  id: string;
  name: string;
  quantity: number;
  unit_price: number;
  total: number;
  notes?: string | null;  // special request ("less sugar")
  status?: string;        // 'active' | 'void' (migration 015)
  void_reason?: string | null;
  voided_by?: string | null;
}

interface KitchenOrderRef {
  id: string;
  accepted_at: string | null;
  ready_at: string | null;
  served_at: string | null;
}

interface TableSessionRef {
  id: string;
  occupied_at: string;
  first_served_at: string | null;
  vacated_at: string | null;
}

interface Order {
  id: string;
  order_number: string;
  type: "dine_in" | "takeaway" | "delivery";
  source: "pos" | "qr";
  status: string;
  table_number: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  cashier_name: string | null;
  subtotal: number;
  tax_amount: number;
  discount_amount: number;
  tip: number;
  total: number;
  payment_status: string;
  payment_method: string | null;
  notes: string | null;
  refunded_amount?: number | null;
  cancel_reason?: string | null;
  created_at: string;
  order_items: OrderItem[];
  kitchen_orders: KitchenOrderRef[];
  table_sessions: TableSessionRef[];
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function diffMins(from: string, to: string) {
  return (new Date(to).getTime() - new Date(from).getTime()) / 60000;
}

function fmtMins(mins: number) {
  if (mins < 1) return "<1m";
  if (mins < 60) return `${Math.round(mins)}m`;
  const h = Math.floor(mins / 60);
  const m = Math.round(mins % 60);
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

function kitchenTime(order: Order): number | null {
  const ko = order.kitchen_orders?.[0];
  if (!ko?.served_at) return null;
  return diffMins(order.created_at, ko.served_at);
}

function tableTime(order: Order): number | null {
  const ts = order.table_sessions?.[0];
  if (!ts?.vacated_at) return null;
  return diffMins(ts.occupied_at, ts.vacated_at);
}

function kitchenColor(mins: number | null) {
  if (mins === null) return "text-muted-foreground";
  if (mins <= 15) return "text-emerald-600 dark:text-emerald-400";
  if (mins <= 25) return "text-amber-600 dark:text-amber-400";
  return "text-red-600 dark:text-red-400";
}

function tableColor(mins: number | null) {
  if (mins === null) return "text-muted-foreground";
  if (mins <= 45) return "text-emerald-600 dark:text-emerald-400";
  if (mins <= 90) return "text-amber-600 dark:text-amber-400";
  return "text-red-600 dark:text-red-400";
}

function formatDate(iso: string) {
  const d = new Date(iso);
  if (isToday(d)) return `Today ${format(d, "h:mm a")}`;
  if (isYesterday(d)) return `Yesterday ${format(d, "h:mm a")}`;
  return format(d, "d MMM, h:mm a");
}

const TYPE_CONFIG = {
  dine_in:  { label: "Dine In",  icon: UtensilsCrossed, color: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400" },
  takeaway: { label: "Takeaway", icon: ShoppingBag,      color: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400" },
  delivery: { label: "Delivery", icon: Bike,             color: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400" },
};

const STATUS_CONFIG: Record<string, { label: string; color: string; dot: string }> = {
  draft:       { label: "Open Tab",    color: "text-violet-600 dark:text-violet-400", dot: "bg-violet-500" },
  in_progress: { label: "In Progress", color: "text-blue-600 dark:text-blue-400",     dot: "bg-blue-500" },
  completed:   { label: "Completed",   color: "text-emerald-600 dark:text-emerald-400", dot: "bg-emerald-500" },
  cancelled:   { label: "Cancelled",   color: "text-red-500",                          dot: "bg-red-500" },
  pending:     { label: "Pending",     color: "text-amber-600 dark:text-amber-400",    dot: "bg-amber-500" },
};

// ─── Detail Panel ─────────────────────────────────────────────────────────────

function TimelineStep({
  label, time, done, active,
}: { label: string; time?: string | null; done: boolean; active?: boolean }) {
  return (
    <div className="flex items-start gap-3">
      <div className="flex flex-col items-center">
        <div className={cn(
          "size-6 rounded-full border-2 flex items-center justify-center shrink-0",
          done    ? "border-emerald-500 bg-emerald-500" :
          active  ? "border-blue-500 bg-blue-50 dark:bg-blue-950/30" :
                    "border-muted bg-background"
        )}>
          {done && <CheckCircle2 className="size-3.5 text-white" />}
          {active && !done && <Circle className="size-2.5 text-blue-500 animate-pulse" />}
        </div>
        <div className="w-px flex-1 bg-border mt-1" />
      </div>
      <div className="pb-5 min-w-0">
        <p className={cn("text-xs font-medium", done ? "text-foreground" : "text-muted-foreground")}>{label}</p>
        {time && <p className="text-[12px] text-muted-foreground mt-0.5">{format(new Date(time), "h:mm:ss a")}</p>}
        {!time && !done && <p className="text-[12px] text-muted-foreground/50 mt-0.5">Pending…</p>}
      </div>
    </div>
  );
}

function DetailPanel({ order, onClose, onReviewQr, reviewBusy, role, outletId, staffName, onChanged }: {
  order: Order; onClose: () => void; onReviewQr?: () => void; reviewBusy?: boolean;
  role: string | null; outletId: string; staffName: string;
  /** Called after a void / cancel / refund so the page can reload this order */
  onChanged: () => Promise<void>;
}) {
  const [voidTarget, setVoidTarget] = useState<VoidTarget | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [adjustments, setAdjustments] = useState<Adjustment[]>([]);
  const isCancelled = order.status === "cancelled";
  const isPaid = order.payment_status === "paid" || order.payment_status === "partially_refunded";
  const activeItems = order.order_items.filter(i => i.status !== "void");
  const voidItems = order.order_items.filter(i => i.status === "void");

  useEffect(() => {
    let cancelled = false;
    getAdjustments(order.id).then(a => { if (!cancelled) setAdjustments(a); });
    return () => { cancelled = true; };
  }, [order.id, order.total, order.status]);

  async function confirmVoid(v: { qty: number; reason: string; note: string; refundMethod?: string }) {
    if (!voidTarget) return;
    const res = await voidOrderItem({
      orderId: order.id, outletId, item: voidTarget, qty: v.qty,
      reason: v.reason, note: v.note, staffName, refundMethod: v.refundMethod,
    });
    if (res.error) { toast.error(res.error); return; }
    toast.success(`${v.qty}× ${voidTarget.name} removed from ${order.order_number}`, {
      description: isPaid && "previousTotal" in res ? `Refund ₹${(res.previousTotal - res.total).toFixed(0)} via ${v.refundMethod}` : undefined,
    });
    setVoidTarget(null);
    await onChanged();
  }

  async function confirmCancel(v: { reason: string; note: string; refundMethod?: string }) {
    const res = await cancelOrder({ orderId: order.id, outletId, reason: v.reason, note: v.note, staffName, refundMethod: v.refundMethod });
    if (res.error) { toast.error(res.error); return; }
    toast.success(`${order.order_number} cancelled`, { description: isPaid ? `Refund ₹${Number(order.total).toFixed(0)} via ${v.refundMethod}` : v.reason });
    setCancelOpen(false);
    await onChanged();
  }

  const ko = order.kitchen_orders?.[0];
  const ts = order.table_sessions?.[0];
  const kTime = kitchenTime(order);
  const tTime = tableTime(order);
  const typeConf = TYPE_CONFIG[order.type] ?? TYPE_CONFIG.dine_in;
  const TypeIcon = typeConf.icon;

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="flex-1 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="w-full max-w-md bg-background border-l shadow-2xl flex flex-col overflow-hidden">
        {/* Header: order number on its own line (breaks cleanly), chips and actions below */}
        <div className="px-5 py-4 border-b shrink-0 space-y-2.5">
          <div className="flex items-start gap-3">
            <div className="flex-1 min-w-0">
              <p className="text-base font-bold leading-snug [overflow-wrap:anywhere]">{order.order_number}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{formatDate(order.created_at)}</p>
            </div>
            <button onClick={onClose} className="size-8 -mr-1.5 shrink-0 inline-flex items-center justify-center rounded-md hover:bg-muted transition-colors" aria-label="Close">
              <X className="size-4" />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={cn("inline-flex items-center gap-1 whitespace-nowrap text-[12px] font-semibold px-2 py-0.5 rounded-full", typeConf.color)}>
              <TypeIcon className="size-3" />{typeConf.label}
            </span>
            <span className={cn("inline-flex items-center gap-1 whitespace-nowrap text-[12px] font-medium px-2 py-0.5 rounded-full",
              order.source === "qr"
                ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
                : "bg-muted text-muted-foreground"
            )}>
              {order.source === "qr" ? <><QrCode className="size-3" />QR</> : <><Monitor className="size-3" />POS</>}
            </span>
            {order.payment_status === "paid" && onReviewQr && (
              <Button size="sm" variant="outline" className="h-8 text-xs gap-1.5 ml-auto" onClick={onReviewQr} disabled={reviewBusy}>
                <MessageSquareHeart className="size-3.5 text-pink-500" /> Review QR
              </Button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {/* Timing highlights */}
          <div className="px-5 py-4 border-b bg-muted/20 grid grid-cols-2 gap-3">
            <div className="border rounded-xl p-3.5 bg-background">
              <div className="flex items-center gap-1.5 mb-1.5">
                <Clock className="size-3 text-muted-foreground" />
                <span className="text-[12px] text-muted-foreground font-medium uppercase tracking-wide">Kitchen time</span>
              </div>
              <p className={cn("text-xl font-bold tabular-nums", kitchenColor(kTime))}>
                {kTime !== null ? fmtMins(kTime) : "—"}
              </p>
              <p className="text-[12px] text-muted-foreground mt-0.5">Order placed → Served</p>
            </div>
            <div className="border rounded-xl p-3.5 bg-background">
              <div className="flex items-center gap-1.5 mb-1.5">
                <Timer className="size-3 text-muted-foreground" />
                <span className="text-[12px] text-muted-foreground font-medium uppercase tracking-wide">Table time</span>
              </div>
              <p className={cn("text-xl font-bold tabular-nums", tableColor(tTime))}>
                {tTime !== null ? fmtMins(tTime) : order.type !== "dine_in" ? "N/A" : "—"}
              </p>
              <p className="text-[12px] text-muted-foreground mt-0.5">Seated → Table freed</p>
            </div>
          </div>

          {/* Timeline */}
          <div className="px-5 py-4 border-b">
            <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-4">Order Timeline</h3>
            <div>
              <TimelineStep label="Order Placed" time={order.created_at} done />
              <TimelineStep label="Kitchen Accepted" time={ko?.accepted_at} done={!!ko?.accepted_at} active={!ko?.accepted_at} />
              <TimelineStep label="Ready to Serve" time={ko?.ready_at} done={!!ko?.ready_at} active={!!ko?.accepted_at && !ko?.ready_at} />
              <TimelineStep label="Food Served" time={ko?.served_at} done={!!ko?.served_at} active={!!ko?.ready_at && !ko?.served_at} />
              {order.type === "dine_in" && (
                <TimelineStep label="Table Freed" time={ts?.vacated_at} done={!!ts?.vacated_at} active={!!ko?.served_at && !ts?.vacated_at} />
              )}
            </div>
          </div>

          {/* Order items */}
          <div className="px-5 py-4 border-b">
            <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-3">Items</h3>
            <div className="space-y-2">
              {activeItems.map(item => (
                <div key={item.id} className="flex items-center gap-3">
                  <span className="size-6 rounded-full bg-muted text-muted-foreground text-[12px] font-bold flex items-center justify-center shrink-0">
                    {item.quantity}
                  </span>
                  <span className="flex-1 text-sm">
                    {item.name}
                    {item.notes && <span className="block text-xs italic text-amber-700 dark:text-amber-400">{item.notes}</span>}
                  </span>
                  <span className="text-xs font-semibold tabular-nums text-right shrink-0">
                    ₹{Number(item.total).toLocaleString("en-IN")}
                  </span>
                  {!isCancelled && (
                    <button
                      onClick={() => setVoidTarget({ id: item.id, name: item.name, quantity: Number(item.quantity), unit_price: Number(item.unit_price) })}
                      className="press-squash size-7 rounded-md flex items-center justify-center text-muted-foreground/60 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                      aria-label={`Remove ${item.name}`}
                      title={isPaid ? "Remove & refund" : "Remove / void item"}
                    >
                      <X className="size-3.5" />
                    </button>
                  )}
                </div>
              ))}
              {voidItems.map(item => (
                <div key={item.id} className="flex items-center gap-3 opacity-60">
                  <span className="size-6 rounded-full border border-dashed text-[12px] font-bold flex items-center justify-center shrink-0">
                    {item.quantity}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="text-sm line-through">{item.name}</span>
                    <span className="block text-[12px] text-red-600 dark:text-red-400 truncate">
                      Void · {item.void_reason ?? "removed"}{item.voided_by ? ` · ${item.voided_by}` : ""}
                    </span>
                  </span>
                  <span className="text-xs tabular-nums line-through shrink-0">₹{Number(item.total).toLocaleString("en-IN")}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Customer & payment */}
          <div className="px-5 py-4 border-b space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Customer & Payment</h3>
            <div className="space-y-2">
              {order.customer_name && (
                <div className="flex items-center gap-2 text-xs">
                  <User className="size-3 text-muted-foreground shrink-0" />
                  <span>{order.customer_name}</span>
                </div>
              )}
              {order.customer_phone && (
                <div className="flex items-center gap-2 text-xs">
                  <Phone className="size-3 text-muted-foreground shrink-0" />
                  <span className="text-muted-foreground">{order.customer_phone}</span>
                </div>
              )}
              {order.table_number && (
                <div className="flex items-center gap-2 text-xs">
                  <UtensilsCrossed className="size-3 text-muted-foreground shrink-0" />
                  <span className="text-muted-foreground">Table {order.table_number}</span>
                </div>
              )}
              {order.cashier_name && (
                <div className="flex items-center gap-2 text-xs">
                  <Monitor className="size-3 text-muted-foreground shrink-0" />
                  <span className="text-muted-foreground">Served by {order.cashier_name}</span>
                </div>
              )}
              {order.payment_method && (
                <div className="flex items-center gap-2 text-xs">
                  <CreditCard className="size-3 text-muted-foreground shrink-0" />
                  <span className="capitalize text-muted-foreground">{order.payment_method}</span>
                  <span className={cn("ml-auto text-[12px] font-semibold px-1.5 py-0.5 rounded-full whitespace-nowrap",
                    order.payment_status === "paid"
                      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400"
                      : "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
                  )}>{order.payment_status}</span>
                </div>
              )}
              {order.notes && (
                <div className="flex items-start gap-2 text-xs">
                  <Receipt className="size-3 text-muted-foreground shrink-0 mt-0.5" />
                  <span className="text-muted-foreground italic">{order.notes}</span>
                </div>
              )}
            </div>
          </div>

          {/* Bill summary */}
          <div className="px-5 py-4">
            <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-3">Bill</h3>
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-muted-foreground">
                <span>Subtotal</span>
                <span className="tabular-nums">₹{Number(order.subtotal).toLocaleString("en-IN")}</span>
              </div>
              {Number(order.discount_amount) > 0 && (
                <div className="flex justify-between text-emerald-600">
                  <span>Discount</span>
                  <span className="tabular-nums">−₹{Number(order.discount_amount).toLocaleString("en-IN")}</span>
                </div>
              )}
              <div className="flex justify-between text-muted-foreground">
                <span>Tax</span>
                <span className="tabular-nums">₹{Number(order.tax_amount).toLocaleString("en-IN")}</span>
              </div>
              {Number(order.tip) > 0 && (
                <div className="flex justify-between text-muted-foreground">
                  <span>Tip</span>
                  <span className="tabular-nums">₹{Number(order.tip).toLocaleString("en-IN")}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-sm pt-2 border-t mt-2">
                <span>Total</span>
                <span className="tabular-nums">₹{Number(order.total).toLocaleString("en-IN")}</span>
              </div>
              {Number(order.refunded_amount ?? 0) > 0 && (
                <div className="flex justify-between text-red-600 dark:text-red-400 font-medium">
                  <span>Refunded</span>
                  <span className="tabular-nums">₹{Number(order.refunded_amount).toLocaleString("en-IN")}</span>
                </div>
              )}
            </div>

            {isCancelled ? (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-400">
                Cancelled{order.cancel_reason ? ` — ${order.cancel_reason}` : ""}
              </div>
            ) : (
              <Button variant="outline" size="sm" className="w-full mt-4 h-9 text-xs text-red-600 hover:text-red-700 border-red-200 dark:border-red-900"
                onClick={() => setCancelOpen(true)}>
                {isPaid ? "Cancel & refund order…" : "Cancel order…"}
              </Button>
            )}
          </div>

          {/* Adjustment history (audit trail) */}
          {adjustments.length > 0 && (
            <div className="px-5 py-4 border-t">
              <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-3">Changes to this bill</h3>
              <div className="space-y-2.5">
                {adjustments.map(a => (
                  <div key={a.id} className="text-xs">
                    <div className="flex justify-between gap-2">
                      <span className="font-medium">
                        {a.kind === "void_item" ? `Removed ${a.quantity}× ${a.item_name}` : a.kind === "cancel_order" ? "Order cancelled" : `Refunded via ${a.refund_method ?? "—"}`}
                      </span>
                      <span className={cn("tabular-nums shrink-0", a.kind === "refund" ? "text-red-600 dark:text-red-400 font-semibold" : "text-muted-foreground")}>
                        {a.kind === "refund" ? "−" : ""}₹{Number(a.amount).toLocaleString("en-IN")}
                      </span>
                    </div>
                    <p className="text-muted-foreground">
                      {a.reason}{a.note ? ` — ${a.note}` : ""}
                      {a.kitchen_stage && a.kitchen_stage !== "new" ? ` · was ${a.kitchen_stage}` : ""}
                      {" · "}{a.staff_name ?? "—"} · {format(new Date(a.created_at), "d MMM, h:mm a")}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <VoidItemDialog
        open={!!voidTarget}
        onOpenChange={(o) => { if (!o) setVoidTarget(null); }}
        orderId={order.id}
        item={voidTarget}
        role={role}
        paid={isPaid}
        onConfirm={confirmVoid}
      />
      <CancelOrderDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title={`Cancel ${order.order_number}`}
        role={role}
        startedInKitchen={!!ko?.accepted_at}
        paid={isPaid}
        total={Number(order.total)}
        onConfirm={confirmCancel}
      />
    </div>
  );
}

// ─── Filters bar ─────────────────────────────────────────────────────────────

type DateRange = "today" | "yesterday" | "week" | "month" | "all";
type TypeFilter = "all" | "dine_in" | "takeaway" | "delivery";
type SourceFilter = "all" | "pos" | "qr";

// ─── Main page ────────────────────────────────────────────────────────────────

const PAGE_SIZE = 40;

// `*` so void / refund columns (migration 015) are included when they exist
const ORDER_SELECT = `
  *,
  order_items(*),
  kitchen_orders(id, accepted_at, ready_at, served_at),
  table_sessions(id, occupied_at, first_served_at, vacated_at)
`;

export default function OrdersPage() {
  const { outletId, orgId, role, staffName } = useOrg();
  const reviewQr = useReviewQr();

  const [orders, setOrders]           = useState<Order[]>([]);
  const [loading, setLoading]         = useState(true);
  const [hasMore, setHasMore]         = useState(false);
  const [page, setPage]               = useState(0);
  const [selected, setSelected]       = useState<Order | null>(null);

  // Filters
  const [search, setSearch]           = useState("");
  const [dateRange, setDateRange]     = useState<DateRange>("today");
  const [typeFilter, setTypeFilter]   = useState<TypeFilter>("all");
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("all");

  // Summary stats (for header cards)
  const [stats, setStats] = useState({
    total: 0,
    revenue: 0,
    avgKitchen: null as number | null,
    avgTable: null as number | null,
  });

  const fromDate = useMemo(() => {
    const now = new Date();
    if (dateRange === "today")     return startOfDay(now).toISOString();
    if (dateRange === "yesterday") return startOfDay(subDays(now, 1)).toISOString();
    if (dateRange === "week")      return startOfDay(subDays(now, 6)).toISOString();
    if (dateRange === "month")     return startOfDay(subDays(now, 29)).toISOString();
    return null;
  }, [dateRange]);

  const toDate = useMemo(() => {
    if (dateRange === "yesterday") {
      const d = new Date(); d.setHours(0, 0, 0, 0);
      return d.toISOString();
    }
    return null;
  }, [dateRange]);

  const loadOrders = useCallback(async (pageIndex: number, replace: boolean) => {
    const sb = createClient();

    let q = sb
      .from("orders")
      .select(ORDER_SELECT)
      .eq("outlet_id", outletId)
      .neq("status", "draft")          // exclude open table tabs
      .order("created_at", { ascending: false })
      .range(pageIndex * PAGE_SIZE, (pageIndex + 1) * PAGE_SIZE - 1);

    if (fromDate) q = q.gte("created_at", fromDate);
    if (toDate)   q = q.lt("created_at", toDate);
    if (typeFilter !== "all")   q = q.eq("type", typeFilter);
    if (sourceFilter !== "all") q = q.eq("source", sourceFilter);

    const { data, error } = await q;
    if (error || !data) { setLoading(false); return; }

    const rows = data as unknown as Order[];
    setHasMore(rows.length === PAGE_SIZE);

    if (replace) {
      setOrders(rows);
    } else {
      setOrders(prev => [...prev, ...rows]);
    }

    // Compute stats from fetched rows
    if (replace) {
      const rev = rows.reduce((s, o) => s + Number(o.total ?? 0), 0);
      const kTimes = rows.map(kitchenTime).filter((x): x is number => x !== null);
      const tTimes = rows.map(tableTime).filter((x): x is number => x !== null);
      setStats({
        total: rows.length,
        revenue: rev,
        avgKitchen: kTimes.length ? kTimes.reduce((a, b) => a + b, 0) / kTimes.length : null,
        avgTable: tTimes.length ? tTimes.reduce((a, b) => a + b, 0) / tTimes.length : null,
      });
    }

    setLoading(false);
  }, [outletId, fromDate, toDate, typeFilter, sourceFilter]);

  // Re-fetch when filters change
  useEffect(() => {
    setLoading(true);
    setPage(0);
    loadOrders(0, true);
  }, [loadOrders]);

  const filtered = useMemo(() => {
    if (!search.trim()) return orders;
    const q = search.toLowerCase();
    return orders.filter(o =>
      o.order_number.toLowerCase().includes(q) ||
      o.customer_name?.toLowerCase().includes(q) ||
      o.customer_phone?.includes(q) ||
      o.table_number?.toLowerCase().includes(q)
    );
  }, [orders, search]);

  function loadMore() {
    const next = page + 1;
    setPage(next);
    loadOrders(next, false);
  }

  const DATE_OPTIONS: { key: DateRange; label: string }[] = [
    { key: "today",     label: "Today" },
    { key: "yesterday", label: "Yesterday" },
    { key: "week",      label: "Last 7 days" },
    { key: "month",     label: "Last 30 days" },
    { key: "all",       label: "All time" },
  ];

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <Topbar title="Order History" subtitle="Complete order record with timing analytics" />

      <div className="flex-1 overflow-y-auto">
        {/* Stats bar */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 p-6 pb-0">
          {[
            {
              label: "Orders",
              value: loading ? "—" : filtered.length.toString() + (hasMore ? "+" : ""),
              icon: Receipt,
              sub: dateRange === "today" ? "today" : dateRange === "week" ? "last 7 days" : dateRange === "month" ? "last 30 days" : "",
            },
            {
              label: "Revenue",
              value: loading ? "—" : `₹${stats.revenue.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`,
              icon: TrendingUp,
              color: "text-emerald-600 dark:text-emerald-400",
              sub: "total collected",
            },
            {
              label: "Avg Kitchen Time",
              value: loading ? "—" : stats.avgKitchen !== null ? fmtMins(stats.avgKitchen) : "—",
              icon: Clock,
              color: kitchenColor(stats.avgKitchen),
              sub: "order placed → served",
            },
            {
              label: "Avg Table Time",
              value: loading ? "—" : stats.avgTable !== null ? fmtMins(stats.avgTable) : "—",
              icon: Timer,
              color: tableColor(stats.avgTable),
              sub: "seated → table freed",
            },
          ].map(s => (
            <div key={s.label} className="border rounded-xl p-4 bg-card">
              <div className="flex items-center gap-2 mb-2">
                <s.icon className="size-3.5 text-muted-foreground" />
                <span className="text-xs text-muted-foreground">{s.label}</span>
              </div>
              <div className={cn("text-2xl font-bold tabular-nums", s.color ?? "text-foreground")}>{s.value}</div>
              {s.sub && <p className="text-[12px] text-muted-foreground mt-1">{s.sub}</p>}
            </div>
          ))}
        </div>

        {/* Filters */}
        <div className="px-6 pt-4 pb-0 space-y-3">
          {/* Date range pills */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {DATE_OPTIONS.map(opt => (
              <button
                key={opt.key}
                onClick={() => setDateRange(opt.key)}
                className={cn(
                  "px-3 py-1.5 rounded-full text-xs font-medium transition-colors border",
                  dateRange === opt.key
                    ? "bg-foreground text-background border-foreground"
                    : "bg-background text-muted-foreground border-border hover:border-foreground/40 hover:text-foreground"
                )}
              >
                {opt.label}
              </button>
            ))}
            <div className="flex-1" />
            {/* Type filter */}
            <div className="flex gap-1">
              {(["all", "dine_in", "takeaway", "delivery"] as const).map(t => (
                <button
                  key={t}
                  onClick={() => setTypeFilter(t)}
                  className={cn(
                    "px-2.5 py-1.5 rounded-full text-xs font-medium transition-colors border",
                    typeFilter === t
                      ? "bg-foreground text-background border-foreground"
                      : "bg-background text-muted-foreground border-border hover:border-foreground/40"
                  )}
                >
                  {t === "all" ? "All types" : t === "dine_in" ? "Dine In" : t === "takeaway" ? "Takeaway" : "Delivery"}
                </button>
              ))}
            </div>
            <div className="flex gap-1">
              {(["all", "pos", "qr"] as const).map(s => (
                <button
                  key={s}
                  onClick={() => setSourceFilter(s)}
                  className={cn(
                    "px-2.5 py-1.5 rounded-full text-xs font-medium transition-colors border",
                    sourceFilter === s
                      ? "bg-foreground text-background border-foreground"
                      : "bg-background text-muted-foreground border-border hover:border-foreground/40"
                  )}
                >
                  {s === "all" ? "All sources" : s.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          {/* Search */}
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
            <Input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search by order #, customer, table…"
              className="pl-9 h-9 text-xs"
            />
            {search && (
              <button onClick={() => setSearch("")} aria-label="Clear search" className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                <X className="size-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Orders list */}
        <div className="p-6 pt-4">
          {loading ? (
            <div className="flex items-center justify-center py-24 text-xs text-muted-foreground">
              Loading orders…
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 text-center border rounded-2xl bg-card">
              <div className="size-14 rounded-2xl bg-muted flex items-center justify-center mb-4">
                <Receipt className="size-6 text-muted-foreground" />
              </div>
              <p className="text-sm font-semibold mb-1">No orders found</p>
              <p className="text-xs text-muted-foreground max-w-xs">
                {search ? "Try a different search term." : "No orders match the current filters."}
              </p>
            </div>
          ) : (
            <>
              {/* Table header */}
              <div className="hidden md:grid grid-cols-[1fr_auto_auto_auto_auto_auto_auto] gap-x-4 px-4 py-2.5 text-[12px] font-semibold uppercase tracking-wider text-muted-foreground border-b mb-1">
                <span>Order</span>
                <span className="w-20 text-center">Type</span>
                <span className="w-24 text-right">Total</span>
                <span className="w-20 text-right">Kitchen</span>
                <span className="w-20 text-right">Table time</span>
                <span className="w-20 text-right">Payment</span>
                <span className="w-4" />
              </div>

              <div className="space-y-1">
                {filtered.map(order => {
                  const kTime = kitchenTime(order);
                  const tTime = tableTime(order);
                  const typeConf = TYPE_CONFIG[order.type] ?? TYPE_CONFIG.dine_in;
                  const TypeIcon = typeConf.icon;
                  const statusConf = STATUS_CONFIG[order.status] ?? STATUS_CONFIG.in_progress;

                  return (
                    <button
                      key={order.id}
                      onClick={() => setSelected(order)}
                      className="w-full text-left border rounded-xl bg-card hover:bg-muted/40 hover:border-foreground/20 transition-all group"
                    >
                      {/* Mobile layout */}
                      <div className="md:hidden px-4 py-3.5 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-sm font-bold">{order.order_number}</span>
                            <span className={cn("flex items-center gap-0.5 text-[12px] font-semibold px-1.5 py-0.5 rounded-full whitespace-nowrap", typeConf.color)}>
                              <TypeIcon className="size-2.5" />{typeConf.label}
                            </span>
                            {order.table_number && (
                              <span className="text-xs text-muted-foreground">· T{order.table_number}</span>
                            )}
                          </div>
                          <span className="text-sm font-bold tabular-nums shrink-0">₹{Number(order.total).toLocaleString("en-IN")}</span>
                        </div>
                        <div className="flex items-center gap-3 text-xs text-muted-foreground">
                          <span>{formatDate(order.created_at)}</span>
                          {order.customer_name && <span className="truncate">· {order.customer_name}</span>}
                        </div>
                        <div className="flex items-center gap-3">
                          {kTime !== null && (
                            <div className="flex items-center gap-1">
                              <Clock className="size-3 text-muted-foreground" />
                              <span className={cn("text-xs font-semibold tabular-nums", kitchenColor(kTime))}>{fmtMins(kTime)}</span>
                            </div>
                          )}
                          {tTime !== null && (
                            <div className="flex items-center gap-1">
                              <Timer className="size-3 text-muted-foreground" />
                              <span className={cn("text-xs font-semibold tabular-nums", tableColor(tTime))}>{fmtMins(tTime)}</span>
                            </div>
                          )}
                          <div className="flex items-center gap-1 ml-auto">
                            <div className={cn("size-1.5 rounded-full", statusConf.dot)} />
                            <span className={cn("text-[12px]", statusConf.color)}>{statusConf.label}</span>
                          </div>
                        </div>
                      </div>

                      {/* Desktop layout */}
                      <div className="hidden md:grid grid-cols-[1fr_auto_auto_auto_auto_auto_auto] gap-x-4 items-center px-4 py-3.5">
                        {/* Order info */}
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold">{order.order_number}</span>
                            <span className={cn("text-[12px] font-medium px-1.5 py-0.5 rounded-full whitespace-nowrap",
                              order.source === "qr"
                                ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
                                : "bg-muted text-muted-foreground"
                            )}>
                              {order.source === "qr" ? "QR" : "POS"}
                            </span>
                            {order.table_number && (
                              <span className="text-xs text-muted-foreground">Table {order.table_number}</span>
                            )}
                          </div>
                          <p className="text-[12px] text-muted-foreground mt-0.5">
                            {formatDate(order.created_at)}
                            {order.customer_name && ` · ${order.customer_name}`}
                          </p>
                        </div>

                        {/* Type */}
                        <div className="w-20 flex justify-center">
                          <span className={cn("flex items-center gap-1 text-[12px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap", typeConf.color)}>
                            <TypeIcon className="size-2.5" />{typeConf.label}
                          </span>
                        </div>

                        {/* Total */}
                        <div className="w-24 text-right">
                          <p className="text-sm font-bold tabular-nums">₹{Number(order.total).toLocaleString("en-IN")}</p>
                          <div className="flex items-center justify-end gap-1 mt-0.5">
                            <div className={cn("size-1.5 rounded-full", statusConf.dot)} />
                            <span className={cn("text-[12px]", statusConf.color)}>{statusConf.label}</span>
                          </div>
                        </div>

                        {/* Kitchen time */}
                        <div className="w-20 text-right">
                          <p className={cn("text-sm font-bold tabular-nums", kitchenColor(kTime))}>
                            {kTime !== null ? fmtMins(kTime) : "—"}
                          </p>
                          {kTime !== null && (
                            <p className="text-[12px] text-muted-foreground">kitchen</p>
                          )}
                        </div>

                        {/* Table time */}
                        <div className="w-20 text-right">
                          <p className={cn("text-sm font-bold tabular-nums", tableColor(tTime))}>
                            {tTime !== null ? fmtMins(tTime) : order.type !== "dine_in" ? "—" : "—"}
                          </p>
                          {tTime !== null && (
                            <p className="text-[12px] text-muted-foreground">dine time</p>
                          )}
                        </div>

                        {/* Payment */}
                        <div className="w-20 text-right">
                          <p className="text-xs font-medium capitalize">{order.payment_method ?? "—"}</p>
                          <p className={cn("text-[12px]",
                            order.payment_status === "paid"
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-amber-600 dark:text-amber-400"
                          )}>{order.payment_status}</p>
                        </div>

                        {/* Arrow */}
                        <ChevronRight className="size-4 text-muted-foreground group-hover:text-foreground transition-colors" />
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Load more */}
              {hasMore && (
                <div className="flex justify-center pt-4">
                  <Button variant="outline" size="sm" onClick={loadMore} className="h-8 text-xs gap-1.5">
                    <ChevronDown className="size-3" /> Load more orders
                  </Button>
                </div>
              )}

              <p className="text-center text-[12px] text-muted-foreground mt-4">
                Showing {filtered.length} order{filtered.length !== 1 ? "s" : ""}
              </p>
            </>
          )}
        </div>
      </div>

      {/* Detail panel */}
      {selected && (
        <DetailPanel
          order={selected}
          onClose={() => setSelected(null)}
          role={role}
          outletId={outletId}
          staffName={staffName}
          onChanged={async () => {
            const { data } = await createClient().from("orders").select(ORDER_SELECT).eq("id", selected.id).single();
            if (!data) return;
            const fresh = data as unknown as Order;
            setSelected(fresh);
            setOrders(prev => prev.map(o => o.id === fresh.id ? fresh : o));
          }}
          reviewBusy={reviewQr.creating}
          onReviewQr={() => {
            void reviewQr.openFor({
              orgId, outletId, orderId: selected.id,
              orderNumber: selected.order_number, tableNumber: selected.table_number,
            });
          }}
        />
      )}
      {reviewQr.dialog}
    </div>
  );
}
