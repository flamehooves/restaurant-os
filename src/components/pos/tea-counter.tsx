"use client";

// Tea-shop counter: the whole POS for a tea stall on one phone screen.
// Tap items → Cash / UPI → token printed on screen. Items with a prep station (Tea, Dosa…)
// go straight to that station's screen; items without one (biscuits) are handed over at once.

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { toast } from "sonner";
import { Minus, RotateCcw, Banknote, Smartphone, Loader2, ClipboardList, Flame } from "lucide-react";
import { cn } from "@/lib/utils";
import { useOrg } from "@/contexts/org-context";
import { createClient } from "@/lib/supabase/client";
import { getMenuItems, getMenuCategories } from "@/lib/crud";
import { useServiceQueue } from "@/lib/service-queue";
import { ServiceQueuePanel } from "@/components/pos/service-queue";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Topbar } from "@/components/layout/topbar";

const TAX_RATE = 0.05;

interface TItem { id: string; name: string; price: number; station: string | null; category: string; image: string | null; available: boolean; }
interface Line { item: TItem; qty: number; }

export function TeaCounter() {
  const { orgId, outletId, staffName } = useOrg();
  const [items, setItems] = useState<TItem[]>([]);
  const [cats, setCats] = useState<string[]>([]);
  const [cat, setCat] = useState("All");
  const [lines, setLines] = useState<Line[]>([]);
  const [busy, setBusy] = useState<"cash" | "upi" | null>(null);
  const [lastToken, setLastToken] = useState<{ token: number; summary: string } | null>(null);
  const [queueOpen, setQueueOpen] = useState(false);
  const queue = useServiceQueue(outletId);

  useEffect(() => {
    if (!orgId) return;
    let cancelled = false;
    Promise.all([getMenuItems(orgId), getMenuCategories(orgId)]).then(([its, cs]) => {
      if (cancelled) return;
      setItems(its.map(r => {
        const row = r as Record<string, unknown>;
        return {
          id: r.id as string, name: r.name as string, price: Number(row.price ?? 0),
          station: (row.station as string | null) ?? null,
          category: ((row.menu_categories as { name?: string } | null)?.name) ?? "Other",
          image: (row.image_url as string | null) ?? null,
          available: (row.is_available as boolean) ?? true,
        };
      }));
      setCats(cs.map(c => c.name as string));
    });
    return () => { cancelled = true; };
  }, [orgId]);

  const shown = useMemo(() => items.filter(i => i.available && (cat === "All" || i.category === cat)), [items, cat]);
  const qtyOf = (id: string) => lines.find(l => l.item.id === id)?.qty ?? 0;
  const count = lines.reduce((s, l) => s + l.qty, 0);
  const subtotal = lines.reduce((s, l) => s + l.qty * l.item.price, 0);
  const total = Math.round(subtotal * (1 + TAX_RATE));

  function add(item: TItem, delta = 1) {
    setLines(prev => {
      const ex = prev.find(l => l.item.id === item.id);
      if (!ex) return delta > 0 ? [...prev, { item, qty: delta }] : prev;
      const q = ex.qty + delta;
      return q <= 0 ? prev.filter(l => l.item.id !== item.id) : prev.map(l => l.item.id === item.id ? { ...l, qty: q } : l);
    });
  }

  async function charge(method: "cash" | "upi") {
    if (!lines.length || busy) return;
    setBusy(method);
    const sb = createClient();
    try {
      // Daily token: 1, 2, 3… per outlet (easy to shout and to show on the TV)
      const since = new Date(); since.setHours(0, 0, 0, 0);
      const { count: todays } = await sb.from("kitchen_orders").select("id", { count: "exact", head: true })
        .eq("outlet_id", outletId).gte("created_at", since.toISOString());
      const token = (todays ?? 0) + 1;
      const orderNumber = `#${token}`;
      const tax = subtotal * TAX_RATE;
      const needsPrep = lines.some(l => l.item.station);

      const { data: order, error } = await sb.from("orders").insert({
        outlet_id: outletId, order_number: orderNumber, type: "takeaway", status: "completed", source: "pos",
        subtotal, tax_amount: tax, discount_amount: 0, tip: 0, total: subtotal + tax,
        payment_status: "paid", payment_method: method, cashier_name: staffName,
      }).select().single();
      if (error || !order) throw new Error(error?.message ?? "Order failed");

      await sb.from("order_items").insert(lines.map(l => ({
        order_id: order.id, menu_item_id: l.item.id, name: l.item.name, quantity: l.qty,
        unit_price: l.item.price, total: l.qty * l.item.price,
      })));

      // Take milk, tea powder… out of stock using each item's recipe (migration 017; skipped if not run yet)
      // (Supabase queries only run when awaited / then-ed)
      sb.rpc("deduct_stock_for_order", { p_order_id: order.id }).then(() => {});

      const now = new Date().toISOString();
      const ticket = {
        order_id: order.id, outlet_id: outletId, order_number: orderNumber, table_name: "Counter",
        source: "pos", priority: "normal",
        status: needsPrep ? "new" : "served",
        ...(needsPrep ? {} : { accepted_at: now, ready_at: now, served_at: now }),
      };
      const first = await sb.from("kitchen_orders").insert({ ...ticket, token_number: token }).select().single();
      // Before migration 016 there is no token_number column — retry without it
      const ko = first.error ? (await sb.from("kitchen_orders").insert(ticket).select().single()).data : first.data;
      if (ko) {
        // Nothing to make for biscuits & co: they are ready the moment they are billed
        const rows = lines.map(l => ({
          kitchen_order_id: ko.id, name: l.item.name, quantity: l.qty,
          station: l.item.station, is_ready: !l.item.station, ready_at: l.item.station ? null : now,
        }));
        const { error: kiErr } = await sb.from("kitchen_order_items").insert(rows);
        if (kiErr) await sb.from("kitchen_order_items").insert(rows.map(r => ({ ...r, station: undefined })));
      }

      const summary = lines.map(l => `${l.qty} ${l.item.name}`).join(", ");
      setLastToken({ token, summary });
      setLines([]);
      toast.success(`Token ${token} · ₹${Math.round(subtotal + tax)} ${method === "upi" ? "UPI" : "cash"}`, {
        description: needsPrep ? `Sent to ${[...new Set(lines.map(l => l.item.station).filter(Boolean))].join(" & ")}` : "Handed over",
      });
    } catch (e) {
      toast.error("Couldn't bill", { description: e instanceof Error ? e.message : String(e) });
    }
    setBusy(null);
  }

  const pendingPrep = queue.counts.inKitchen;

  return (
    <div className="flex flex-col h-full overflow-hidden bg-muted/20">
      <Topbar title="Counter" subtitle="Tap items, take cash or UPI">
        <button
          onClick={() => setQueueOpen(true)}
          className={cn("press-squash flex items-center gap-1.5 h-8 px-2.5 rounded-md border text-xs",
            pendingPrep > 0 && "border-amber-400 bg-amber-50 dark:border-amber-700 dark:bg-amber-950/20")}
        >
          <Flame className="size-3.5" />
          <span className="tabular-nums font-semibold">{pendingPrep}</span>
          <span className="hidden sm:inline">being made</span>
        </button>
      </Topbar>

      {cats.length > 1 && (
        <div className="px-3 pt-3 overflow-x-auto shrink-0">
          <SegmentedControl ariaLabel="Category" value={cat} onChange={setCat}
            options={["All", ...cats].map(c => ({ value: c, label: c }))} />
        </div>
      )}

      {/* Item tiles: big enough for thumbs, count badge shows how many are in this bill */}
      <div className="flex-1 overflow-y-auto p-3">
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-12">Add items on the Menu page to start billing.</p>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2">
            {shown.map(i => {
              const q = qtyOf(i.id);
              return (
                <div key={i.id} className={cn(
                  "relative rounded-2xl border bg-card overflow-hidden transition-colors",
                  q > 0 && "border-foreground ring-1 ring-foreground"
                )}>
                  <button
                    type="button"
                    onClick={() => add(i)}
                    className="press-squash w-full flex flex-col items-center text-center gap-1 p-2.5 min-h-28"
                    aria-label={`Add ${i.name}`}
                  >
                    {i.image ? (
                      <Image src={i.image} alt="" width={56} height={56} unoptimized className="size-12 rounded-xl object-cover" />
                    ) : (
                      <span className="size-12 rounded-xl bg-muted flex items-center justify-center text-lg font-bold text-muted-foreground">
                        {i.name.slice(0, 1)}
                      </span>
                    )}
                    <span className="text-sm font-semibold leading-tight line-clamp-2">{i.name}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">₹{i.price}</span>
                  </button>
                  {q > 0 && (
                    <>
                      <span className="absolute top-1.5 right-1.5 min-w-6 h-6 px-1.5 rounded-full bg-foreground text-background text-xs font-bold flex items-center justify-center tabular-nums">
                        {q}
                      </span>
                      <button
                        type="button"
                        onClick={() => add(i, -1)}
                        className="press-squash absolute top-1.5 left-1.5 size-6 rounded-full bg-muted flex items-center justify-center"
                        aria-label={`Remove one ${i.name}`}
                      >
                        <Minus className="size-3.5" />
                      </button>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {lastToken && lines.length === 0 && (
          <div className="mt-4 rounded-2xl border bg-card p-4 flex items-center gap-4">
            <div className="text-center">
              <p className="text-[12px] uppercase tracking-wider text-muted-foreground">Token</p>
              <p className="text-4xl font-black tabular-nums leading-none">{lastToken.token}</p>
            </div>
            <p className="text-sm text-muted-foreground flex-1">{lastToken.summary}</p>
          </div>
        )}
      </div>

      {/* Bill bar */}
      <div className="shrink-0 border-t bg-background p-3 space-y-2">
        <div className="flex items-center gap-2 text-sm">
          <span className="font-semibold tabular-nums">{count} item{count === 1 ? "" : "s"}</span>
          <span className="text-muted-foreground truncate flex-1">
            {lines.map(l => `${l.qty} ${l.item.name}`).join(" · ") || "Tap items to add"}
          </span>
          {lines.length > 0 && (
            <button onClick={() => setLines([])} className="text-muted-foreground hover:text-foreground p-1" aria-label="Clear bill">
              <RotateCcw className="size-4" />
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            disabled={!count || !!busy}
            onClick={() => charge("cash")}
            className="press-squash h-14 rounded-xl bg-emerald-600 text-white font-semibold flex items-center justify-center gap-2 disabled:opacity-40"
          >
            {busy === "cash" ? <Loader2 className="size-5 animate-spin" /> : <Banknote className="size-5" />}
            Cash ₹{total}
          </button>
          <button
            disabled={!count || !!busy}
            onClick={() => charge("upi")}
            className="press-squash h-14 rounded-xl bg-foreground text-background font-semibold flex items-center justify-center gap-2 disabled:opacity-40"
          >
            {busy === "upi" ? <Loader2 className="size-5 animate-spin" /> : <Smartphone className="size-5" />}
            UPI ₹{total}
          </button>
        </div>
        <button onClick={() => setQueueOpen(true)} className="w-full text-xs text-muted-foreground flex items-center justify-center gap-1.5 py-0.5">
          <ClipboardList className="size-3.5" /> {queue.counts.inKitchen} being made · {queue.counts.waiting} waiting to be handed out
        </button>
      </div>

      <ServiceQueuePanel
        open={queueOpen}
        onClose={() => setQueueOpen(false)}
        tickets={queue.tickets}
        counts={queue.counts}
        handOver={queue.handOver}
        undoHandOver={queue.undoHandOver}
      />
    </div>
  );
}
