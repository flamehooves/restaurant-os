"use client";

import { useState, useMemo, useEffect, useCallback } from "react";
import Image from "next/image";
import {
  Search, Plus, Minus, Trash2, ChevronRight, Printer,
  X, ImageIcon, UserCircle, Star, ClipboardList,
  CheckCircle2, PlusCircle, Banknote, ArrowRightLeft, Tag,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import {
  getMenuItems, getMenuCategories, getRestaurantTables, updateRestaurantTable,
  getActiveDraftForTable, openTableTab, addRoundToTab, finaliseTab,
  mergeTabToTable,
  type DraftOrder, type DraftItem,
} from "@/lib/crud";
import type { MenuItem, SalesOrderItem, Customer } from "@/lib/types";
import { createClient } from "@/lib/supabase/client";
import { useOrg } from "@/contexts/org-context";
import { cn } from "@/lib/utils";
import { getPlan, monthlyItemsMessage } from "@/lib/plans";
import { itemsSoldThisMonth } from "@/lib/usage";
import { toast } from "sonner";
import { printReceipt } from "@/lib/print-receipt";
import { useReviewQr } from "@/components/reviews/review-qr-dialog";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { TablePicker } from "@/components/pos/table-picker";
import { TeaCounter } from "@/components/pos/tea-counter";
import { NoteButton, NoteDialog } from "@/components/pos/item-note";
import { addOne, changeQty, lineId, noteKindFor, qtyOf, setNote } from "@/lib/item-notes";
import { ServiceQueuePanel } from "@/components/pos/service-queue";
import { useServiceQueue } from "@/lib/service-queue";
import { TABLE_STATUS } from "@/lib/table-status";
import { VoidItemDialog, CancelOrderDialog, type VoidTarget } from "@/components/pos/adjust-dialogs";
import { getKitchenSummary, unservedMessage, voidOrderItem, cancelOrder, type KitchenSummary } from "@/lib/bill-adjustments";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";

// ─── Types ────────────────────────────────────────────────────────────────────

/** A cart line; `notes` is the special request sent to the kitchen */
type CartItem = SalesOrderItem;

interface TableRow {
  id: string; number: string; section: string; capacity: number; status: string; occupied_since?: string | null;
}

const ORDER_TYPES    = ["Dine In", "Takeaway", "Delivery"] as const;
const PAYMENT_METHODS = ["Cash", "Card", "UPI", "Wallet"] as const;
const TAX_RATE       = 0.05;
const POINTS_PER_RUPEE = 1;

// ─── Menu item card ───────────────────────────────────────────────────────────

function ItemCard({ item, count, onAdd }: {
  item: MenuItem; count: number; onAdd: () => void;
}) {
  const inCart = count > 0;
  return (
    <button
      onClick={onAdd}
      className={cn(
        "relative text-left border rounded-xl overflow-hidden hover:border-foreground/30 hover:shadow-sm transition-all bg-card group",
        inCart && "border-foreground/40 ring-1 ring-foreground/20"
      )}
    >
      <div className="relative h-28 bg-muted/40 border-b overflow-hidden">
        {item.imageUrl ? (
          <Image src={item.imageUrl} alt="" fill
            className="object-cover group-hover:scale-105 transition-transform duration-300" sizes="(max-width:768px) 50vw,25vw" unoptimized />
        ) : (
          <div className="h-full flex flex-col items-center justify-center">
            <ImageIcon className="size-5 text-muted-foreground/25" />
            <span className="text-[11px] text-muted-foreground/30 mt-1 font-medium tracking-wide">Add photo</span>
          </div>
        )}
        <span className="absolute bottom-1.5 left-2 text-[11px] font-mono font-semibold bg-black/50 text-white px-1.5 py-0.5 rounded backdrop-blur-sm">
          #{item.itemCode}
        </span>
        {item.tags?.includes("popular") && (
          <span className="absolute top-1.5 right-1.5 text-[11px] bg-amber-400/90 text-amber-950 px-1.5 py-0.5 rounded-full font-semibold backdrop-blur-sm whitespace-nowrap">
            Popular
          </span>
        )}
      </div>
      <div className="p-3">
        <p className="text-xs font-semibold leading-tight mb-1 line-clamp-1">{item.name}</p>
        <p className="text-[12px] text-muted-foreground leading-relaxed line-clamp-2 mb-2.5 min-h-[2.5rem]">{item.description}</p>
        <div className="flex items-center justify-between">
          <span className="text-sm font-bold tabular-nums">₹{item.basePrice.toFixed(0)}</span>
          {inCart && (
            <span className="size-5 rounded-full bg-foreground text-background flex items-center justify-center text-[12px] font-bold shrink-0">
              {count}
            </span>
          )}
        </div>
      </div>
    </button>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

/** Tea shops get the one-tap counter; restaurants the full POS (tables, tabs, kitchen) */
export default function POSPage() {
  const { businessType } = useOrg();
  return businessType === "tea_shop" ? <TeaCounter /> : <RestaurantPOS />;
}

function RestaurantPOS() {
  const { outletId, orgId, staffName, orgName, orgLogo, role, planId } = useOrg();

  /** Free plans: block sending past the monthly sales cap (fresh count each time) */
  async function overMonthlyCap(adding: number): Promise<boolean> {
    if (getPlan(planId).limits?.monthlyItems == null) return false;
    const msg = monthlyItemsMessage(planId, await itemsSoldThisMonth(outletId), adding);
    if (msg) toast.error("Monthly limit reached", { description: msg });
    return !!msg;
  }
  const reviewQr = useReviewQr();

  // Fetch org details for receipt (address, phone, GSTIN)
  const [orgDetails, setOrgDetails] = useState<{ address?: string; phone?: string; gstin?: string }>({});
  useEffect(() => {
    if (!orgId) return;
    const sb = createClient();
    sb.from("organizations").select("address, phone, gstin").eq("id", orgId).single()
      .then(({ data }) => { if (data) setOrgDetails({ address: (data as Record<string,unknown>).address as string, phone: (data as Record<string,unknown>).phone as string, gstin: (data as Record<string,unknown>).gstin as string }); });
  }, [orgId]);

  // ── Data ──
  const [menuItems,   setMenuItems]   = useState<MenuItem[]>([]);
  const [categories,  setCategories]  = useState<{ id: string; name: string }[]>([]);
  const [tables,      setTables]      = useState<TableRow[]>([]);
  const [menuLoading, setMenuLoading] = useState(true);

  // ── Order state ──
  const [search,         setSearch]         = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const [orderType,      setOrderType]      = useState<typeof ORDER_TYPES[number]>("Dine In");
  const [selectedTable,  setSelectedTable]  = useState<string | null>(null);   // table number
  const [selectedTableId,setSelectedTableId] = useState<string | null>(null);  // table UUID
  const [cart,           setCart]           = useState<CartItem[]>([]);
  const [noteFor,        setNoteFor]        = useState<string | null>(null); // cart line id

  // ── Draft / tab state ──
  const [draftOrder,     setDraftOrder]     = useState<DraftOrder | null>(null);
  const [draftLoading,   setDraftLoading]   = useState(false);

  // Kitchen status of the open tab — the bill can't close while food is unserved
  const [kitchen, setKitchen] = useState<KitchenSummary>({ newCount: 0, preparing: 0, ready: 0, served: 0, unserved: 0 });
  const [voidTarget, setVoidTarget] = useState<VoidTarget | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const queue = useServiceQueue(outletId);

  // ── Customer ──
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerName,  setCustomerName]  = useState("");
  const [matchedCustomer, setMatchedCustomer] = useState<Customer | null>(null);

  // ── Payment dialog ──
  const [paymentDialog,  setPaymentDialog]  = useState(false);
  const [paymentMethod,  setPaymentMethod]  = useState<typeof PAYMENT_METHODS[number]>("Cash");
  const [discount,       setDiscount]       = useState(0);
  const [tip,            setTip]            = useState(0);
  const [submitting,     setSubmitting]     = useState(false);

  // ── Coupon code ──
  const [couponCode,      setCouponCode]      = useState("");
  const [couponLoading,   setCouponLoading]   = useState(false);
  const [couponError,     setCouponError]     = useState("");
  const [appliedCampaign, setAppliedCampaign] = useState<{ id: string; name: string; discount_type: string; discount_value: number } | null>(null);

  // ── Table picker ──
  const [tablePickerOpen, setTablePickerOpen] = useState(false);

  // ── Merge / transfer dialog ──
  const [mergeDialogOpen, setMergeDialogOpen] = useState(false);
  const [merging, setMerging] = useState(false);

  // ── Load menu + tables ──
  useEffect(() => {
    async function load() {
      const [items, cats, tbls] = await Promise.all([
        getMenuItems(orgId),
        getMenuCategories(orgId),
        getRestaurantTables(outletId),
      ]);
      setMenuItems(items.map(i => {
        const row = i as Record<string, unknown>;
        const cat = row.menu_categories as Record<string, unknown> | null;
        return {
          id: i.id, organizationId: (row.organization_id as string) ?? "",
          categoryId: (row.category_id as string) ?? "",
          categoryName: (cat?.name as string) ?? "",
          name: i.name, description: (row.description as string) ?? "",
          basePrice: (row.price as number) ?? 0, taxRate: TAX_RATE,
          isActive: true, isAvailable: (row.is_available as boolean) ?? true,
          preparationTime: 0, imageUrl: (row.image_url as string) ?? undefined,
          itemCode: (row.item_code as number) ?? 0,
          tags: (row.is_popular as boolean) ? ["popular"] : [],
        } as MenuItem;
      }));
      setCategories(cats.map(c => ({ id: c.id, name: c.name })));
      setTables(tbls.map(t => {
        const row = t as Record<string, unknown>;
        return { id: t.id, number: t.number, section: (t.section as string) ?? "Main",
          capacity: (t.capacity as number) ?? 4, status: (row.status as string) ?? "available",
          occupied_since: (row.occupied_since as string | null) ?? null };
      }));
      setMenuLoading(false);
    }
    if (orgId && outletId) load();
  }, [orgId, outletId]);

  // ── When table is selected, check for active draft ──
  const checkForDraft = useCallback(async (tableNumber: string) => {
    setDraftLoading(true);
    const draft = await getActiveDraftForTable(outletId, tableNumber);
    setDraftOrder(draft);
    if (draft) {
      setCustomerName(draft.customer_name ?? "");
      setCustomerPhone(draft.customer_phone ?? "");
      // A QR guest's phone: load their loyalty profile so the bill credits their points
      if (draft.customer_phone) void handlePhoneLookup(draft.customer_phone).then(() => {
        if (draft.customer_name) setCustomerName(prev => prev || draft.customer_name || "");
      });
      toast.info(`Table ${tableNumber} has an open tab`, { description: `${draft.items.length} item(s) · ₹${draft.total.toFixed(0)}` });
    }
    setDraftLoading(false);
  }, [outletId]);

  // ── Watch the open tab's kitchen tickets (live) ──
  const draftId = draftOrder?.id ?? null;
  useEffect(() => {
    if (!draftId) return;
    const sb = createClient();
    let cancelled = false;
    const refresh = () => getKitchenSummary(draftId).then(k => { if (!cancelled) setKitchen(k); });
    refresh();
    const channel = sb.channel(`pos-kitchen-${draftId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "kitchen_orders", filter: `order_id=eq.${draftId}` }, refresh)
      .subscribe();
    return () => { cancelled = true; sb.removeChannel(channel); };
  }, [draftId]);
  const kitchenBlocked = !!draftId && kitchen.unserved > 0;

  // ── Cart helpers ──
  const filteredItems = useMemo(() => menuItems.filter(item => {
    const matchSearch = !search ||
      item.name.toLowerCase().includes(search.toLowerCase()) ||
      String(item.itemCode).includes(search.trim());
    const matchCat = activeCategory === "all" || item.categoryId === activeCategory;
    return matchSearch && matchCat && item.isAvailable;
  }), [search, activeCategory, menuItems]);

  // Lines are keyed by line id: a line with a note stays separate from the plain one
  function addToCart(item: MenuItem) {
    setCart(prev => addOne(prev, () => ({ id: lineId(), menuItemId: item.id, name: item.name,
      quantity: 1, unitPrice: item.basePrice, total: item.basePrice }), item.id));
  }
  function updateQty(lineKey: string, delta: number) { setCart(prev => changeQty(prev, lineKey, delta)); }
  function removeFromCart(lineKey: string) { setCart(prev => prev.filter(c => c.id !== lineKey)); }

  // ── Totals ──
  const cartSubtotal  = cart.reduce((s, c) => s + c.total, 0);
  const draftSubtotal = draftOrder?.subtotal ?? 0;
  // Full bill (draft items + new cart items)
  const billSubtotal  = draftSubtotal + cartSubtotal;
  const billDiscount  = discount;
  const billTax       = (billSubtotal - billDiscount) * TAX_RATE;
  const billTip       = tip;
  const billTotal     = billSubtotal - billDiscount + billTax + billTip;
  const pointsToEarn  = Math.floor(billTotal * POINTS_PER_RUPEE);

  // For takeaway/delivery (no draft system), use cart-only totals
  const simpleSubtotal = cartSubtotal;
  const simpleTax      = (simpleSubtotal - discount) * TAX_RATE;
  const simpleTotal    = simpleSubtotal - discount + simpleTax + tip;

  // ── Customer lookup ──
  async function handlePhoneLookup(phone: string) {
    setCustomerPhone(phone);
    const last10 = phone.replace(/\D/g, "").slice(-10);
    if (last10.length === 10) {
      const sb = createClient();
      // Match on the last 10 digits, so "+91 98765 43210" finds "9876543210"
      const { data } = await sb.from("customers").select("*").eq("organization_id", orgId).ilike("phone", `%${last10}`)
        .order("last_visit_at", { ascending: false }).limit(1).maybeSingle();
      if (data) {
        const row = data as Record<string, unknown>;
        setMatchedCustomer({
          id: data.id, organizationId: orgId, name: data.name, phone: data.phone,
          email: row.email as string | undefined,
          loyaltyPoints: (row.loyalty_points as number) ?? 0,
          totalSpend: (row.total_spend as number) ?? 0,
          visitCount: (row.visit_count as number) ?? 0,
          tier: (row.tier as Customer["tier"]) ?? "bronze",
          referralCode: (row.referral_code as string) ?? "",
          referralCount: (row.referral_count as number) ?? 0,
          cashbackBalance: (row.cashback_balance as number) ?? 0,
          joinedAt: new Date(row.joined_at as string),
          lastVisitAt: new Date(row.last_visit_at as string),
        });
        setCustomerName(data.name);
      } else {
        setMatchedCustomer(null);
      }
    } else {
      setMatchedCustomer(null);
    }
  }

  // ── Actions ──

  /** Dine In — first round: create draft + send to kitchen */
  async function openTab() {
    if (cart.length === 0) { toast.error("Add items first"); return; }
    if (!selectedTable || !selectedTableId) { toast.error("Select a table first"); return; }
    if (await overMonthlyCap(cart.reduce((n, i) => n + i.quantity, 0))) return;
    // Guard: if the table is already occupied but we have no draft loaded (edge case), block creation
    const tableRow = tables.find(t => t.id === selectedTableId);
    if (tableRow?.status === "occupied" && !draftOrder) {
      toast.error(`Table ${selectedTable} is already occupied — resume or clear the tab first`);
      return;
    }
    setSubmitting(true);
    const orderNumber = `#${Date.now().toString().slice(-4)}`;
    const { draft, error } = await openTableTab({
      outletId, orgId, orderNumber,
      tableNumber: selectedTable, tableId: selectedTableId,
      staffName,
      customerName:  matchedCustomer?.name ?? (customerName || undefined),
      customerPhone: customerPhone || undefined,
      customerId:    matchedCustomer?.id ?? undefined,
      items: cart.map(i => ({ name: i.name, quantity: i.quantity, unitPrice: i.unitPrice, total: i.total, notes: i.notes })),
    });
    if (error || !draft) { toast.error("Failed to open tab"); setSubmitting(false); return; }
    setDraftOrder(draft);
    setCart([]);
    setMobileCartOpen(false);
    setTables(prev => prev.map(t => t.id === selectedTableId ? { ...t, status: "occupied", occupied_since: new Date().toISOString() } : t));
    toast.success(`Tab opened for Table ${selectedTable}`, {
      description: `${draft.items.length} item(s) sent to kitchen · ₹${draft.total.toFixed(0)}`,
    });
    setSubmitting(false);
  }

  /** Dine In — subsequent rounds: add items to existing draft */
  async function addRound() {
    if (cart.length === 0) { toast.error("Add items to the new round first"); return; }
    if (!draftOrder) return;
    if (await overMonthlyCap(cart.reduce((n, i) => n + i.quantity, 0))) return;
    setSubmitting(true);
    const { newSubtotal, newTax, newTotal, itemIds } = await addRoundToTab({
      orderId: draftOrder.id,
      outletId,
      orderNumber: draftOrder.order_number,
      tableNumber: draftOrder.table_number,
      staffName,
      items: cart.map(i => ({ name: i.name, quantity: i.quantity, unitPrice: i.unitPrice, total: i.total, notes: i.notes })),
      existingSubtotal: draftOrder.subtotal,
    });
    setDraftOrder(prev => prev ? {
      ...prev,
      subtotal:  newSubtotal,
      tax_amount: newTax,
      total:     newTotal,
      items: [...prev.items, ...cart.map((i, idx) => ({
        id: itemIds[idx] ?? `round-${Date.now()}-${idx}`,
        name: i.name, quantity: i.quantity, unit_price: i.unitPrice, total: i.total, notes: i.notes ?? null,
      }))],
    } : null);
    setCart([]);
    toast.success(`Round added to Table ${draftOrder.table_number}`, {
      description: `${cart.length} item(s) sent to kitchen`,
    });
    setSubmitting(false);
  }

  /** Dine In — open payment dialog for the full bill */
  async function requestBill() {
    if (!draftOrder) return;
    // Re-check live: never close a bill while the kitchen still has this table's food
    const k = await getKitchenSummary(draftOrder.id);
    setKitchen(k);
    if (k.unserved > 0) {
      toast.error("Can't close the bill yet", { description: `${unservedMessage(k)}. Mark them served on the Kitchen screen, or remove the items.` });
      return;
    }
    setDiscount(0); setTip(0);
    setPaymentDialog(true);
  }

  /** Dine In — finalize: pay + free table */
  async function finaliseBill() {
    if (!draftOrder || !selectedTableId) return;
    setSubmitting(true);
    const k = await getKitchenSummary(draftOrder.id);
    if (k.unserved > 0) {
      setKitchen(k);
      toast.error("Can't close the bill yet", { description: unservedMessage(k) });
      setSubmitting(false);
      setPaymentDialog(false);
      return;
    }
    const tableIdToFree = selectedTableId;
    await finaliseTab({
      orderId:       draftOrder.id,
      tableId:       selectedTableId,
      paymentMethod: paymentMethod.toLowerCase(),
      staffName,
      discount,
      tip,
      subtotal:      draftOrder.subtotal + cartSubtotal, // include any lingering cart
    });

    // Loyalty update
    const sb = createClient();
    if (matchedCustomer) {
      const newPoints = (matchedCustomer.loyaltyPoints ?? 0) + pointsToEarn;
      const newTier = newPoints >= 15000 ? "platinum" : newPoints >= 5000 ? "gold" : newPoints >= 1000 ? "silver" : "bronze";
      await sb.from("customers").update({
        loyalty_points: newPoints, tier: newTier,
        total_spend: (matchedCustomer.totalSpend ?? 0) + billTotal,
        visit_count: (matchedCustomer.visitCount ?? 0) + 1,
        last_visit_at: new Date().toISOString(),
      }).eq("id", matchedCustomer.id);
    } else if (customerPhone.replace(/\D/g, "").length >= 10) {
      // New guest: a phone is enough to start earning (QR guests often skip the name)
      const phone10 = customerPhone.replace(/\D/g, "").slice(-10);
      const name = customerName.trim() || `Guest ${phone10.slice(-4)}`;
      await sb.from("customers").insert({
        organization_id: orgId, name, phone: phone10,
        loyalty_points: pointsToEarn, total_spend: billTotal, visit_count: 1,
        referral_code: `${name.split(" ")[0].toUpperCase().replace(/[^A-Z0-9]/g, "") || "GUEST"}${Math.floor(Math.random() * 9000) + 1000}`,
      });
    }

    if (appliedCampaign) {
      const sbCamp = createClient();
      const { data: campRow } = await sbCamp.from("campaigns").select("current_uses").eq("id", appliedCampaign.id).single();
      if (campRow) await sbCamp.from("campaigns").update({ current_uses: (campRow as { current_uses: number }).current_uses + 1 }).eq("id", appliedCampaign.id);
    }
    setPaymentDialog(false);
    const paidOrder = { orgId, outletId, orderId: draftOrder.id, orderNumber: draftOrder.order_number, tableNumber: draftOrder.table_number };
    toast.success(
      `Table ${draftOrder.table_number} billed · ₹${billTotal.toFixed(0)}`,
      {
        description: matchedCustomer ? `+${pointsToEarn} pts for ${matchedCustomer.name}` : `${paymentMethod}`,
        duration: 10000,
        action: { label: "Get review", onClick: () => { void reviewQr.openFor(paidOrder); } },
      }
    );

    // Print receipt
    printReceipt({
      orgName, orgLogo,
      orgAddress: orgDetails.address, orgPhone: orgDetails.phone, orgGstin: orgDetails.gstin,
      orderNumber: draftOrder.order_number,
      orderType: "Dine In",
      tableNumber: draftOrder.table_number,
      customerName: matchedCustomer?.name ?? (customerName || null),
      customerPhone: customerPhone || null,
      cashierName: staffName,
      paymentMethod,
      printedAt: new Date(),
      items: draftOrder.items.map(i => ({ name: i.name, quantity: i.quantity, unitPrice: i.unit_price, total: i.total, notes: i.notes })),
      subtotal: draftOrder.subtotal + cartSubtotal,
      discountAmount: discount,
      taxAmount: billTax,
      tipAmount: tip,
      total: billTotal,
      loyaltyPointsEarned: pointsToEarn > 0 ? pointsToEarn : undefined,
      loyaltyPointsBalance: matchedCustomer ? (matchedCustomer.loyaltyPoints ?? 0) + pointsToEarn : undefined,
    });

    resetAll();
    setTables(prev => prev.map(t => t.id === tableIdToFree ? { ...t, status: "available" } : t));
    setSubmitting(false);
  }

  /** Takeaway / Delivery — immediate charge (original flow) */
  async function handleImmediatePayment() {
    if (cart.length === 0) return;
    if (await overMonthlyCap(cart.reduce((n, i) => n + i.quantity, 0))) return;
    setSubmitting(true);
    const sb = createClient();
    const orderNumber = `#${Date.now().toString().slice(-4)}`;
    try {
      const { data: order } = await sb.from("orders").insert({
        outlet_id: outletId, order_number: orderNumber,
        type: orderType === "Takeaway" ? "takeaway" : "delivery",
        status: "completed",
        customer_id: matchedCustomer?.id ?? undefined,
        customer_name: matchedCustomer?.name ?? (customerName || undefined),
        customer_phone: customerPhone || undefined,
        source: "pos",
        subtotal: simpleSubtotal,
        tax_amount: simpleTax,
        discount_amount: discount,
        tip,
        total: simpleTotal,
        payment_status: "paid",
        payment_method: paymentMethod.toLowerCase(),
        cashier_name: staffName,
      }).select().single();
      if (order) {
        await sb.from("order_items").insert(cart.map(i => ({
          order_id: order.id, name: i.name, quantity: i.quantity,
          unit_price: i.unitPrice, total: i.total, notes: i.notes || null,
        })));
        const { data: ko } = await sb.from("kitchen_orders").insert({
          order_id: order.id, outlet_id: outletId, order_number: orderNumber,
          table_name: orderType === "Takeaway" ? "Takeaway" : "Delivery",
          source: "pos", status: "new",
          customer_name: matchedCustomer?.name ?? (customerName || undefined),
          priority: "normal",
        }).select().single();
        if (ko) {
          await sb.from("kitchen_order_items").insert(
            cart.map(i => ({ kitchen_order_id: ko.id, name: i.name, quantity: i.quantity, notes: i.notes || null }))
          );
        }
        // Loyalty
        if (matchedCustomer) {
          const pts = Math.floor(simpleTotal * POINTS_PER_RUPEE);
          const newPts = (matchedCustomer.loyaltyPoints ?? 0) + pts;
          const tier = newPts >= 15000 ? "platinum" : newPts >= 5000 ? "gold" : newPts >= 1000 ? "silver" : "bronze";
          await sb.from("customers").update({ loyalty_points: newPts, tier,
            total_spend: (matchedCustomer.totalSpend ?? 0) + simpleTotal,
            visit_count: (matchedCustomer.visitCount ?? 0) + 1,
            last_visit_at: new Date().toISOString() }).eq("id", matchedCustomer.id);
        }
      }
      if (appliedCampaign) {
        const { data: campRow } = await sb.from("campaigns").select("current_uses").eq("id", appliedCampaign.id).single();
        if (campRow) await sb.from("campaigns").update({ current_uses: (campRow as { current_uses: number }).current_uses + 1 }).eq("id", appliedCampaign.id);
      }
      setPaymentDialog(false);
      const paidOrderId = order?.id as string | undefined;
      toast.success(`${orderType} order · ₹${simpleTotal.toFixed(0)} · ${paymentMethod}`, paidOrderId ? {
        duration: 10000,
        action: { label: "Get review", onClick: () => { void reviewQr.openFor({ orgId, outletId, orderId: paidOrderId, orderNumber }); } },
      } : undefined);

      // Print receipt
      printReceipt({
        orgName, orgLogo,
        orgAddress: orgDetails.address, orgPhone: orgDetails.phone, orgGstin: orgDetails.gstin,
        orderNumber,
        orderType,
        customerName: matchedCustomer?.name ?? (customerName || null),
        customerPhone: customerPhone || null,
        cashierName: staffName,
        paymentMethod,
        printedAt: new Date(),
        items: cart.map(i => ({ name: i.name, quantity: i.quantity, unitPrice: i.unitPrice, total: i.total, notes: i.notes })),
        subtotal: simpleSubtotal,
        discountAmount: discount,
        taxAmount: simpleTax,
        tipAmount: tip,
        total: simpleTotal,
        loyaltyPointsEarned: matchedCustomer ? Math.floor(simpleTotal * POINTS_PER_RUPEE) : undefined,
      });

      resetAll();
    } catch (e) {
      console.error(e);
      toast.error("Failed to place order");
    }
    setSubmitting(false);
  }

  async function applyCoupon(currentSubtotal: number) {
    const code = couponCode.trim();
    if (!code) return;
    setCouponLoading(true);
    setCouponError("");
    const sb = createClient();
    const { data, error } = await sb
      .from("campaigns")
      .select("id, name, discount_type, discount_value, min_order_value, max_uses, current_uses, status, start_date, end_date, days_of_week")
      .eq("organization_id", orgId)
      .ilike("promo_code", code)
      .single();
    setCouponLoading(false);
    if (error || !data) { setCouponError("Invalid promo code"); return; }
    const camp = data as { id: string; name: string; discount_type: string; discount_value: number; min_order_value: number; max_uses: number | null; current_uses: number; status: string; start_date: string | null; end_date: string | null; days_of_week: number[] | null };
    if (camp.status !== "active") { setCouponError("This promo code is not active"); return; }
    const today = new Date();
    const todayStr = today.toISOString().split("T")[0];
    if (camp.start_date && todayStr < camp.start_date) { setCouponError("Promo code not yet valid"); return; }
    if (camp.end_date && todayStr > camp.end_date) { setCouponError("Promo code has expired"); return; }
    if (camp.days_of_week && camp.days_of_week.length > 0 && !camp.days_of_week.includes(today.getDay())) {
      setCouponError("Promo code not valid today"); return;
    }
    if (currentSubtotal < camp.min_order_value) {
      setCouponError(`Minimum order ₹${camp.min_order_value.toFixed(0)} required`); return;
    }
    if (camp.max_uses !== null && camp.current_uses >= camp.max_uses) {
      setCouponError("Promo code usage limit reached"); return;
    }
    const discountAmt = camp.discount_type === "percentage"
      ? Math.round((currentSubtotal * camp.discount_value) / 100)
      : camp.discount_value;
    setDiscount(discountAmt);
    setAppliedCampaign({ id: camp.id, name: camp.name, discount_type: camp.discount_type, discount_value: camp.discount_value });
    setCouponError("");
  }

  function removeCoupon() {
    setAppliedCampaign(null);
    setCouponCode("");
    setCouponError("");
    setDiscount(0);
  }

  async function handleVoid(v: { qty: number; reason: string; note: string }) {
    if (!draftOrder || !voidTarget) return;
    const res = await voidOrderItem({
      orderId: draftOrder.id, outletId, item: voidTarget, qty: v.qty,
      reason: v.reason, note: v.note, staffName,
    });
    if (res.error) { toast.error(res.error); return; }
    const fresh = await getActiveDraftForTable(outletId, draftOrder.table_number);
    if (fresh) setDraftOrder(fresh);
    setKitchen(await getKitchenSummary(draftOrder.id));
    setVoidTarget(null);
    toast.success(`${v.qty}× ${voidTarget.name} removed`, {
      description: res.stage && res.stage !== "new" ? `Was ${res.stage === "served" ? "already served" : res.stage} — logged` : "Kitchen ticket updated",
    });
  }

  async function handleCancelTab(v: { reason: string; note: string }) {
    if (!draftOrder) return;
    const tableNo = draftOrder.table_number;
    const tableIdToFree = selectedTableId;
    const res = await cancelOrder({ orderId: draftOrder.id, outletId, tableId: tableIdToFree, reason: v.reason, note: v.note, staffName });
    if (res.error) { toast.error(res.error); return; }
    setCancelOpen(false);
    resetAll();
    if (tableIdToFree) setTables(prev => prev.map(t => t.id === tableIdToFree ? { ...t, status: "available" } : t));
    toast.success(`Table ${tableNo} order cancelled`, { description: `${v.reason} — table freed` });
  }

  /**
   * Change Dine In / Takeaway / Delivery without losing the items already picked.
   * Only the table / open-tab context is dropped (it doesn't apply to takeaway or delivery);
   * an open tab stays open on its table and can be resumed by selecting the table again.
   */
  function switchOrderType(t: typeof ORDER_TYPES[number]) {
    if (t === orderType) return;
    const hadTab = !!draftOrder;
    setOrderType(t);
    setSelectedTable(null); setSelectedTableId(null);
    setDraftOrder(null);
    if (cart.length > 0) {
      toast.info(`Switched to ${t}`, {
        description: `${cart.length} item${cart.length > 1 ? "s" : ""} kept in the order${hadTab ? " · the table's open tab is unchanged" : ""}`,
      });
    }
  }

  function resetAll() {
    setMobileCartOpen(false);
    setCart([]); setDiscount(0); setTip(0);
    setSelectedTable(null); setSelectedTableId(null);
    setDraftOrder(null); setCustomerPhone(""); setCustomerName(""); setMatchedCustomer(null);
    setCouponCode(""); setCouponError(""); setAppliedCampaign(null);
  }

  async function handleMergeTab(targetTable: TableRow) {
    if (!draftOrder || !selectedTableId) return;
    // Load target table's draft
    const targetDraft = await getActiveDraftForTable(outletId, targetTable.number);
    if (!targetDraft) {
      toast.error(`Table ${targetTable.number} has no open tab to merge into`);
      return;
    }
    setMerging(true);
    const { error } = await mergeTabToTable({
      fromOrderId: draftOrder.id,
      fromTableId: selectedTableId,
      toOrderId: targetDraft.id,
      toTableId: targetTable.id,
    });
    if (error) {
      toast.error("Failed to merge tabs");
      setMerging(false);
      return;
    }
    toast.success(`Tab merged into Table ${targetTable.number}`);
    setMergeDialogOpen(false);
    setTables(prev => prev.map(t => t.id === selectedTableId ? { ...t, status: "available" } : t));
    resetAll();
    setMerging(false);
  }

  const isDineIn = orderType === "Dine In";
  const hasDraft  = isDineIn && !!draftOrder;

  return (
    <div className="flex h-full overflow-hidden bg-muted/20">
      {/* ── Left: Menu ── */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top bar */}
        <div className="min-h-14 py-2 flex flex-wrap items-center gap-2 lg:gap-3 px-3 lg:px-4 border-b bg-background shrink-0">
          <SegmentedControl
            ariaLabel="Order type"
            value={orderType}
            onChange={switchOrderType}
            options={ORDER_TYPES.map(t => ({ value: t, label: t }))}
          />
          {isDineIn && (
            <button onClick={() => setTablePickerOpen(true)}
              className={cn("flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs hover:bg-muted transition-colors",
                hasDraft && "border-violet-400 dark:border-violet-700 bg-violet-50 dark:bg-violet-950/20"
              )}>
              <span className="text-muted-foreground">Table:</span>
              <span className="font-medium">{selectedTable ?? "Select"}</span>
              {hasDraft && <span className="size-1.5 rounded-full bg-violet-500 animate-pulse" />}
            </button>
          )}
          <button
            onClick={() => setQueueOpen(true)}
            className={cn(
              "press-squash flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs hover:bg-muted transition-colors",
              queue.counts.waiting > 0 && "border-amber-400 bg-amber-50 dark:border-amber-700 dark:bg-amber-950/20"
            )}
            title={`${queue.counts.waiting} ready & waiting · ${queue.counts.inKitchen} in kitchen`}
          >
            <ClipboardList className="size-3.5" />
            <span className="font-medium">Queue</span>
            {queue.counts.waiting > 0 && (
              <span className="min-w-5 h-5 px-1 rounded-full bg-amber-500 text-white text-[11px] font-bold flex items-center justify-center tabular-nums">
                {queue.counts.waiting}
              </span>
            )}
            {queue.counts.inKitchen > 0 && (
              <span className="text-muted-foreground tabular-nums hidden xl:inline">· {queue.counts.inKitchen} cooking</span>
            )}
          </button>
          <div className="relative basis-full sm:basis-auto sm:flex-1 sm:ml-auto sm:max-w-64">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
            <Input value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Search or item code (#101)..." className="pl-8 h-8 text-xs" />
          </div>
        </div>

        {/* Category tabs */}
        <div className="flex gap-1 px-4 py-2.5 border-b bg-background shrink-0 overflow-x-auto">
          <button onClick={() => setActiveCategory("all")}
            className={cn("shrink-0 px-3 py-1 rounded-md text-xs font-medium transition-colors",
              activeCategory === "all" ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted")}>
            All
          </button>
          {categories.map(cat => (
            <button key={cat.id} onClick={() => setActiveCategory(cat.id)}
              className={cn("shrink-0 px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap",
                activeCategory === cat.id ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted")}>
              {cat.name}
            </button>
          ))}
        </div>

        {/* Menu grid */}
        <div className="flex-1 overflow-y-auto p-3 lg:p-4 pb-20 lg:pb-4">
          {menuLoading ? (
            <div className="flex items-center justify-center h-full text-xs text-muted-foreground">Loading menu…</div>
          ) : filteredItems.length === 0 ? (
            <div className="text-center py-20 text-sm text-muted-foreground">
              {menuItems.length === 0 ? "No menu items yet — add them in the Menu section." : "No items match your search"}
            </div>
          ) : activeCategory === "all" ? (
            <div className="space-y-8">
              {categories.map(cat => {
                const catItems = filteredItems.filter(i => i.categoryId === cat.id);
                if (!catItems.length) return null;
                return (
                  <div key={cat.id}>
                    <div className="flex items-center gap-3 mb-3">
                      <h3 className="text-xs font-semibold uppercase tracking-widest">{cat.name}</h3>
                      <div className="flex-1 h-px bg-border" />
                      <span className="text-[12px] text-muted-foreground">{catItems.length} items</span>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
                      {catItems.map(item => (
                        <ItemCard key={item.id} item={item} count={qtyOf(cart, item.id)} onAdd={() => addToCart(item)} />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
              {filteredItems.map(item => (
                <ItemCard key={item.id} item={item} count={qtyOf(cart, item.id)} onAdd={() => addToCart(item)} />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Mobile: sticky bar that opens the order sheet */}
      {(cart.length > 0 || hasDraft) && !mobileCartOpen && (
        <button
          onClick={() => setMobileCartOpen(true)}
          className="lg:hidden fixed inset-x-3 z-30 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] h-12 rounded-xl bg-foreground text-background shadow-lg flex items-center justify-between px-4 text-sm font-semibold press-squash"
        >
          <span>
            {hasDraft ? `Table ${draftOrder.table_number}` : "View order"}
            {cart.length > 0 && ` · ${cart.reduce((n, i) => n + i.quantity, 0)} new`}
          </span>
          <span className="tabular-nums">₹{((draftOrder?.total ?? 0) + cartSubtotal).toFixed(0)} →</span>
        </button>
      )}

      {/* ── Right: Cart / Tab — side panel on lg+, full-screen sheet on mobile ── */}
      <div className={cn(
        "flex-col bg-card",
        "lg:flex lg:static lg:w-72 xl:w-80 lg:border-l lg:shrink-0",
        mobileCartOpen ? "flex fixed inset-0 z-40 pb-[env(safe-area-inset-bottom)]" : "hidden"
      )}>

        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3.5 border-b shrink-0">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold">
              {hasDraft ? `Table ${draftOrder.table_number}` : "Current Order"}
            </h2>
            {hasDraft && (
              <span className="text-[12px] font-semibold bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-400 px-1.5 py-0.5 rounded-full whitespace-nowrap">
                Open Tab
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {(cart.length > 0 || hasDraft) && (
              <button onClick={() => { setCart([]); if (!hasDraft) resetAll(); }}
                className="text-muted-foreground hover:text-red-500 transition-colors p-1" aria-label="Clear order">
                <X className="size-3.5" />
              </button>
            )}
            <button onClick={() => setMobileCartOpen(false)} className="lg:hidden text-xs font-medium px-2 py-1 rounded-md border">
              Back to menu
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {/* ── Draft: previous items ── */}
          {hasDraft && (
            <div className="border-b">
              <div className="px-3 pt-3 pb-1 flex items-center gap-2">
                <ClipboardList className="size-3 text-muted-foreground" />
                <span className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Previous items ({draftOrder.items.length})
                </span>
              </div>
              <div className="px-3 pb-3 space-y-1.5">
                {draftOrder.items.map((item: DraftItem) => (
                  <div key={item.id} className="group flex items-center gap-2 text-xs text-muted-foreground">
                    <span className="size-5 rounded-full bg-muted text-[11px] font-bold flex items-center justify-center shrink-0">
                      {item.quantity}
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block truncate">{item.name}</span>
                      {item.notes && <span className="block truncate text-[11px] italic text-amber-700 dark:text-amber-400">{item.notes}</span>}
                    </span>
                    <span className="tabular-nums shrink-0">₹{Number(item.total).toFixed(0)}</span>
                    <button
                      onClick={() => setVoidTarget({ id: item.id, name: item.name, quantity: item.quantity, unit_price: Number(item.unit_price) })}
                      disabled={item.id.startsWith("local-") || item.id.startsWith("round-")}
                      className="press-squash size-6 -mr-1 rounded-md flex items-center justify-center text-muted-foreground/60 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-30"
                      aria-label={`Remove ${item.name} from the bill`}
                      title="Remove / void item"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                ))}
                <div className="flex justify-between text-[12px] text-muted-foreground pt-1 border-t mt-1">
                  <span>Tab so far</span>
                  <span className="font-semibold tabular-nums">₹{draftOrder.total.toFixed(0)}</span>
                </div>
              </div>
            </div>
          )}

          {/* ── New cart items ── */}
          {cart.length === 0 && !hasDraft ? (
            <div className="flex flex-col items-center justify-center h-full text-center p-6">
              <div className="size-12 rounded-full bg-muted flex items-center justify-center mb-3">
                <Search className="size-4 text-muted-foreground/40" />
              </div>
              <p className="text-sm font-medium mb-1">Order is empty</p>
              <p className="text-xs text-muted-foreground">
                {isDineIn ? "Select a table, then tap menu items" : "Tap items from the menu to add them"}
              </p>
            </div>
          ) : cart.length === 0 && hasDraft ? (
            <div className="flex flex-col items-center justify-center py-8 text-center px-4">
              <PlusCircle className="size-8 text-muted-foreground/30 mb-2" />
              <p className="text-xs text-muted-foreground">Tap menu items to add another round</p>
            </div>
          ) : (
            <div className={cn("p-3 space-y-2", hasDraft && "")}>
              {hasDraft && cart.length > 0 && (
                <div className="flex items-center gap-2 mb-2">
                  <div className="flex-1 h-px bg-border" />
                  <span className="text-[12px] text-muted-foreground font-semibold uppercase tracking-wider shrink-0">+ Adding now</span>
                  <div className="flex-1 h-px bg-border" />
                </div>
              )}
              {cart.map(item => (
                <div key={item.id} className="flex items-center gap-2 rounded-lg bg-muted/40 p-2.5">
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium leading-tight truncate">{item.name}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">₹{item.unitPrice.toFixed(0)} each</p>
                    <NoteButton note={item.notes} onClick={() => setNoteFor(item.id)} className="mt-1" />
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button onClick={() => updateQty(item.id, -1)} aria-label={`Decrease ${item.name} quantity`}
                      className="size-6 rounded border flex items-center justify-center hover:bg-background transition-colors">
                      <Minus className="size-3" aria-hidden="true" />
                    </button>
                    <span className="text-xs font-semibold w-5 text-center tabular-nums">{item.quantity}</span>
                    <button onClick={() => updateQty(item.id, 1)} aria-label={`Increase ${item.name} quantity`}
                      className="size-6 rounded border flex items-center justify-center hover:bg-background transition-colors">
                      <Plus className="size-3" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="w-14 text-right">
                    <p className="text-xs font-semibold tabular-nums">₹{item.total.toFixed(0)}</p>
                    <button onClick={() => removeFromCart(item.id)} aria-label={`Remove ${item.name} from cart`}
                      className="text-muted-foreground hover:text-red-500 transition-colors">
                      <Trash2 className="size-3 mt-0.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ── Customer lookup ── */}
        {(cart.length > 0 || hasDraft) && (
          <div className="border-t p-3 space-y-2">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-widest text-muted-foreground">
              <UserCircle className="size-3" /> Customer
            </div>
            <Input placeholder="Phone (lookup / new)" value={customerPhone}
              onChange={e => handlePhoneLookup(e.target.value)}
              className="h-7 text-xs" type="tel" />
            {matchedCustomer ? (
              <div className="flex items-center gap-2 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 rounded-lg px-2.5 py-1.5">
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold truncate">{matchedCustomer.name}</p>
                  <p className="text-[12px] text-emerald-600 dark:text-emerald-400">
                    {matchedCustomer.loyaltyPoints.toLocaleString("en-IN")} pts · {matchedCustomer.tier}
                  </p>
                </div>
                <Star className="size-3 text-emerald-500 shrink-0" />
              </div>
            ) : customerPhone.length >= 3 && !hasDraft && (
              <Input placeholder="Customer name (new)" value={customerName}
                onChange={e => setCustomerName(e.target.value)} className="h-7 text-xs" />
            )}
          </div>
        )}

        {/* ── Bottom actions ── */}
        <div className="border-t p-3 space-y-2 shrink-0">
          {isDineIn ? (
            hasDraft ? (
              // Existing tab: add round or request bill
              <div className="space-y-2">
                {cart.length > 0 && (
                  <>
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>New round</span>
                      <span className="tabular-nums font-semibold">₹{cartSubtotal.toFixed(0)}</span>
                    </div>
                    <Button className="w-full h-9 text-xs gap-1.5 bg-blue-600 hover:bg-blue-700 text-white"
                      onClick={addRound} disabled={submitting}>
                      <PlusCircle className="size-3.5" />
                      Send to Kitchen · ₹{cartSubtotal.toFixed(0)}
                    </Button>
                  </>
                )}
                <Separator />
                <div className="flex justify-between text-sm font-bold">
                  <span>Full Tab</span>
                  <span className="tabular-nums">₹{(draftOrder.total + cartSubtotal).toFixed(0)}</span>
                </div>
                {kitchenBlocked && (
                  <div className="flex gap-2 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-2 text-[12px] text-amber-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
                    <ChefHat className="size-3.5 shrink-0 mt-0.5" />
                    <span>
                      <b>Serve all food before billing.</b>{" "}
                      {[kitchen.newCount && `${kitchen.newCount} not started`, kitchen.preparing && `${kitchen.preparing} preparing`, kitchen.ready && `${kitchen.ready} ready to serve`].filter(Boolean).join(" · ")}
                    </span>
                  </div>
                )}
                <Button className="w-full h-9 text-xs gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
                  onClick={requestBill} disabled={submitting || kitchenBlocked}
                  title={kitchenBlocked ? unservedMessage(kitchen) : undefined}>
                  <Banknote className="size-3.5" />
                  Bill & Checkout
                </Button>
                <Button variant="outline" size="sm" className="w-full h-8 text-xs gap-1.5"
                  onClick={() => setMergeDialogOpen(true)}>
                  <ArrowRightLeft className="size-3.5" />
                  Transfer to Another Table
                </Button>
                <button
                  onClick={() => setCancelOpen(true)}
                  className="w-full text-[12px] text-muted-foreground hover:text-red-600 transition-colors py-1"
                >
                  Cancel this order…
                </button>
              </div>
            ) : (
              // No draft: open tab (first round)
              cart.length > 0 ? (
                <div className="space-y-2">
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>Items to send</span>
                    <span className="tabular-nums font-semibold">₹{cartSubtotal.toFixed(0)}</span>
                  </div>
                  {!selectedTable && (
                    <p className="text-[12px] text-amber-600 dark:text-amber-400">← Select a table first</p>
                  )}
                  <Button className="w-full h-9 text-xs gap-1.5"
                    onClick={openTab} disabled={submitting || !selectedTable || draftLoading}>
                    <ChefHat className="size-3.5" />
                    {draftLoading ? "Checking table…" : "Send to Kitchen & Open Tab"}
                  </Button>
                </div>
              ) : null
            )
          ) : (
            // Takeaway / Delivery
            cart.length > 0 ? (
              <div className="space-y-2.5">
                {/* Coupon code row */}
                {appliedCampaign ? (
                  <div className="flex items-center gap-2 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-lg px-2.5 py-1.5">
                    <Tag className="size-3 text-emerald-600 shrink-0" />
                    <span className="text-[12px] text-emerald-700 dark:text-emerald-400 flex-1 font-medium truncate">
                      {appliedCampaign.name} — {appliedCampaign.discount_type === "percentage" ? `${appliedCampaign.discount_value}% off` : `₹${appliedCampaign.discount_value} off`}
                    </span>
                    <button onClick={removeCoupon} aria-label="Remove promo code" className="text-emerald-600 hover:text-emerald-800"><X className="size-3" aria-hidden="true" /></button>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <div className="flex gap-1.5">
                      <Input
                        value={couponCode} onChange={e => { setCouponCode(e.target.value); setCouponError(""); }}
                        onKeyDown={e => { if (e.key === "Enter") applyCoupon(simpleSubtotal); }}
                        placeholder="Promo code" className="h-7 text-xs flex-1" />
                      <Button size="sm" variant="outline" className="h-7 text-xs px-2.5"
                        disabled={couponLoading || !couponCode.trim()}
                        onClick={() => applyCoupon(simpleSubtotal)}>
                        {couponLoading ? "…" : "Apply"}
                      </Button>
                    </div>
                    {couponError && <p className="text-[12px] text-destructive">{couponError}</p>}
                  </div>
                )}
                <div className="flex gap-2">
                  <div className="flex-1">
                    <label className="text-[12px] text-muted-foreground block mb-1">Discount (₹)</label>
                    <Input type="number" min="0" value={discount || ""} onChange={e => { setDiscount(Number(e.target.value)); if (appliedCampaign) setAppliedCampaign(null); }} placeholder="0" className="h-7 text-xs" />
                  </div>
                  <div className="flex-1">
                    <label className="text-[12px] text-muted-foreground block mb-1">Tip (₹)</label>
                    <Input type="number" min="0" value={tip || ""} onChange={e => setTip(Number(e.target.value))} placeholder="0" className="h-7 text-xs" />
                  </div>
                </div>
                <Separator />
                <div className="space-y-1 text-xs">
                  <div className="flex justify-between text-muted-foreground"><span>Subtotal</span><span>₹{simpleSubtotal.toFixed(0)}</span></div>
                  {discount > 0 && <div className="flex justify-between text-emerald-600"><span>Discount</span><span>−₹{discount.toFixed(0)}</span></div>}
                  <div className="flex justify-between text-muted-foreground"><span>GST (5%)</span><span>₹{simpleTax.toFixed(0)}</span></div>
                  {tip > 0 && <div className="flex justify-between text-muted-foreground"><span>Tip</span><span>₹{tip.toFixed(0)}</span></div>}
                </div>
                <Separator />
                <div className="flex justify-between font-bold text-sm">
                  <span>Total</span><span className="tabular-nums">₹{simpleTotal.toFixed(0)}</span>
                </div>
                <Button className="w-full h-9 gap-2" onClick={() => setPaymentDialog(true)}>
                  Charge ₹{simpleTotal.toFixed(0)} <ChevronRight className="size-4" />
                </Button>
              </div>
            ) : null
          )}
        </div>
      </div>

      <ServiceQueuePanel
        open={queueOpen}
        onClose={() => setQueueOpen(false)}
        tickets={queue.tickets}
        counts={queue.counts}
        handOver={queue.handOver}
        undoHandOver={queue.undoHandOver}
      />

      {/* ── Table picker dialog ── */}
      <TablePicker
        open={tablePickerOpen}
        onOpenChange={setTablePickerOpen}
        tables={tables}
        selected={selectedTable}
        onPick={async (table) => {
          setSelectedTable(table.number);
          setSelectedTableId(table.id);
          setTablePickerOpen(false);
          // Keep the items already picked: on a table with an open tab they become the next round
          setDraftOrder(null);
          await checkForDraft(table.number);
        }}
        onSetStatus={async (table, status) => {
          setTables(prev => prev.map(t => t.id === table.id ? { ...t, status } : t));
          const err = await updateRestaurantTable(table.id, { status });
          if (err) {
            setTables(prev => prev.map(t => t.id === table.id ? { ...t, status: table.status } : t));
            toast.error("Couldn't update the table", { description: err.message });
          } else {
            toast.success(`Table ${table.number} marked ${TABLE_STATUS[status].label.toLowerCase()}`);
          }
        }}
      />

      {/* ── Merge / Transfer Tab dialog ── */}
      <Dialog open={mergeDialogOpen} onOpenChange={setMergeDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-sm">Transfer Tab to Another Table</DialogTitle>
          </DialogHeader>
          <p className="text-xs text-muted-foreground">
            All items from Table {draftOrder?.table_number} will be moved to the selected table&apos;s tab.
            Table {draftOrder?.table_number} will be freed.
          </p>
          <div className="grid grid-cols-3 gap-2 py-2">
            {tables.filter(t => t.status === "occupied" && t.id !== selectedTableId).map(table => (
              <button key={table.id}
                disabled={merging}
                onClick={() => handleMergeTab(table)}
                className="p-3 rounded-lg border text-center hover:border-foreground/50 transition-colors cursor-pointer">
                <p className="text-sm font-bold">{table.number}</p>
                <p className="text-[12px] text-muted-foreground mt-0.5">{table.capacity} seats</p>
                <p className="text-[12px] mt-0.5 font-semibold text-amber-600 dark:text-amber-400">● Occupied</p>
              </button>
            ))}
            {tables.filter(t => t.status === "occupied" && t.id !== selectedTableId).length === 0 && (
              <p className="col-span-3 text-center text-xs text-muted-foreground py-4">No other occupied tables found.</p>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Payment dialog (Dine In bill OR takeaway charge) ── */}
      <Dialog open={paymentDialog} onOpenChange={v => { if (!submitting) setPaymentDialog(v); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-sm">
              {hasDraft ? `Bill — Table ${draftOrder?.table_number}` : "Collect Payment"}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {/* Bill breakdown */}
            <div className="bg-muted/40 rounded-xl p-4 space-y-2 text-xs">
              {hasDraft && (
                <>
                  <div className="flex justify-between text-muted-foreground">
                    <span>Items ({(draftOrder?.items.length ?? 0) + cart.length})</span>
                    <span className="tabular-nums">₹{(draftOrder?.subtotal ?? 0 + cartSubtotal).toFixed(0)}</span>
                  </div>
                  {/* Coupon code */}
                  {appliedCampaign ? (
                    <div className="flex items-center gap-2 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-lg px-2.5 py-1.5">
                      <Tag className="size-3 text-emerald-600 shrink-0" />
                      <span className="text-[12px] text-emerald-700 dark:text-emerald-400 flex-1 font-medium truncate">
                        {appliedCampaign.name} — {appliedCampaign.discount_type === "percentage" ? `${appliedCampaign.discount_value}% off` : `₹${appliedCampaign.discount_value} off`}
                      </span>
                      <button onClick={removeCoupon} aria-label="Remove promo code" className="text-emerald-600 hover:text-emerald-800"><X className="size-3" aria-hidden="true" /></button>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <div className="flex gap-1.5">
                        <Input
                          value={couponCode} onChange={e => { setCouponCode(e.target.value); setCouponError(""); }}
                          onKeyDown={e => { if (e.key === "Enter") applyCoupon(draftOrder?.subtotal ?? 0 + cartSubtotal); }}
                          placeholder="Promo code" className="h-7 text-xs flex-1" />
                        <Button size="sm" variant="outline" className="h-7 text-xs px-2.5"
                          disabled={couponLoading || !couponCode.trim()}
                          onClick={() => applyCoupon(draftOrder?.subtotal ?? 0 + cartSubtotal)}>
                          {couponLoading ? "…" : "Apply"}
                        </Button>
                      </div>
                      {couponError && <p className="text-[12px] text-destructive">{couponError}</p>}
                    </div>
                  )}
                  <div className="flex gap-2 items-center">
                    <div className="flex-1">
                      <label className="text-[12px] text-muted-foreground block mb-1">Discount (₹)</label>
                      <Input type="number" min="0" value={discount || ""} onChange={e => { setDiscount(Number(e.target.value)); if (appliedCampaign) setAppliedCampaign(null); }} placeholder="0" className="h-7 text-xs" />
                    </div>
                    <div className="flex-1">
                      <label className="text-[12px] text-muted-foreground block mb-1">Tip (₹)</label>
                      <Input type="number" min="0" value={tip || ""} onChange={e => setTip(Number(e.target.value))} placeholder="0" className="h-7 text-xs" />
                    </div>
                  </div>
                  {discount > 0 && <div className="flex justify-between text-emerald-600"><span>Discount</span><span>−₹{discount.toFixed(0)}</span></div>}
                  <div className="flex justify-between text-muted-foreground"><span>GST 5%</span><span>₹{billTax.toFixed(0)}</span></div>
                  {tip > 0 && <div className="flex justify-between text-muted-foreground"><span>Tip</span><span>₹{tip.toFixed(0)}</span></div>}
                </>
              )}
              <div className="flex items-center justify-between pt-1 border-t">
                <span className="text-sm font-bold">Total Due</span>
                <span className="text-2xl font-bold tabular-nums">₹{(hasDraft ? billTotal : simpleTotal).toFixed(0)}</span>
              </div>
            </div>

            {/* Payment method */}
            <div>
              <p className="text-xs font-medium mb-2">Payment Method</p>
              <div className="grid grid-cols-2 gap-2">
                {PAYMENT_METHODS.map(pm => (
                  <button key={pm} onClick={() => setPaymentMethod(pm)} aria-pressed={paymentMethod === pm}
                    className={cn("py-2 px-3 rounded-lg border text-sm font-medium transition-colors",
                      paymentMethod === pm ? "bg-foreground text-background border-foreground" : "hover:bg-muted")}>
                    {pm}
                  </button>
                ))}
              </div>
            </div>

            {/* Loyalty */}
            {(customerPhone || matchedCustomer) && (
              <div className="flex items-center justify-between text-[12px] bg-amber-50 dark:bg-amber-950/20 rounded-lg px-2.5 py-1.5 text-amber-700 dark:text-amber-400">
                <div className="flex items-center gap-1"><Star className="size-2.5" /> Points to earn</div>
                <span className="font-bold">+{pointsToEarn} pts</span>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setPaymentDialog(false)} className="flex-1" disabled={submitting}>
              Cancel
            </Button>
            <Button onClick={hasDraft ? finaliseBill : handleImmediatePayment}
              className="flex-1 gap-2" disabled={submitting}>
              <Printer className="size-3.5" />
              {submitting ? "Processing…" : "Confirm & Print"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Review QR (opened from the "Get review" toast action after payment) */}
      {reviewQr.dialog}

      {/* Note for one cart line (kitchen request) */}
      {noteFor && (() => {
        const line = cart.find(c => c.id === noteFor);
        if (!line) return null;
        return (
          <NoteDialog itemName={line.name} quantity={line.quantity} initial={line.notes}
              kind={noteKindFor(categories.find(c => c.id === menuItems.find(m => m.id === line.menuItemId)?.categoryId)?.name)}
            onClose={() => setNoteFor(null)}
            onSave={(note, justOne) => { setCart(prev => setNote(prev, line.id, note, justOne)); setNoteFor(null); }} />
        );
      })()}

      {/* Void an item / cancel the tab */}
      {draftOrder && (
        <>
          <VoidItemDialog
            open={!!voidTarget}
            onOpenChange={(o) => { if (!o) setVoidTarget(null); }}
            orderId={draftOrder.id}
            item={voidTarget}
            role={role}
            onConfirm={handleVoid}
          />
          <CancelOrderDialog
            open={cancelOpen}
            onOpenChange={setCancelOpen}
            title={`Cancel Table ${draftOrder.table_number}'s order`}
            role={role}
            startedInKitchen={kitchen.preparing + kitchen.ready + kitchen.served > 0}
            total={draftOrder.total}
            onConfirm={handleCancelTab}
          />
        </>
      )}
    </div>
  );
}

// ── Internal alias so eslint doesn't complain ──
const ChefHat = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M6 13.87A4 4 0 0 1 7.41 6a5.11 5.11 0 0 1 1.05-1.54 5 5 0 0 1 7.08 0A5.11 5.11 0 0 1 16.59 6 4 4 0 0 1 18 13.87V21H6Z" />
    <line x1="6" y1="17" x2="18" y2="17" />
  </svg>
);
