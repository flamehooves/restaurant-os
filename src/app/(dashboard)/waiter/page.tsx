"use client";

// Server (waiter) app — phone-first. Pick a table, add items, send to the kitchen;
// see what's ready and mark it served. Servers never take payment: the cashier bills.

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, ChefHat, Loader2, Minus, Plus, Search, UtensilsCrossed } from "lucide-react";
import { cn } from "@/lib/utils";
import { useOrg } from "@/contexts/org-context";
import { createClient } from "@/lib/supabase/client";
import {
  getMenuItems, getRestaurantTables, getActiveDraftForTable, openTableTab, addRoundToTab, type DraftOrder,
} from "@/lib/crud";
import { useServiceQueue, HANDOVER } from "@/lib/service-queue";
import { Topbar } from "@/components/layout/topbar";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { TableGraphic } from "@/components/tables/table-graphic";
import { TABLE_STATUS, tableStatus } from "@/lib/table-status";
import { Button } from "@/components/ui/button";

interface WTable { id: string; number: string; section: string; capacity: number; status: string; occupied_since: string | null; }
interface WItem { id: string; name: string; price: number; category: string; available: boolean; veg?: boolean; }

export default function WaiterPage() {
  const { orgId, outletId, staffId, staffName } = useOrg();
  const [view, setView] = useState<"tables" | "serve">("tables");
  const [tables, setTables] = useState<WTable[]>([]);
  const [menu, setMenu] = useState<WItem[]>([]);
  const [table, setTable] = useState<WTable | null>(null);
  const [draft, setDraft] = useState<DraftOrder | null>(null);
  const [loadingTab, setLoadingTab] = useState(false);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("All");
  const [sending, setSending] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const queue = useServiceQueue(outletId);

  const loadTables = useCallback(async () => {
    const rows = await getRestaurantTables(outletId);
    return rows.map(t => {
      const r = t as Record<string, unknown>;
      return {
        id: t.id as string, number: t.number as string, section: (r.section as string) ?? "Main",
        capacity: (r.capacity as number) ?? 4, status: (r.status as string) ?? "available",
        occupied_since: (r.occupied_since as string | null) ?? null,
      };
    });
  }, [outletId]);

  useEffect(() => {
    if (!outletId || !orgId) return;
    let cancelled = false;
    loadTables().then(t => { if (!cancelled) setTables(t); });
    getMenuItems(orgId).then(rows => {
      if (cancelled) return;
      setMenu(rows.map(r => {
        const row = r as Record<string, unknown>;
        return {
          id: r.id as string, name: r.name as string, price: Number(row.price ?? 0),
          category: ((row.menu_categories as { name?: string } | null)?.name) ?? "Other",
          available: (row.is_available as boolean) ?? true,
        };
      }));
    });
    const sb = createClient();
    const ch = sb.channel(`waiter-tables-${outletId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "restaurant_tables", filter: `outlet_id=eq.${outletId}` },
        () => loadTables().then(t => { if (!cancelled) setTables(t); }))
      .subscribe();
    const tick = setInterval(() => setNow(Date.now()), 30_000);
    return () => { cancelled = true; sb.removeChannel(ch); clearInterval(tick); };
  }, [orgId, outletId, loadTables]);

  async function openTable(t: WTable) {
    setTable(t); setCart({}); setQ(""); setCat("All"); setDraft(null);
    setLoadingTab(true);
    const d = await getActiveDraftForTable(outletId, t.number);
    setDraft(d);
    setLoadingTab(false);
  }

  const cats = useMemo(() => ["All", ...new Set(menu.map(m => m.category))], [menu]);
  const shown = useMemo(() => menu.filter(m =>
    m.available && (cat === "All" || m.category === cat) && (!q || m.name.toLowerCase().includes(q.toLowerCase()))
  ), [menu, cat, q]);
  const lines = Object.entries(cart).filter(([, n]) => n > 0).map(([id, n]) => ({ item: menu.find(m => m.id === id)!, n })).filter(l => l.item);
  const count = lines.reduce((s, l) => s + l.n, 0);
  const amount = lines.reduce((s, l) => s + l.n * l.item.price, 0);
  const bump = (id: string, d: number) => setCart(c => ({ ...c, [id]: Math.max(0, (c[id] ?? 0) + d) }));

  async function send() {
    if (!table || !lines.length) return;
    setSending(true);
    const items = lines.map(l => ({ name: l.item.name, quantity: l.n, unitPrice: l.item.price, total: l.n * l.item.price }));
    try {
      if (draft) {
        await addRoundToTab({
          orderId: draft.id, outletId, orderNumber: draft.order_number, tableNumber: table.number,
          staffName, items, existingSubtotal: draft.subtotal,
        });
      } else {
        const { draft: d, error } = await openTableTab({
          outletId, orgId, orderNumber: `#${Date.now().toString().slice(-4)}`,
          tableNumber: table.number, tableId: table.id, staffName, items,
        });
        if (error || !d) throw new Error("Couldn't open the table");
        // Remember who's serving this table (migration 016 columns; ignored if missing)
        await createClient().from("orders").update({ server_id: staffId, server_name: staffName }).eq("id", d.id);
      }
      toast.success(`Sent to kitchen · ${table.number}`, { description: lines.map(l => `${l.n}× ${l.item.name}`).join(", ") });
      setCart({});
      setDraft(await getActiveDraftForTable(outletId, table.number));
      setTables(await loadTables());
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't send the order");
    }
    setSending(false);
  }

  const toServe = queue.tickets.filter(t => t.channel === "dine_in" && t.stage === "ready")
    .sort((a, b) => (a.readyAt ?? "").localeCompare(b.readyAt ?? ""));

  // ── Order screen for one table ──
  if (table) {
    const st = tableStatus(table.status);
    return (
      <div className="flex flex-col h-full overflow-hidden">
        <header className="h-14 shrink-0 flex items-center gap-2 px-3 border-b bg-background">
          <Button variant="ghost" size="icon" className="size-9" onClick={() => setTable(null)} aria-label="Back to tables">
            <ArrowLeft className="size-5" />
          </Button>
          <div className="flex-1 min-w-0">
            <p className="text-base font-semibold leading-tight">Table {table.number}</p>
            <p className="text-xs leading-tight" style={{ color: TABLE_STATUS[st].color }}>
              {draft ? `Open tab · ₹${draft.total.toFixed(0)}` : TABLE_STATUS[st].label}
            </p>
          </div>
        </header>

        <div className="px-3 pt-3 space-y-2 shrink-0">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search dishes"
              className="w-full h-11 rounded-xl border bg-background pl-9 pr-3 text-base outline-none focus:ring-2 focus:ring-ring/30" />
          </div>
          <div className="overflow-x-auto -mx-3 px-3 pb-1">
            <SegmentedControl ariaLabel="Category" value={cat} onChange={setCat} options={cats.map(c => ({ value: c, label: c }))} />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 pb-3">
          {loadingTab ? (
            <div className="py-6 flex justify-center"><Loader2 className="size-5 animate-spin text-muted-foreground" /></div>
          ) : draft && draft.items.length > 0 && (
            <details className="my-2 rounded-xl border bg-muted/30 px-3 py-2">
              <summary className="text-sm font-medium cursor-pointer">Already ordered ({draft.items.reduce((s, i) => s + i.quantity, 0)} items)</summary>
              <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
                {draft.items.map(i => <li key={i.id}>{i.quantity}× {i.name}</li>)}
              </ul>
            </details>
          )}
          <ul className="divide-y">
            {shown.map(m => {
              const n = cart[m.id] ?? 0;
              return (
                <li key={m.id} className="flex items-center gap-3 py-2.5">
                  <div className="flex-1 min-w-0">
                    <p className="text-[15px] font-medium leading-tight">{m.name}</p>
                    <p className="text-xs text-muted-foreground tabular-nums">₹{m.price}</p>
                  </div>
                  {n === 0 ? (
                    <Button variant="outline" className="h-10 px-4" onClick={() => bump(m.id, 1)}>Add</Button>
                  ) : (
                    <div className="flex items-center gap-1">
                      <Button variant="outline" size="icon" className="size-10" onClick={() => bump(m.id, -1)} aria-label={`One less ${m.name}`}><Minus className="size-4" /></Button>
                      <span className="w-8 text-center font-semibold tabular-nums">{n}</span>
                      <Button size="icon" className="size-10" onClick={() => bump(m.id, 1)} aria-label={`One more ${m.name}`}><Plus className="size-4" /></Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>

        <div className="shrink-0 border-t bg-background p-3">
          <Button className="w-full h-12 text-base gap-2" disabled={!count || sending} onClick={send}>
            {sending ? <Loader2 className="size-5 animate-spin" /> : <ChefHat className="size-5" />}
            {count ? `Send ${count} item${count > 1 ? "s" : ""} to kitchen · ₹${amount}` : "Add items to send"}
          </Button>
        </div>
      </div>
    );
  }

  // ── Home: tables + what to serve ──
  return (
    <div className="flex flex-col h-full overflow-hidden">
      <Topbar title="Take Orders" subtitle={`Hi ${staffName.split(" ")[0]}`} />
      <div className="px-3 pt-3 shrink-0">
        <SegmentedControl
          ariaLabel="View"
          className="w-full [&>button]:flex-1 [&>button]:justify-center"
          value={view}
          onChange={setView}
          options={[
            { value: "tables", label: "Tables", icon: UtensilsCrossed },
            { value: "serve", label: "To serve", icon: ChefHat, badge: toServe.length ? (
              <span className="ml-1 min-w-4 h-4 px-1 rounded-full bg-amber-500 text-white text-[11px] font-bold inline-flex items-center justify-center">{toServe.length}</span>
            ) : undefined },
          ]}
        />
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        {view === "tables" ? (
          tables.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-12">No tables yet — ask the manager to add them.</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
              {tables.map(t => {
                const st = tableStatus(t.status);
                const mins = st === "occupied" && t.occupied_since ? Math.max(0, Math.floor((now - new Date(t.occupied_since).getTime()) / 60000)) : null;
                const ready = toServe.filter(x => x.tableName.replace(/^Table\s*/i, "") === t.number).length;
                return (
                  <button key={t.id} onClick={() => openTable(t)}
                    className="press-squash relative rounded-2xl border bg-card flex flex-col items-center gap-1 pt-3 pb-2.5">
                    {ready > 0 && (
                      <span className="absolute top-2 right-2 text-[11px] font-bold bg-amber-500 text-white rounded-full px-1.5">{ready} ready</span>
                    )}
                    <TableGraphic number={t.number} capacity={t.capacity} status={st} minutes={mins} scale={0.9} />
                    <span className="text-xs font-semibold" style={{ color: TABLE_STATUS[st].color }}>{TABLE_STATUS[st].label}</span>
                  </button>
                );
              })}
            </div>
          )
        ) : toServe.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-12">Nothing waiting at the pass.</p>
        ) : (
          <ul className="space-y-2">
            {toServe.map(t => {
              const waited = t.readyAt ? Math.max(0, Math.floor((now - new Date(t.readyAt).getTime()) / 60000)) : 0;
              return (
                <li key={t.id} className={cn("rounded-2xl border bg-card p-3", waited >= 10 && "border-red-300 dark:border-red-900")}>
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-lg font-bold">{t.tableName}</p>
                    <span className={cn("text-xs tabular-nums", waited >= 10 ? "text-red-600 font-semibold" : "text-muted-foreground")}>ready {waited}m</span>
                  </div>
                  <p className="text-sm text-muted-foreground mt-0.5">{t.items.map(i => `${i.quantity}× ${i.name}`).join(", ")}</p>
                  <Button className="w-full h-11 mt-2" onClick={async () => {
                    const err = await queue.handOver(t.id);
                    if (err) toast.error("Couldn't update");
                    else toast.success(`${t.tableName} served`, { action: { label: "Undo", onClick: () => { void queue.undoHandOver(t.id); } } });
                  }}>{HANDOVER.dine_in.action}</Button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
