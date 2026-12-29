"use client";

import { useState, useMemo, useEffect } from "react";
import Image from "next/image";
import { use } from "react";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { ShoppingCart, Plus, Minus, ChevronRight, CheckCircle2, UtensilsCrossed, Search, X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { NoteButton, NoteDialog } from "@/components/pos/item-note";
import { cleanNote, noteKindFor } from "@/lib/item-notes";

interface CartItem {
  menuItemId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  total: number;
  imageUrl?: string;
  /** "Less spicy", "no onion": goes to the kitchen with this dish */
  notes?: string;
}

interface MenuItemRow {
  id: string;
  category_id: string;
  name: string;
  description?: string;
  price: number;
  image_url?: string;
  item_code: number;
  is_popular?: boolean;
  is_available?: boolean;
}

interface CategoryRow {
  id: string;
  name: string;
  sort_order: number;
}

interface TableInfo {
  id: string;
  outlet_id: string;
  number: string;
}

const TAX_RATE = 0.05;

export default function GuestOrderPage({ params }: { params: Promise<{ tableId: string }> }) {
  const { tableId } = use(params);

  const [tableInfo, setTableInfo]   = useState<TableInfo | null>(null);
  const [menuItems, setMenuItems]   = useState<MenuItemRow[]>([]);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [menuLoading, setMenuLoading] = useState(true);
  const [menuError, setMenuError]   = useState(false);

  const [activeCategory, setActiveCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [noteFor, setNoteFor] = useState<string | null>(null); // menuItemId
  const [checkoutStep, setCheckoutStep] = useState<"menu" | "details" | "confirmed">("menu");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [specialRequest, setSpecialRequest] = useState("");
  const [placing, setPlacing] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  /** The table's name ("B1") once loaded; the URL may hold its id */
  const tableNo = tableInfo?.number ?? "";

  // Load table info, then outlet → org → menu
  useEffect(() => {
    async function load() {
      const supabase = createClient();

      // 1. Find the table: QR codes carry its id; older printed ones carry its number
      const key = decodeURIComponent(tableId);
      const isId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(key);
      const { data: table } = await supabase
        .from("restaurant_tables")
        .select("id, outlet_id, number")
        .eq(isId ? "id" : "number", key)
        .limit(1)
        .maybeSingle();

      if (!table) { setMenuError(true); setMenuLoading(false); return; }
      setTableInfo(table as TableInfo);

      // 2. Get outlet → org
      const { data: outlet } = await supabase
        .from("outlets")
        .select("organization_id")
        .eq("id", (table as TableInfo).outlet_id)
        .single();

      if (!outlet) { setMenuError(true); setMenuLoading(false); return; }
      const orgId = (outlet as { organization_id: string }).organization_id;

      // 3. Load categories and items
      const [{ data: cats }, { data: items }] = await Promise.all([
        supabase.from("menu_categories").select("id, name, sort_order").eq("organization_id", orgId).order("sort_order"),
        supabase.from("menu_items").select("id, category_id, name, description, price, image_url, item_code, is_popular, is_available")
          .eq("organization_id", orgId).eq("is_available", true).order("item_code"),
      ]);

      setCategories((cats ?? []) as CategoryRow[]);
      setMenuItems((items ?? []) as MenuItemRow[]);
      setMenuLoading(false);
    }
    load();
  }, [tableId]);

  const filteredItems = useMemo(() => {
    return menuItems.filter(item => {
      const matchesSearch = !search ||
        item.name.toLowerCase().includes(search.toLowerCase()) ||
        String(item.item_code).includes(search);
      const matchesCategory = activeCategory === "all" || item.category_id === activeCategory;
      return matchesSearch && matchesCategory;
    });
  }, [search, activeCategory, menuItems]);

  function addToCart(item: MenuItemRow) {
    setCart(prev => {
      const existing = prev.find(c => c.menuItemId === item.id);
      if (existing) return prev.map(c => c.menuItemId === item.id ? { ...c, quantity: c.quantity + 1, total: (c.quantity + 1) * c.unitPrice } : c);
      return [...prev, { menuItemId: item.id, name: item.name, quantity: 1, unitPrice: item.price, total: item.price, imageUrl: item.image_url }];
    });
  }

  function updateQty(menuItemId: string, delta: number) {
    setCart(prev => prev.flatMap(c => {
      if (c.menuItemId !== menuItemId) return [c];
      const q = c.quantity + delta;
      if (q <= 0) return [];
      return [{ ...c, quantity: q, total: q * c.unitPrice }];
    }));
  }

  const subtotal = cart.reduce((s, c) => s + c.total, 0);
  const tax = subtotal * TAX_RATE;
  const total = subtotal + tax;
  const totalQty = cart.reduce((s, c) => s + c.quantity, 0);

  async function placeOrder() {
    if (!tableInfo) return;
    setPlacing(true);
    setOrderError(null);
    const supabase = createClient();

    // Migration 021: one checked call (menu prices, rate limits). Falls back to direct inserts before it runs.
    const rpc = await supabase.rpc("place_qr_order", {
      p_table_id: tableInfo.id,
      p_items: cart.map(c => ({ menu_item_id: c.menuItemId, quantity: c.quantity, notes: c.notes || null })),
      p_name: customerName || null,
      p_phone: customerPhone || null,
      p_note: cleanNote(specialRequest) || null,
    });
    if (!rpc.error) {
      setCheckoutStep("confirmed");
      setCartOpen(false);
      setPlacing(false);
      return;
    }
    if (!/place_qr_order|schema cache|function/i.test(rpc.error.message)) {
      setOrderError(rpc.error.message);
      setPlacing(false);
      return;
    }

    const orderNumber = `#${Date.now().toString().slice(-4)}`;

    try {
      const { data: order } = await supabase.from("orders").insert({
        outlet_id: tableInfo.outlet_id,
        order_number: orderNumber,
        type: "dine_in",
        status: "in_progress",
        table_id: tableInfo.id,
        table_number: tableNo,
        customer_name: customerName || undefined,
        customer_phone: customerPhone || undefined,
        source: "qr",
        subtotal,
        tax_amount: tax,
        total,
        payment_status: "pending",
        notes: specialRequest || undefined,
      }).select().single();
      if (!order) throw new Error("order insert failed");

      if (order) {
        await supabase.from("order_items").insert(
          cart.map(item => ({
            order_id: order.id,
            name: item.name,
            quantity: item.quantity,
            unit_price: item.unitPrice,
            total: item.total,
            notes: item.notes || null,
          }))
        );

        const { data: ko } = await supabase.from("kitchen_orders").insert({
          order_id: order.id,
          outlet_id: tableInfo.outlet_id,
          order_number: orderNumber,
          table_name: `Table ${tableNo}`,
          source: "qr",
          status: "new",
          customer_name: customerName || undefined,
          customer_phone: customerPhone || undefined,
        }).select().single();

        if (ko) {
          await supabase.from("kitchen_order_items").insert(
            cart.map(item => ({
              kitchen_order_id: ko.id,
              name: item.name,
              quantity: item.quantity,
              // the dish's own note, then anything for the whole order (allergies)
              notes: [item.notes, cleanNote(specialRequest)].filter(Boolean).join(" · ") || null,
            }))
          );
        }

        // Mark table occupied + start timing session
        await supabase.from("restaurant_tables").update({
          status: "occupied",
          occupied_since: new Date().toISOString(),
          current_order_id: order.id,
        }).eq("id", tableInfo.id);

        await supabase.from("table_sessions").insert({
          outlet_id: tableInfo.outlet_id,
          table_id: tableInfo.id,
          table_number: tableNo,
          order_id: order.id,
          order_number: orderNumber,
          occupied_at: new Date().toISOString(),
        });
      }
    } catch (e) {
      console.error(e);
      setOrderError("Your order could not be sent. Please ask your server.");
      setPlacing(false);
      return;
    }

    setCheckoutStep("confirmed");
    setCartOpen(false);
    setPlacing(false);
  }

  if (menuLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="size-8 animate-spin text-muted-foreground" />
          <p className="text-sm text-muted-foreground">Loading menu…</p>
        </div>
      </div>
    );
  }

  if (menuError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-6 text-center">
        <div>
          <p className="text-lg font-semibold mb-2">Table not found</p>
          <p className="text-sm text-muted-foreground">This QR code may be invalid or the table has been removed.</p>
        </div>
      </div>
    );
  }

  if (checkoutStep === "confirmed") {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center bg-background">
        <div className="w-full max-w-sm">
          <div className="size-20 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center mx-auto mb-6">
            <CheckCircle2 className="size-10 text-emerald-600 dark:text-emerald-400" />
          </div>
          <h1 className="text-2xl font-bold mb-2">Order Placed!</h1>
          <p className="text-muted-foreground mb-1">Your order is heading to the kitchen.</p>
          <p className="text-sm text-muted-foreground mb-6">Table {tableNo} · Order confirmed</p>

          <div className="border rounded-xl p-4 bg-card text-left space-y-2 mb-6">
            {cart.map(c => (
              <div key={c.menuItemId} className="flex justify-between text-sm">
                <span className="text-muted-foreground">{c.quantity}× {c.name}</span>
                <span className="font-medium">₹{c.total.toFixed(0)}</span>
              </div>
            ))}
            <div className="border-t pt-2 mt-2 flex justify-between font-semibold">
              <span>Total</span>
              <span>₹{total.toFixed(0)}</span>
            </div>
          </div>


          <p className="text-xs text-muted-foreground mt-6">
            Sit back and relax. Your server will bring everything to Table {tableNo}.
          </p>
        </div>
      </div>
    );
  }

  return (
    <main id="main" tabIndex={-1} className="min-h-screen bg-background pb-24 outline-none">
      {/* Header */}
      <div className="sticky top-0 z-20 bg-background/95 backdrop-blur border-b">
        <div className="flex items-center justify-between px-4 h-14">
          <div className="flex items-center gap-2">
            <div className="size-7 rounded-lg bg-foreground flex items-center justify-center">
              <UtensilsCrossed className="size-3.5 text-background" />
            </div>
            <div>
              <p className="text-sm font-semibold leading-none">Menu</p>
              <p className="text-[12px] text-muted-foreground">Table {tableNo}</p>
            </div>
          </div>
          <button
            onClick={() => setCartOpen(true)}
            aria-label={totalQty > 0 ? `Open cart, ${totalQty} item${totalQty === 1 ? "" : "s"}` : "Open cart"}
            className="relative p-2 rounded-full bg-foreground text-background"
          >
            <ShoppingCart className="size-4" aria-hidden />
            {totalQty > 0 && (
              <span className="absolute -top-1 -right-1 size-4 rounded-full bg-amber-500 text-white text-[11px] font-bold flex items-center justify-center">
                {totalQty}
              </span>
            )}
          </button>
        </div>

        <div className="px-4 pb-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
            <Input
              placeholder="Search dishes or item code..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-9 h-9 text-sm bg-muted/40"
            />
          </div>
        </div>

        <div className="flex gap-1.5 px-4 pb-3 overflow-x-auto scrollbar-hide">
          <button
            onClick={() => setActiveCategory("all")}
            className={cn("shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-colors",
              activeCategory === "all" ? "bg-foreground text-background" : "bg-muted text-muted-foreground")}
          >
            All
          </button>
          {categories.map(cat => (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={cn("shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-colors",
                activeCategory === cat.id ? "bg-foreground text-background" : "bg-muted text-muted-foreground")}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Menu */}
      <div className="px-4 pt-4 space-y-8">
        {menuItems.length === 0 ? (
          <div className="text-center py-20 text-sm text-muted-foreground">
            Menu is being set up. Check back soon!
          </div>
        ) : activeCategory === "all" ? (
          categories.map(cat => {
            const items = filteredItems.filter(i => i.category_id === cat.id);
            if (items.length === 0) return null;
            return (
              <div key={cat.id}>
                <h2 className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-3">{cat.name}</h2>
                <div className="space-y-2">
                  {items.map(item => <MenuRow key={item.id} item={item} cart={cart} onAdd={() => addToCart(item)} onUpdate={updateQty} />)}
                </div>
              </div>
            );
          })
        ) : (
          <div className="space-y-2">
            {filteredItems.map(item => <MenuRow key={item.id} item={item} cart={cart} onAdd={() => addToCart(item)} onUpdate={updateQty} />)}
          </div>
        )}
      </div>

      {totalQty > 0 && !cartOpen && (
        <div className="fixed bottom-4 left-4 right-4 z-20">
          <button
            onClick={() => setCartOpen(true)}
            className="w-full bg-foreground text-background rounded-xl py-4 flex items-center justify-between px-5 shadow-lg"
          >
            <span className="size-6 rounded-full bg-background/20 text-xs font-bold flex items-center justify-center">{totalQty}</span>
            <span className="font-semibold">View Order</span>
            <span className="font-bold">₹{total.toFixed(0)}</span>
          </button>
        </div>
      )}

      {/* Cart sheet */}
      {cartOpen && (
        <div className="fixed inset-0 z-30 flex flex-col">
          <div className="flex-1 bg-black/40" onClick={() => setCartOpen(false)} />
          <div className="bg-background rounded-t-2xl p-5 max-h-[85vh] overflow-y-auto">
            {checkoutStep === "menu" ? (
              <>
                <div className="flex items-center justify-between mb-5">
                  <h2 className="text-base font-semibold">Your Order · Table {tableNo}</h2>
                  <button onClick={() => setCartOpen(false)} className="p-1 rounded-full hover:bg-muted" aria-label="Close cart">
                    <X className="size-4" />
                  </button>
                </div>
                <div className="space-y-3 mb-5">
                  {cart.map(c => (
                    <div key={c.menuItemId} className="flex items-center gap-3">
                      {c.imageUrl && <Image src={c.imageUrl} alt="" width={48} height={48} className="size-12 rounded-lg object-cover shrink-0" unoptimized />}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{c.name}</p>
                        <p className="text-xs text-muted-foreground">₹{c.unitPrice}/ea</p>
                        <NoteButton note={c.notes} onClick={() => setNoteFor(c.menuItemId)} className="mt-0.5" />
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button onClick={() => updateQty(c.menuItemId, -1)} aria-label={`One less ${c.name}`} className="size-6 rounded-full bg-muted flex items-center justify-center"><Minus className="size-3" /></button>
                        <span className="text-sm font-semibold w-4 text-center">{c.quantity}</span>
                        <button onClick={() => updateQty(c.menuItemId, 1)} aria-label={`One more ${c.name}`} className="size-6 rounded-full bg-muted flex items-center justify-center"><Plus className="size-3" /></button>
                      </div>
                      <span className="text-sm font-semibold w-14 text-right">₹{c.total.toFixed(0)}</span>
                    </div>
                  ))}
                </div>
                <div className="border-t pt-4 space-y-1.5 mb-5 text-sm">
                  <div className="flex justify-between text-muted-foreground"><span>Subtotal</span><span>₹{subtotal.toFixed(0)}</span></div>
                  <div className="flex justify-between text-muted-foreground"><span>GST 5%</span><span>₹{tax.toFixed(0)}</span></div>
                  <div className="flex justify-between font-bold text-base pt-1"><span>Total</span><span>₹{total.toFixed(0)}</span></div>
                </div>
                <Button className="w-full h-12 text-base font-semibold" onClick={() => setCheckoutStep("details")}>
                  Proceed <ChevronRight className="size-4 ml-1" />
                </Button>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between mb-5">
                  <h2 className="text-base font-semibold">Your Details</h2>
                  <button onClick={() => setCheckoutStep("menu")} className="text-xs text-muted-foreground">← Back</button>
                </div>
                <div className="space-y-4 mb-5">
                  <div>
                    <label htmlFor="g-name" className="text-xs font-medium text-muted-foreground block mb-1.5">Name <span className="text-muted-foreground/50">(optional)</span></label>
                    <Input id="g-name" autoComplete="name" value={customerName} onChange={e => setCustomerName(e.target.value)} placeholder="Your name" className="h-11" />
                  </div>
                  <div>
                    <label htmlFor="g-phone" className="text-xs font-medium text-muted-foreground block mb-1.5">Phone <span className="text-muted-foreground/50">(optional)</span></label>
                    <Input id="g-phone" autoComplete="tel" aria-describedby="g-phone-hint" value={customerPhone} onChange={e => setCustomerPhone(e.target.value)} placeholder="10-digit mobile number" type="tel" className="h-11" />
                    <p id="g-phone-hint" className="text-[12px] text-muted-foreground mt-1">Shared only with this restaurant, so they can reach you about this order.</p>
                  </div>
                  <div>
                    <label htmlFor="g-request" className="text-xs font-medium text-muted-foreground block mb-1.5">For the whole order <span className="text-muted-foreground/50">(optional)</span></label>
                    <Input id="g-request" value={specialRequest} onChange={e => setSpecialRequest(e.target.value)} placeholder="Allergies, e.g. no nuts in anything" className="h-11" />
                    <p className="text-[12px] text-muted-foreground mt-1">For one dish, go back and tap Add note under it.</p>
                  </div>
                </div>
                <div className="flex justify-between text-sm font-bold mb-4">
                  <span>Total payable</span><span>₹{total.toFixed(0)}</span>
                </div>
                {orderError && <p role="alert" className="mb-3 text-sm text-red-600">{orderError}</p>}
                <Button className="w-full h-12 text-base font-semibold" onClick={placeOrder} disabled={placing}>
                  {placing ? <><Loader2 className="size-4 mr-2 animate-spin" />Placing…</> : "Place Order → Kitchen"}
                </Button>
                <p className="text-[12px] text-muted-foreground text-center mt-3">Payment collected at the table by your server</p>
                <p className="text-[11px] text-muted-foreground text-center mt-2 leading-relaxed">
                  Your order details go to this restaurant, using Restos. <a href="/privacy" target="_blank" className="underline">Privacy</a>
                  {" · "}<a href={`/privacy/request${tableInfo ? `?t=${tableInfo.id}` : ""}`} target="_blank" className="underline">Your data</a>
                </p>
              </>
            )}
          </div>
        </div>
      )}
      {noteFor && (() => {
        const line = cart.find(c => c.menuItemId === noteFor);
        if (!line) return null;
        const catName = categories.find(c => c.id === menuItems.find(m => m.id === line.menuItemId)?.category_id)?.name;
        return (
          <NoteDialog itemName={line.name} quantity={1} initial={line.notes} kind={noteKindFor(catName)}
            onClose={() => setNoteFor(null)}
            onSave={note => { setCart(prev => prev.map(c => c.menuItemId === line.menuItemId ? { ...c, notes: note || undefined } : c)); setNoteFor(null); }} />
        );
      })()}
    </main>
  );
}

function MenuRow({ item, cart, onAdd, onUpdate }: {
  item: MenuItemRow;
  cart: CartItem[];
  onAdd: () => void;
  onUpdate: (id: string, delta: number) => void;
}) {
  const inCart = cart.find(c => c.menuItemId === item.id);
  return (
    <div className="flex items-center gap-3 py-3 border-b last:border-0">
      {item.image_url && (
        <div className="relative size-20 rounded-xl overflow-hidden shrink-0">
          <Image src={item.image_url} alt={item.name} fill className="object-cover" sizes="80px" unoptimized />
        </div>
      )}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 mb-0.5">
          <p className="text-sm font-semibold truncate">{item.name}</p>
          {item.is_popular && <Badge className="text-[11px] h-4 px-1.5 bg-amber-100 text-amber-700 border-0 hover:bg-amber-100">Popular</Badge>}
        </div>
        {item.description && <p className="text-[13px] text-muted-foreground line-clamp-2 mb-1">{item.description}</p>}
        <p className="text-sm font-bold">₹{item.price.toFixed(0)}</p>
      </div>
      <div className="shrink-0">
        {inCart ? (
          <div className="flex items-center gap-2">
            <button onClick={() => onUpdate(item.id, -1)} aria-label={`One less ${item.name}`} className="size-7 rounded-full border flex items-center justify-center"><Minus className="size-3" /></button>
            <span className="text-sm font-bold w-4 text-center">{inCart.quantity}</span>
            <button onClick={() => onUpdate(item.id, 1)} aria-label={`One more ${item.name}`} className="size-7 rounded-full bg-foreground text-background flex items-center justify-center"><Plus className="size-3" /></button>
          </div>
        ) : (
          <button onClick={onAdd} aria-label={`Add ${item.name}`} className="size-8 rounded-full bg-foreground text-background flex items-center justify-center shadow-sm">
            <Plus className="size-4" />
          </button>
        )}
      </div>
    </div>
  );
}
