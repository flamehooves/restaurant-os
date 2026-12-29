"use client";

// Tea-shop counter: the whole POS for a tea stall on one phone screen.
// Tap items → Cash / UPI → token printed on screen. Items with a prep station (Tea, Dosa…)
// go straight to that station's screen; items without one (biscuits) are handed over at once.

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { toast } from "sonner";
import { Minus, RotateCcw, Banknote, Smartphone, Loader2, ClipboardList, Flame, Printer, MessageCircle } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { TokenSlip, printTokenSlip, type SlipData } from "@/components/pos/token-slip";
import { trackerUrl, waTokenLink } from "@/lib/token-alerts";
import { cn } from "@/lib/utils";
import { useOrg } from "@/contexts/org-context";
import { createClient } from "@/lib/supabase/client";
import { getMenuItems, getMenuCategories } from "@/lib/crud";
import { useServiceQueue } from "@/lib/service-queue";
import { ServiceQueuePanel } from "@/components/pos/service-queue";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Topbar } from "@/components/layout/topbar";
import { PLANS, getPlan, monthlyItemsMessage, priceLabel } from "@/lib/plans";
import { itemsSoldThisMonth } from "@/lib/usage";
import { NoteButton, NoteDialog } from "@/components/pos/item-note";
import { addOne, changeQty, lineId, noteKindFor, qtyOf as qtyInCart, setNote, type NoteLine } from "@/lib/item-notes";

const TAX_RATE = 0.05;

interface TItem { id: string; name: string; price: number; station: string | null; category: string; image: string | null; available: boolean; }
/** A bill line; a line with a note ("less sugar") stays separate from the plain one */
interface Line extends NoteLine { item: TItem }

export function TeaCounter() {
  const { orgId, outletId, staffName, planId, orgName, tokenAlerts: alerts } = useOrg();
  // Customer's phone for WhatsApp / automatic messages (Settings → Token alerts)
  const wantPhone = alerts.askPhone || alerts.whatsappTap || alerts.auto.channel !== "off";
  const [phone, setPhone] = useState("");
  const [slip, setSlip] = useState<SlipData | null>(null);
  // Tea Shop Free: items sold this month, against the monthly cap
  const cap = getPlan(planId).limits?.monthlyItems ?? null;
  const [sold, setSold] = useState<number | null>(null);
  const [items, setItems] = useState<TItem[]>([]);
  const [cats, setCats] = useState<string[]>([]);
  const [cat, setCat] = useState("All");
  const [lines, setLines] = useState<Line[]>([]);
  const [busy, setBusy] = useState<"cash" | "upi" | null>(null);
  const [lastToken, setLastToken] = useState<{ token: number; summary: string; link: string | null; phone: string | null } | null>(null);
  const [queueOpen, setQueueOpen] = useState(false);
  const [noteFor, setNoteFor] = useState<string | null>(null); // line id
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

  useEffect(() => {
    if (cap == null || !outletId) return;
    let live = true;
    itemsSoldThisMonth(outletId).then(n => { if (live) setSold(n); });
    return () => { live = false; };
  }, [cap, outletId]);

  const shown = useMemo(() => items.filter(i => i.available && (cat === "All" || i.category === cat)), [items, cat]);
  const qtyOf = (id: string) => qtyInCart(lines, id);
  const count = lines.reduce((s, l) => s + l.quantity, 0);
  const subtotal = lines.reduce((s, l) => s + l.total, 0);
  const total = Math.round(subtotal * (1 + TAX_RATE));

  function add(item: TItem, delta = 1) {
    setLines(prev => {
      if (delta > 0) return addOne(prev, () => ({ id: lineId(), menuItemId: item.id, item, quantity: 1, unitPrice: item.price, total: item.price }), item.id);
      // one less: from the line without a note first, else the newest
      const mine = prev.filter(l => l.menuItemId === item.id);
      const pick = mine.find(l => !l.notes) ?? mine[mine.length - 1];
      return pick ? changeQty(prev, pick.id, -1) : prev;
    });
  }

  async function charge(method: "cash" | "upi") {
    if (!lines.length || busy) return;
    setBusy(method);
    const sb = createClient();
    if (cap != null) {
      // Fresh count: another phone may have billed since this screen loaded
      const now = await itemsSoldThisMonth(outletId);
      setSold(now);
      const over = monthlyItemsMessage(planId, now, count);
      if (over) { toast.error("Monthly limit reached", { description: over }); setBusy(null); return; }
    }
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
        order_id: order.id, menu_item_id: l.item.id, name: l.item.name, quantity: l.quantity,
        unit_price: l.item.price, total: l.total, notes: l.notes || null,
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
          kitchen_order_id: ko.id, name: l.item.name, quantity: l.quantity, notes: l.notes || null,
          station: l.item.station, is_ready: !l.item.station, ready_at: l.item.station ? null : now,
        }));
        const { error: kiErr } = await sb.from("kitchen_order_items").insert(rows);
        if (kiErr) await sb.from("kitchen_order_items").insert(rows.map(r => ({ ...r, station: undefined })));
      }

      // A private link for this token (tracker page, slip QR, messages). Migration 023; skipped before it.
      const cleanPhone = phone.replace(/\D/g, "").slice(-10);
      let link: string | null = null;
      if (ko) {
        const { data: tok } = await sb.rpc("issue_order_token", { p_kitchen_order_id: ko.id, p_phone: cleanPhone.length === 10 ? cleanPhone : null });
        if (typeof tok === "string" && alerts.tracker) link = trackerUrl(tok, alerts);
      }
      const summary = lines.map(l => `${l.quantity} ${l.item.name}${l.notes ? ` (${l.notes})` : ""}`).join(", ");
      setLastToken({ token, summary, link: needsPrep ? link : null, phone: cleanPhone.length === 10 ? cleanPhone : null });
      if (alerts.print !== "off") {
        setSlip({
          shop: orgName, token, total: subtotal + tax, method: method === "upi" ? "UPI" : "cash", at: new Date(),
          items: lines.map(l => ({ name: l.item.name, quantity: l.quantity, notes: l.notes })),
          trackerUrl: needsPrep ? link : null,
        });
        if (alerts.print === "auto") printTokenSlip();
      }
      setPhone("");
      if (cap != null) setSold(s => (s ?? 0) + count);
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

      {cap != null && sold != null && (
        <div className={cn("px-4 py-2 text-xs border-b flex flex-wrap items-center gap-x-3 gap-y-1", sold >= cap ? "bg-red-50 text-red-800 dark:bg-red-950/30 dark:text-red-300" : sold >= cap * 0.8 ? "bg-amber-50 text-amber-900 dark:bg-amber-950/20 dark:text-amber-300" : "bg-card text-muted-foreground")}>
          <span><strong className="tabular-nums">{Math.min(sold, cap)}</strong> of {cap} items sold this month on Tea Shop Free</span>
          <div className="h-1.5 w-28 rounded-full bg-muted overflow-hidden" role="progressbar" aria-label="Free plan items used" aria-valuemin={0} aria-valuemax={cap} aria-valuenow={Math.min(sold, cap)}>
            <div className={cn("h-full rounded-full", sold >= cap ? "bg-red-500" : sold >= cap * 0.8 ? "bg-amber-500" : "bg-emerald-500")} style={{ width: `${Math.min(100, (sold / cap) * 100)}%` }} />
          </div>
          {sold >= cap * 0.8 && <a href="/settings" className="underline font-medium">Unlimited for {priceLabel(PLANS.tea_shop)}</a>}
        </div>
      )}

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
            <div className="flex-1 min-w-0">
              <p className="text-sm text-muted-foreground">{lastToken.summary}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {alerts.print !== "off" && slip && (
                  <button type="button" onClick={printTokenSlip} className="press-squash h-9 px-3 rounded-lg border text-sm font-medium inline-flex items-center gap-1.5">
                    <Printer className="size-4" aria-hidden />Print token
                  </button>
                )}
                {alerts.whatsappTap && lastToken.phone && (() => {
                  const href = waTokenLink(lastToken.phone, orgName, lastToken.token, lastToken.link);
                  return href && (
                    <a href={href} target="_blank" rel="noopener noreferrer" className="press-squash h-9 px-3 rounded-lg bg-emerald-600 text-white text-sm font-medium inline-flex items-center gap-1.5">
                      <MessageCircle className="size-4" aria-hidden />WhatsApp token
                    </a>
                  );
                })()}
              </div>
            </div>
            {lastToken.link && (
              <div className="text-center shrink-0">
                <div className="rounded-lg bg-white p-1.5 ring-1 ring-black/10"><QRCodeSVG value={lastToken.link} size={76} level="M" /></div>
                <p className="mt-1 text-[11px] text-muted-foreground">Customer scans to track</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bill bar */}
      <div className="shrink-0 border-t bg-background p-3 space-y-2">
        <div className="flex items-center gap-2 text-sm">
          <span className="font-semibold tabular-nums">{count} item{count === 1 ? "" : "s"}</span>
          <span className="text-muted-foreground truncate flex-1">
            {lines.map(l => `${l.quantity} ${l.item.name}`).join(" · ") || "Tap items to add"}
          </span>
          {lines.length > 0 && (
            <button onClick={() => setLines([])} className="text-muted-foreground hover:text-foreground p-1" aria-label="Clear bill">
              <RotateCcw className="size-4" />
            </button>
          )}
        </div>
        {lines.length > 0 && (
          <div className="flex gap-1.5 overflow-x-auto -mx-3 px-3 pb-0.5" aria-label="Notes for the tea master">
            {lines.map(l => (
              <span key={l.id} className={cn("shrink-0 inline-flex items-center gap-1 rounded-full border h-8 pl-2.5 pr-2 text-xs",
                l.notes && "border-amber-300 bg-amber-50/60 dark:border-amber-800 dark:bg-amber-950/20")}>
                <span className="font-semibold tabular-nums">{l.quantity}</span>
                <span className="max-w-[9rem] truncate">{l.item.name}</span>
                <NoteButton note={l.notes} onClick={() => setNoteFor(l.id)} className="text-xs max-w-[10rem]" />
              </span>
            ))}
          </div>
        )}
        {wantPhone && count > 0 && (
          <div>
            <label htmlFor="tc-phone" className="sr-only">Customer phone (optional)</label>
            <input id="tc-phone" type="tel" inputMode="tel" autoComplete="off" value={phone} onChange={e => setPhone(e.target.value)}
              placeholder="Customer phone, for the token on WhatsApp (optional)"
              className="w-full h-10 rounded-lg border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" />
          </div>
        )}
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

      {noteFor && (() => {
        const line = lines.find(l => l.id === noteFor);
        if (!line) return null;
        return (
          <NoteDialog itemName={line.item.name} quantity={line.quantity} initial={line.notes} kind={noteKindFor(line.item.category)}
            onClose={() => setNoteFor(null)}
            onSave={(note, justOne) => { setLines(prev => setNote(prev, line.id, note, justOne)); setNoteFor(null); }} />
        );
      })()}

      <TokenSlip slip={slip} paper={alerts.paper} />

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
