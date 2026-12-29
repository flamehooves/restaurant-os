"use client";

// QR ordering at the table: menu, cart, live "My orders" and loyalty "Rewards" (migration 022).
import { use, useCallback, useEffect, useState } from "react";
import { UtensilsCrossed, Receipt, Gift, ShoppingBag, ChevronRight, CheckCircle2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { NoteDialog } from "@/components/pos/item-note";
import { cleanNote, noteKindFor } from "@/lib/item-notes";
import { rememberRound, useGuestOrders } from "@/lib/guest-orders";
import { MenuView } from "@/components/guest/menu-view";
import { CartSheet } from "@/components/guest/cart-sheet";
import { OrdersView } from "@/components/guest/orders-view";
import { RewardsView } from "@/components/guest/rewards-view";
import { TAX_RATE, type CartItem, type CategoryRow, type MenuItemRow, type TableHeader } from "@/components/guest/types";

type Tab = "menu" | "orders" | "rewards";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function savedGuest(): { name?: string; phone?: string } {
  if (typeof window === "undefined") return {};
  try { return JSON.parse(localStorage.getItem("restos.qr.guest") ?? "{}"); } catch { return {}; }
}

async function loadHeader(key: string): Promise<TableHeader | null> {
  const sb = createClient();
  // QR codes carry the table id; older printed ones carry its number
  let tableId = key;
  if (!UUID.test(key)) {
    const { data } = await sb.from("restaurant_tables").select("id").eq("number", key).limit(1).maybeSingle();
    if (!data) return null;
    tableId = (data as { id: string }).id;
  }
  const rpc = await sb.rpc("qr_table_info", { p_table_id: tableId });
  if (!rpc.error) {
    const d = rpc.data as null | { table_id: string; table: string; outlet_id: string; outlet: string | null; org_id: string; name: string; logo: string | null; loyalty: TableHeader["loyalty"] };
    return d ? { tableId: d.table_id, table: d.table, outletId: d.outlet_id, outlet: d.outlet, orgId: d.org_id, name: d.name, logo: d.logo, loyalty: d.loyalty } : null;
  }
  // Before migration 022: what anonymous visitors can read
  const { data: t } = await sb.from("restaurant_tables").select("id, outlet_id, number").eq("id", tableId).maybeSingle();
  if (!t) return null;
  const { data: o } = await sb.from("outlets").select("name, organization_id").eq("id", t.outlet_id).maybeSingle();
  if (!o) return null;
  return { tableId: t.id, table: t.number, outletId: t.outlet_id, outlet: null, orgId: o.organization_id, name: o.name ?? "Restaurant", logo: null, loyalty: null };
}

export default function GuestOrderPage({ params }: { params: Promise<{ tableId: string }> }) {
  const { tableId } = use(params);

  const [info, setInfo] = useState<TableHeader | null>(null);
  const [items, setItems] = useState<MenuItemRow[]>([]);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  const [tab, setTab] = useState<Tab>("menu");
  const [category, setCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [noteFor, setNoteFor] = useState<string | null>(null);
  // The guest's details from their last order on this phone (only shown once the cart opens)
  const [name, setName] = useState(() => savedGuest().name ?? "");
  const [phone, setPhone] = useState(() => savedGuest().phone ?? "");
  const [request, setRequest] = useState("");
  const [placing, setPlacing] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [justPlaced, setJustPlaced] = useState(false);

  const { rounds: allRounds, live, refresh, now } = useGuestOrders();
  const rounds = info ? allRounds.filter(r => r.orgId === info.orgId) : [];
  const openRounds = rounds.filter(r => r.server ? r.server.tab_status === "open" && r.server.kitchen_status !== "served" : now - new Date(r.placedAt).getTime() < 3 * 3600_000).length;

  useEffect(() => {
    let off = false;
    (async () => {
      const h = await loadHeader(decodeURIComponent(tableId));
      if (off) return;
      if (!h) { setState("error"); return; }
      setInfo(h);
      const sb = createClient();
      const [{ data: cats }, { data: menu }] = await Promise.all([
        sb.from("menu_categories").select("id, name, sort_order").eq("organization_id", h.orgId).order("sort_order"),
        sb.from("menu_items").select("id, category_id, name, description, price, image_url, item_code, is_popular, is_available")
          .eq("organization_id", h.orgId).eq("is_available", true).order("item_code"),
      ]);
      if (off) return;
      setCategories((cats ?? []) as CategoryRow[]);
      setItems((menu ?? []) as MenuItemRow[]);
      setState("ready");
    })();
    return () => { off = true; };
  }, [tableId]);

  const add = (m: MenuItemRow) => setCart(prev => {
    const ex = prev.find(c => c.menuItemId === m.id);
    if (ex) return prev.map(c => c.menuItemId === m.id ? { ...c, quantity: c.quantity + 1, total: (c.quantity + 1) * c.unitPrice } : c);
    return [...prev, { menuItemId: m.id, name: m.name, quantity: 1, unitPrice: m.price, total: m.price, imageUrl: m.image_url }];
  });
  const qty = (id: string, d: number) => setCart(prev => prev.flatMap(c => {
    if (c.menuItemId !== id) return [c];
    const q = c.quantity + d;
    return q <= 0 ? [] : [{ ...c, quantity: q, total: q * c.unitPrice }];
  }));
  const closeCart = useCallback(() => setCartOpen(false), []);

  const subtotal = cart.reduce((s, c) => s + c.total, 0);
  const total = subtotal + Math.round(subtotal * TAX_RATE * 100) / 100;
  const count = cart.reduce((s, c) => s + c.quantity, 0);

  async function placeOrder() {
    if (!info || !cart.length) return;
    setPlacing(true);
    setOrderError(null);
    const sb = createClient();
    const lines = cart.map(c => ({ menu_item_id: c.menuItemId, quantity: c.quantity, notes: cleanNote(c.notes) || null }));
    const rpc = await sb.rpc("place_qr_order", {
      p_table_id: info.tableId, p_items: lines,
      p_name: name.trim() || null, p_phone: phone.trim() || null, p_note: cleanNote(request) || null,
    });
    if (rpc.error) {
      const missing = /place_qr_order|schema cache|function/i.test(rpc.error.message);
      setOrderError(missing ? "Ordering from the table is not switched on here yet. Please order with your server." : rpc.error.message);
      setPlacing(false);
      return;
    }
    const res = rpc.data as { token?: string; round_total?: number; total?: number };
    rememberRound({
      token: res.token, tableId: info.tableId, orgId: info.orgId, table: info.table, place: info.name,
      placedAt: new Date().toISOString(), phone: phone.trim() || null,
      items: cart.map(c => ({ name: c.name, quantity: c.quantity, notes: c.notes ?? null })),
      total: res.round_total ?? res.total ?? total,
    });
    try { localStorage.setItem("restos.qr.guest", JSON.stringify({ name: name.trim(), phone: phone.trim() })); } catch { /* ignore */ }
    setCart([]);
    setRequest("");
    setCartOpen(false);
    setPlacing(false);
    setJustPlaced(true);
    setTab("orders");
    window.scrollTo({ top: 0 });
  }

  if (state === "loading") {
    return (
      <main id="main" className="min-h-dvh bg-neutral-100 mx-auto max-w-[520px]" aria-busy="true">
        <div className="bg-white p-4 space-y-4">
          <div className="flex items-center gap-3"><div className="size-11 rounded-2xl bg-neutral-200 animate-pulse" /><div className="h-5 w-40 rounded bg-neutral-200 animate-pulse" /></div>
          <div className="h-12 rounded-2xl bg-neutral-100 animate-pulse" />
        </div>
        <div className="mt-2 bg-white p-4 space-y-6">
          {[0, 1, 2, 3].map(i => (
            <div key={i} className="flex gap-4"><div className="flex-1 space-y-2"><div className="h-4 w-2/3 rounded bg-neutral-200 animate-pulse" /><div className="h-4 w-16 rounded bg-neutral-200 animate-pulse" /><div className="h-3 w-full rounded bg-neutral-100 animate-pulse" /></div><div className="size-[112px] rounded-2xl bg-neutral-200 animate-pulse" /></div>
          ))}
        </div>
        <span className="sr-only">Loading the menu</span>
      </main>
    );
  }

  if (state === "error" || !info) {
    return (
      <main id="main" className="min-h-dvh flex items-center justify-center bg-neutral-100 p-6">
        <div className="text-center max-w-xs">
          <span className="mx-auto size-14 rounded-2xl bg-white flex items-center justify-center ring-1 ring-black/5"><UtensilsCrossed className="size-6 text-neutral-400" aria-hidden /></span>
          <h1 className="mt-4 text-[18px] font-bold">We could not find this table</h1>
          <p className="mt-1 text-[14px] text-neutral-500">The QR code may be old. Please ask your server for help.</p>
        </div>
      </main>
    );
  }

  const noteLine = noteFor ? cart.find(c => c.menuItemId === noteFor) : null;
  const noteCat = noteLine ? categories.find(c => c.id === items.find(i => i.id === noteLine.menuItemId)?.category_id)?.name : undefined;

  return (
    <main id="main" className="min-h-dvh bg-neutral-100 mx-auto max-w-[520px] text-neutral-900 pb-[calc(4.5rem+env(safe-area-inset-bottom))]">
      {tab === "menu" && (
        <MenuView info={info} categories={categories} items={items} cart={cart} search={search} onSearch={setSearch}
          category={category} onCategory={setCategory} onAdd={add} onQty={qty} onNote={setNoteFor} />
      )}

      {tab === "orders" && (
        <>
          {justPlaced && (
            <div role="status" className="mx-3 mt-3 rounded-2xl bg-emerald-700 text-white p-4 flex items-start gap-3">
              <CheckCircle2 className="size-6 shrink-0" aria-hidden />
              <div className="flex-1">
                <p className="text-[16px] font-bold">Order sent to the kitchen</p>
                <p className="text-[13px] text-white/85">It is on your table&apos;s bill. Follow it here as it is cooked.</p>
              </div>
              <button type="button" onClick={() => setJustPlaced(false)} aria-label="Dismiss" className="p-1 -m-1 rounded-full"><X className="size-4" aria-hidden /></button>
            </div>
          )}
          <OrdersView rounds={rounds} live={live} now={now} onBrowse={() => setTab("menu")} onChanged={() => void refresh()} />
        </>
      )}

      {tab === "rewards" && <RewardsView info={info} rounds={rounds} onOrders={() => setTab("orders")} />}

      {tab === "menu" && count > 0 && !cartOpen && (
        <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 px-3 pb-2 mx-auto max-w-[520px]">
          <button type="button" onClick={() => setCartOpen(true)} aria-label={`View cart, ${count} item${count > 1 ? "s" : ""}, ₹${total.toFixed(0)}`}
            className="w-full h-14 rounded-2xl bg-emerald-700 text-white flex items-center justify-between px-4 shadow-[0_10px_30px_-10px_rgba(4,120,87,0.7)] active:scale-[0.99] transition-transform">
            <span className="flex items-center gap-3 text-left">
              <span className="size-9 rounded-xl bg-white/15 flex items-center justify-center"><ShoppingBag className="size-[18px]" aria-hidden /></span>
              <span><span className="block text-[15px] font-bold tabular-nums">{count} item{count > 1 ? "s" : ""} · ₹{total.toFixed(0)}</span><span className="block text-[12px] text-white/80">incl. GST</span></span>
            </span>
            <span className="flex items-center gap-1 text-[15px] font-semibold">View cart<ChevronRight className="size-4" aria-hidden /></span>
          </button>
        </div>
      )}

      <nav aria-label="Sections" className="fixed inset-x-0 bottom-0 z-40 bg-white border-t border-neutral-200 pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto max-w-[520px] grid grid-cols-3">
          {([
            { id: "menu", label: "Menu", icon: UtensilsCrossed, badge: 0 },
            { id: "orders", label: "My orders", icon: Receipt, badge: openRounds },
            { id: "rewards", label: "Rewards", icon: Gift, badge: 0 },
          ] as const).map(t => (
            <button key={t.id} type="button" onClick={() => { setTab(t.id); if (t.id !== "orders") setJustPlaced(false); window.scrollTo({ top: 0 }); }}
              aria-current={tab === t.id ? "page" : undefined}
              className={cn("h-16 flex flex-col items-center justify-center gap-1 text-[12px] font-medium focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-600",
                tab === t.id ? "text-emerald-700" : "text-neutral-500")}>
              <span className="relative">
                <t.icon className="size-[22px]" strokeWidth={tab === t.id ? 2.4 : 1.8} aria-hidden />
                {t.badge > 0 && <span className="absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-700 text-white text-[11px] font-bold flex items-center justify-center tabular-nums">{t.badge}<span className="sr-only"> active</span></span>}
              </span>
              {t.label}
            </button>
          ))}
        </div>
      </nav>

      {cartOpen && (
        <CartSheet info={info} cart={cart} onQty={qty} onNote={setNoteFor} onClose={closeCart}
          name={name} setName={setName} phone={phone} setPhone={setPhone} request={request} setRequest={setRequest}
          placing={placing} error={orderError} onPlace={placeOrder} />
      )}

      {noteLine && (
        <NoteDialog itemName={noteLine.name} quantity={1} initial={noteLine.notes} kind={noteKindFor(noteCat ?? "")}
          onClose={() => setNoteFor(null)}
          onSave={note => { setCart(prev => prev.map(c => c.menuItemId === noteLine.menuItemId ? { ...c, notes: note || undefined } : c)); setNoteFor(null); }} />
      )}
    </main>
  );
}
