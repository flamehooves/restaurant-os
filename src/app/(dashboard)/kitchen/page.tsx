"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Topbar } from "@/components/layout/topbar";
import { useOrg } from "@/contexts/org-context";
import { createClient } from "@/lib/supabase/client";
import { markSessionServed } from "@/lib/crud";
import { cn } from "@/lib/utils";
import { Clock, QrCode, Monitor, ChefHat, CheckCheck, AlertTriangle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { VelocityBar } from "@/components/ui/velocity-bar";
import { Skeleton } from "@/components/ui/skeleton";
import { useSkeletonHandoff } from "@/components/ui/skeleton-handoff";
import { toast } from "sonner";

interface KOItem { id: string; name: string; quantity: number; variant?: string; notes?: string; is_ready?: boolean; ready_at?: string; is_void?: boolean; }
interface KO {
  id: string; order_id?: string; order_number: string; table_name: string; source: string;
  status: "new" | "preparing" | "ready" | "served" | "cancelled"; customer_name?: string;
  priority: string; created_at: string; accepted_at?: string; ready_at?: string; served_at?: string;
  kitchen_order_items: KOItem[];
}

/** Drop voided lines (migration 015) so the kitchen only sees what still needs cooking */
function liveTicket(ko: KO): KO {
  return { ...ko, kitchen_order_items: (ko.kitchen_order_items ?? []).filter(i => !i.is_void) };
}

function formatElapsed(ms: number) {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${String(sec).padStart(2, "0")}s`;
  return `${sec}s`;
}

function OrderCard({
  order,
  advancing,
  onAdvance,
  togglingItems,
  onToggleItem,
}: {
  order: KO;
  advancing: boolean;
  onAdvance: (order: KO) => void;
  togglingItems: Set<string>;
  onToggleItem: (order: KO, item: KOItem, ready: boolean) => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const ageMs = now - new Date(order.created_at).getTime();
  const isLate = ageMs > 25 * 60000;
  const canToggle = order.status === "new" || order.status === "preparing";
  const readyCount = order.kitchen_order_items.filter(i => i.is_ready).length;
  const totalItems = order.kitchen_order_items.length;

  return (
    <div className={cn(
      "border rounded-xl bg-card p-4 space-y-3 flex flex-col",
      order.priority === "rush" && "border-red-300 dark:border-red-800 bg-red-50/40 dark:bg-red-950/10",
      isLate && order.status !== "ready" && "border-amber-300 dark:border-amber-800"
    )}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-bold">{order.table_name}</span>
            <span className={cn("text-[12px] font-medium px-1.5 py-0.5 rounded-full whitespace-nowrap",
              order.source === "qr"
                ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
                : "bg-muted text-muted-foreground"
            )}>
              {order.source === "qr"
                ? <><QrCode className="size-2.5 inline mr-0.5" />QR</>
                : <><Monitor className="size-2.5 inline mr-0.5" />POS</>}
            </span>
            {order.priority === "rush" && (
              <span className="text-[12px] font-semibold bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 px-1.5 py-0.5 rounded-full whitespace-nowrap">RUSH</span>
            )}
          </div>
          <p className="text-[12px] text-muted-foreground mt-0.5">
            {order.order_number}{order.customer_name ? ` · ${order.customer_name}` : ""}
          </p>
        </div>
        <div className={cn("flex items-center gap-1 text-[12px] font-mono shrink-0",
          isLate && order.status !== "ready" ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground"
        )}>
          {isLate && order.status !== "ready" && <AlertTriangle className="size-2.5" />}
          <Clock className="size-2.5" />
          {formatElapsed(ageMs)}
        </div>
      </div>

      {totalItems > 0 && order.status !== "ready" && (
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[12px] text-muted-foreground">
            <span>Items ready</span>
            <span className="font-mono">{readyCount}/{totalItems}</span>
          </div>
          <VelocityBar
            value={readyCount} max={totalItems}
            className="h-1.5 bg-foreground/10" fillClassName="bg-emerald-500"
            ariaLabel="Items ready"
          />
        </div>
      )}

      <div className="flex-1 space-y-1">
        {order.kitchen_order_items.map((item) => {
          const done = !!item.is_ready || order.status === "ready";
          const busy = togglingItems.has(item.id);
          return (
            <div
              key={item.id}
              className={cn(
                "flex items-center gap-2 rounded-lg px-1.5 py-1 -mx-1.5 transition-colors",
                canToggle && "cursor-pointer hover:bg-foreground/5",
                done && "bg-emerald-50/60 dark:bg-emerald-950/20"
              )}
              onClick={() => { if (canToggle && !busy) onToggleItem(order, item, !item.is_ready); }}
            >
              <span className={cn(
                "size-5 rounded-full text-[12px] font-bold flex items-center justify-center shrink-0",
                done ? "bg-emerald-500 text-white" : "bg-foreground/10 text-foreground"
              )}>
                {item.quantity}
              </span>
              <div className="min-w-0 flex-1">
                <p className={cn("text-xs font-medium leading-tight", done && "line-through text-muted-foreground")}>
                  {item.name}
                </p>
                {item.variant && <p className="text-[12px] text-muted-foreground">{item.variant}</p>}
                {item.notes && <p className="text-[12px] text-amber-600 italic">{item.notes}</p>}
              </div>
              {canToggle && (
                <Switch
                  checked={!!item.is_ready}
                  disabled={busy}
                  aria-label={`Mark ${item.name} ready`}
                  onClick={(e) => e.stopPropagation()}
                  onCheckedChange={(v) => onToggleItem(order, item, v)}
                  className="h-5 w-9 data-[state=checked]:bg-emerald-500 [&>span]:h-4 [&>span]:w-4 [&>span]:data-[state=checked]:translate-x-4"
                />
              )}
            </div>
          );
        })}
      </div>

      {order.status !== "served" && (
        <Button
          size="sm"
          disabled={advancing}
          className={cn("w-full h-8 text-xs mt-auto",
            order.status === "new" && "bg-blue-600 hover:bg-blue-700 text-white",
            order.status === "preparing" && "bg-amber-500 hover:bg-amber-600 text-white",
            order.status === "ready" && "bg-emerald-600 hover:bg-emerald-700 text-white",
          )}
          onClick={() => onAdvance(order)}
        >
          {advancing
            ? <Loader2 className="size-3 animate-spin" />
            : order.status === "new"
              ? <><ChefHat className="size-3 mr-1.5" />Start Preparing</>
              : order.status === "preparing"
                ? <><CheckCheck className="size-3 mr-1.5" />Mark Ready</>
                : <><CheckCheck className="size-3 mr-1.5" />Mark Served</>
          }
        </Button>
      )}
    </div>
  );
}

const STATUS_COLS = [
  { key: "new" as const, label: "New Orders", color: "text-blue-600 dark:text-blue-400" },
  { key: "preparing" as const, label: "Preparing", color: "text-amber-600 dark:text-amber-400" },
  { key: "ready" as const, label: "Ready to Serve", color: "text-emerald-600 dark:text-emerald-400" },
];

export default function KitchenPage() {
  const { outletId } = useOrg();
  const [orders, setOrders] = useState<KO[]>([]);
  const [loaded, setLoaded] = useState(false);
  const phase = useSkeletonHandoff(!loaded);
  const [servedToday, setServedToday] = useState(0);
  // Track which cards are mid-flight — ref is synchronous (safe in concurrent mode)
  const advancingRef = useRef<Set<string>>(new Set());
  const [advancing, setAdvancing] = useState<Set<string>>(new Set());
  // Track IDs we already counted optimistically so realtime doesn't double-count
  const optimisticallyServed = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!outletId) return;
    const supabase = createClient();

    // ── Initial load ──────────────────────────────────────────────────
    supabase
      .from("kitchen_orders")
      .select("*, kitchen_order_items(*)")
      .eq("outlet_id", outletId)
      .in("status", ["new", "preparing", "ready"])
      .order("created_at", { ascending: true })
      .then(({ data, error }) => {
        setLoaded(true);
        if (error) { toast.error("Failed to load kitchen orders"); return; }
        setOrders(((data ?? []) as KO[]).map(liveTicket));
      });

    const today = new Date(); today.setHours(0, 0, 0, 0);
    supabase
      .from("kitchen_orders")
      .select("id", { count: "exact", head: true })
      .eq("outlet_id", outletId)
      .eq("status", "served")
      .gte("created_at", today.toISOString())
      .then(({ count }) => { if (count != null) setServedToday(count); });

    // ── Realtime ──────────────────────────────────────────────────────
    const channel = supabase
      .channel(`kitchen-${outletId}`)
      // New orders from POS / QR
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "kitchen_orders",
        filter: `outlet_id=eq.${outletId}`,
      }, async (payload) => {
        const { data } = await supabase
          .from("kitchen_orders")
          .select("*, kitchen_order_items(*)")
          .eq("id", payload.new.id)
          .single();
        if (data) {
          setOrders(prev => {
            // Guard against duplicates (e.g. from React Strict Mode double-mount)
            if (prev.some(o => o.id === data.id)) return prev;
            return [...prev, liveTicket(data as KO)];
          });
          const ko = data as KO;
          toast.success(`New order: ${ko.table_name}`, {
            description: `${ko.kitchen_order_items.length} item(s) · ${ko.source === "qr" ? "QR order" : "POS"}`,
          });
        }
      })
      // Status changes from OTHER devices (e.g. a second kitchen screen)
      .on("postgres_changes", {
        event: "UPDATE",
        schema: "public",
        table: "kitchen_orders",
        filter: `outlet_id=eq.${outletId}`,
      }, (payload) => {
        const updated = payload.new as KO;
        if (updated.status === "cancelled") {
          setOrders(prev => {
            const gone = prev.find(o => o.id === updated.id);
            if (gone) toast.warning(`${gone.table_name} — order cancelled`, { description: "Stop cooking this ticket" });
            return prev.filter(o => o.id !== updated.id);
          });
          return;
        }
        if (updated.status === "served") {
          setOrders(prev => prev.filter(o => o.id !== updated.id));
          // Only count if we didn't already count it in our own optimistic update
          if (!optimisticallyServed.current.has(updated.id)) {
            setServedToday(n => n + 1);
          }
          optimisticallyServed.current.delete(updated.id);
        } else {
          // Preserve kitchen_order_items — realtime payload won't include them
          setOrders(prev => prev.map(o =>
            o.id === updated.id
              ? { ...o, status: updated.status, accepted_at: updated.accepted_at, ready_at: updated.ready_at }
              : o
          ));
        }
      })
      // Item "ready" toggles from other kitchen screens
      .on("postgres_changes", {
        event: "UPDATE",
        schema: "public",
        table: "kitchen_order_items",
      }, (payload) => {
        const item = payload.new as KOItem & { kitchen_order_id: string };
        setOrders(prev => prev.map(o => {
          if (o.id !== item.kitchen_order_id) return o;
          const before = o.kitchen_order_items.find(i => i.id === item.id);
          if (item.is_void) {
            if (before) toast.warning(`${o.table_name}: ${before.quantity}× ${before.name} cancelled`);
            return { ...o, kitchen_order_items: o.kitchen_order_items.filter(i => i.id !== item.id) };
          }
          if (before && item.quantity < before.quantity) {
            toast.warning(`${o.table_name}: ${before.name} reduced to ${item.quantity}`);
          }
          return { ...o, kitchen_order_items: o.kitchen_order_items.map(i =>
            i.id === item.id ? { ...i, is_ready: item.is_ready, ready_at: item.ready_at, quantity: item.quantity } : i) };
        }));
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [outletId]);

  const advanceOrder = useCallback(async (order: KO) => {
    const id = order.id;

    // Synchronous guard — prevents double-fire in React 18 concurrent mode
    if (advancingRef.current.has(id)) return;
    advancingRef.current.add(id);
    setAdvancing(prev => { const s = new Set(prev); s.add(id); return s; });

    const now = new Date().toISOString();
    const next =
      order.status === "new" ? "preparing" :
      order.status === "preparing" ? "ready" : "served";

    // ── 1. Optimistic update ──────────────────────────────────────────
    if (next === "served") {
      optimisticallyServed.current.add(id);
      setOrders(prev => prev.filter(o => o.id !== id));
      setServedToday(n => n + 1);
    } else {
      setOrders(prev => prev.map(o =>
        o.id === id
          ? {
              ...o,
              status: next as KO["status"],
              accepted_at: next === "preparing" ? now : o.accepted_at,
              ready_at:    next === "ready"     ? now : o.ready_at,
            }
          : o
      ));
    }

    // ── 2. Persist to DB ─────────────────────────────────────────────
    try {
      const supabase = createClient();
      const update: Record<string, string> = { status: next };
      if (next === "preparing") update.accepted_at = now;
      if (next === "ready")     update.ready_at    = now;
      if (next === "served")    update.served_at   = now;

      // Use .select() so we can detect 0-row updates (e.g. session expired / RLS block)
      const { data: updated, error } = await supabase
        .from("kitchen_orders")
        .update(update)
        .eq("id", id)
        .select("id");

      const failed = error || !updated || updated.length === 0;

      if (failed) {
        const msg = error?.message ?? "Order not found — please reload";
        toast.error("Failed to update order — " + msg);
        // Rollback optimistic update
        if (next === "served") {
          optimisticallyServed.current.delete(id);
          setServedToday(n => Math.max(0, n - 1));
          const { data } = await supabase
            .from("kitchen_orders")
            .select("*, kitchen_order_items(*)")
            .eq("id", id)
            .single();
          if (data) setOrders(prev => [...prev, data as KO]);
        } else {
          setOrders(prev => prev.map(o =>
            o.id === id ? { ...o, status: order.status, accepted_at: order.accepted_at, ready_at: order.ready_at } : o
          ));
        }
        return;
      }

      if (next === "served" && order.order_id) {
        markSessionServed(order.order_id).catch(() => {});
      }

      if (next === "preparing") toast.success(`${order.table_name} — cooking started`);
      if (next === "ready")     toast.success(`${order.table_name} — order ready!`, { description: "Notify the server to deliver." });
      if (next === "served")    toast.success(`${order.table_name} — marked served ✓`);
    } finally {
      advancingRef.current.delete(id);
      setAdvancing(prev => { const s = new Set(prev); s.delete(id); return s; });
    }
  }, []);

  const togglingRef = useRef<Set<string>>(new Set());
  const [togglingItems, setTogglingItems] = useState<Set<string>>(new Set());

  const toggleItem = useCallback(async (order: KO, item: KOItem, ready: boolean) => {
    if (togglingRef.current.has(item.id)) return;
    togglingRef.current.add(item.id);
    setTogglingItems(prev => new Set(prev).add(item.id));

    const readyAt = ready ? new Date().toISOString() : undefined;
    const setItem = (is_ready: boolean, ready_at?: string) =>
      setOrders(prev => prev.map(o =>
        o.id === order.id
          ? { ...o, kitchen_order_items: o.kitchen_order_items.map(i =>
              i.id === item.id ? { ...i, is_ready, ready_at } : i) }
          : o
      ));

    // Optimistic
    setItem(ready, readyAt);

    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("kitchen_order_items")
        .update({ is_ready: ready, ready_at: readyAt ?? null })
        .eq("id", item.id)
        .select("id");

      if (error || !data || data.length === 0) {
        setItem(!!item.is_ready, item.ready_at);
        const missingColumn = error?.message?.includes("is_ready");
        toast.error(missingColumn
          ? "Item ready tracking isn't set up — run migration 012 in Supabase"
          : "Failed to update item — " + (error?.message ?? "please reload"));
        return;
      }

      // Auto-advance the order based on item progress
      const items = order.kitchen_order_items.map(i => i.id === item.id ? { ...i, is_ready: ready } : i);
      const allReady = items.length > 0 && items.every(i => i.is_ready);
      if (allReady) {
        // Jump straight to "ready" (via preparing if it was still new)
        advanceOrder({ ...order, status: "preparing", kitchen_order_items: items });
      } else if (ready && order.status === "new") {
        advanceOrder({ ...order, kitchen_order_items: items });
      } else if (ready) {
        toast.success(`${item.quantity}× ${item.name} ready`, { description: order.table_name });
      }
    } finally {
      togglingRef.current.delete(item.id);
      setTogglingItems(prev => { const s = new Set(prev); s.delete(item.id); return s; });
    }
  }, [advanceOrder]);

  const counts = {
    new: orders.filter(o => o.status === "new").length,
    preparing: orders.filter(o => o.status === "preparing").length,
    ready: orders.filter(o => o.status === "ready").length,
  };

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <Topbar title="Kitchen Display" subtitle="Live order queue">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <div className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
          Live
        </div>
      </Topbar>

      <div className="flex-1 overflow-hidden p-5">
        <div className="grid grid-cols-4 gap-3 mb-5">
          {[
            { label: "New", value: counts.new, color: "text-blue-600 dark:text-blue-400" },
            { label: "Preparing", value: counts.preparing, color: "text-amber-600 dark:text-amber-400" },
            { label: "Ready", value: counts.ready, color: "text-emerald-600 dark:text-emerald-400" },
            { label: "Served today", value: servedToday, color: "text-foreground" },
          ].map(s => (
            <div key={s.label} className="border rounded-xl p-3 bg-card text-center">
              <div className={cn("text-2xl font-bold", s.color)}>{s.value}</div>
              <div className="text-[12px] text-muted-foreground mt-0.5">{s.label}</div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-4 h-[calc(100%-80px)] overflow-hidden">
          {STATUS_COLS.map(col => {
            const colOrders = orders.filter(o => o.status === col.key);
            return (
              <div key={col.key} className="flex flex-col overflow-hidden">
                <div className="flex items-center gap-2 mb-3">
                  <h3 className={cn("text-xs font-semibold uppercase tracking-widest", col.color)}>{col.label}</h3>
                  {colOrders.length > 0 && (
                    <span className="size-4 rounded-full bg-foreground/10 text-foreground text-[12px] font-bold flex items-center justify-center">
                      {colOrders.length}
                    </span>
                  )}
                </div>
                <div className={cn("flex-1 overflow-y-auto space-y-3 pr-1", phase === "content" && "handoff-in")}>
                  {phase !== "content" ? (
                    phase === "skeleton" && Array.from({ length: col.key === "new" ? 2 : 1 }, (_, i) => (
                      <div key={i} className="border rounded-xl bg-card p-4 space-y-3" aria-busy="true">
                        <div className="flex justify-between"><Skeleton className="h-4 w-20" /><Skeleton className="h-3 w-10" /></div>
                        <Skeleton className="h-1.5 w-full" />
                        <div className="space-y-2"><Skeleton className="h-3.5 w-3/4" /><Skeleton className="h-3.5 w-1/2" /><Skeleton className="h-3.5 w-2/3" /></div>
                        <Skeleton className="h-8 w-full" />
                      </div>
                    ))
                  ) : colOrders.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-xs text-muted-foreground/40 border-2 border-dashed rounded-xl p-8">
                      No orders
                    </div>
                  ) : (
                    colOrders.map(order => (
                      <OrderCard
                        key={order.id}
                        order={order}
                        advancing={advancing.has(order.id)}
                        onAdvance={(o: KO) => advanceOrder(o)}
                        togglingItems={togglingItems}
                        onToggleItem={toggleItem}
                      />
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
