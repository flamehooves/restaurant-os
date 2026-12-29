"use client";

import { useState, useEffect, useCallback } from "react";
import { Topbar } from "@/components/layout/topbar";
import { useOrg } from "@/contexts/org-context";
import { createClient } from "@/lib/supabase/client";
import { getMenuItems } from "@/lib/crud";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { ExpiryWaste } from "@/components/waste/expiry-waste";

// ─── Types ────────────────────────────────────────────────────────────────────

interface WasteLog {
  id: string;
  outlet_id: string;
  staff_id: string;
  staff_name: string;
  item_name: string;
  menu_item_id: string | null;
  quantity: number;
  unit: string;
  reason: string;
  cost: number;
  notes: string | null;
  logged_at: string;
}

interface MenuItem {
  id: string;
  name: string;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const UNITS = ["kg", "g", "litres", "ml", "portions", "pieces"] as const;
type Unit = (typeof UNITS)[number];

const REASONS = [
  "Spoilage",
  "Over-cooking",
  "Dropped",
  "Expired",
  "Preparation waste",
  "Other",
] as const;
type Reason = (typeof REASONS)[number];

const REASON_BADGE: Record<Reason, string> = {
  "Spoilage":           "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  "Over-cooking":       "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  "Dropped":            "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400",
  "Expired":            "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  "Preparation waste":  "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  "Other":              "bg-muted text-muted-foreground",
};

function reasonBadgeClass(reason: string): string {
  return REASON_BADGE[reason as Reason] ?? "bg-muted text-muted-foreground";
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtCurrency(n: number) {
  return `₹${n.toFixed(2)}`;
}

function fmtDateTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function startOfDay(d: Date) {
  const c = new Date(d);
  c.setHours(0, 0, 0, 0);
  return c;
}

function startOfWeek(d: Date) {
  const c = new Date(d);
  const day = c.getDay();
  c.setDate(c.getDate() - day);
  c.setHours(0, 0, 0, 0);
  return c;
}

function startOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function WastePage() {
  const { outletId, staffId, staffName } = useOrg();
  const supabase = createClient();

  // Form state
  const [itemName, setItemName] = useState("");
  const [menuItemId, setMenuItemId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState<Unit>("portions");
  const [reason, setReason] = useState<Reason>("Spoilage");
  const [cost, setCost] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Menu item lookup
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [menuQuery, setMenuQuery] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);

  // Logs
  const [logs, setLogs] = useState<WasteLog[]>([]);
  const [logsLoading, setLogsLoading] = useState(true);

  // ── Load menu items for autocomplete ──────────────────────────────────────

  const { orgId } = useOrg();

  useEffect(() => {
    if (!orgId) return;
    getMenuItems(orgId).then(items => {
      setMenuItems(items.map(i => ({ id: i.id, name: (i as unknown as Record<string, unknown>).name as string })));
    });
  }, [orgId]);

  const filteredMenu = menuQuery.length >= 1
    ? menuItems.filter(m => m.name.toLowerCase().includes(menuQuery.toLowerCase())).slice(0, 8)
    : [];

  // ── Load waste logs ────────────────────────────────────────────────────────

  const loadLogs = useCallback(async () => {
    setLogsLoading(true);
    const { data } = await supabase
      .from("waste_logs")
      .select("*")
      .eq("outlet_id", outletId)
      .order("logged_at", { ascending: false })
      .limit(60);
    setLogs((data as WasteLog[]) ?? []);
    setLogsLoading(false);
  }, [outletId, supabase]);

  useEffect(() => {
    if (outletId) loadLogs();
  }, [outletId, loadLogs]);

  // ── Stats ──────────────────────────────────────────────────────────────────

  const now = new Date();
  const todayStart = startOfDay(now).toISOString();
  const weekStart  = startOfWeek(now).toISOString();
  const monthStart = startOfMonth(now).toISOString();

  const todayCost = logs
    .filter(l => l.logged_at >= todayStart)
    .reduce((s, l) => s + l.cost, 0);

  const weekCost = logs
    .filter(l => l.logged_at >= weekStart)
    .reduce((s, l) => s + l.cost, 0);

  const monthCost = logs
    .filter(l => l.logged_at >= monthStart)
    .reduce((s, l) => s + l.cost, 0);

  // Top wasted item (by frequency in current list)
  const itemFreq: Record<string, number> = {};
  for (const l of logs) itemFreq[l.item_name] = (itemFreq[l.item_name] ?? 0) + 1;
  const topItem = Object.entries(itemFreq).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "—";

  // ── Submit ─────────────────────────────────────────────────────────────────

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!itemName.trim()) { setFormError("Item name is required."); return; }
    const qty = parseFloat(quantity);
    if (isNaN(qty) || qty <= 0) { setFormError("Enter a valid quantity."); return; }
    const costVal = parseFloat(cost);
    if (isNaN(costVal) || costVal < 0) { setFormError("Enter a valid cost (≥ 0)."); return; }

    setSubmitting(true);

    const newLog: Omit<WasteLog, "id"> = {
      outlet_id:    outletId,
      staff_id:     staffId,
      staff_name:   staffName,
      item_name:    itemName.trim(),
      menu_item_id: menuItemId,
      quantity:     qty,
      unit,
      reason,
      cost:         costVal,
      notes:        notes.trim() || null,
      logged_at:    new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from("waste_logs")
      .insert(newLog)
      .select()
      .single();

    if (error) {
      setFormError(error.message);
      setSubmitting(false);
      return;
    }

    // Optimistic prepend
    setLogs(prev => [data as WasteLog, ...prev].slice(0, 60));

    // Reset form
    setItemName("");
    setMenuItemId(null);
    setMenuQuery("");
    setQuantity("");
    setUnit("portions");
    setReason("Spoilage");
    setCost("");
    setNotes("");
    setSubmitting(false);
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="flex flex-col h-full">
      <Topbar title="Waste Management" subtitle="Track and reduce kitchen waste" />

      <div className="flex-1 overflow-y-auto p-4 lg:p-6 space-y-6">

        {/* Stats bar */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: "Today's waste", value: fmtCurrency(todayCost) },
            { label: "This week",     value: fmtCurrency(weekCost)  },
            { label: "This month",    value: fmtCurrency(monthCost) },
            { label: "Top wasted",    value: topItem                },
          ].map(stat => (
            <div key={stat.label} className="rounded-lg border bg-card p-4">
              <p className="text-xs text-muted-foreground mb-1">{stat.label}</p>
              <p className="text-base font-semibold text-foreground truncate">{stat.value}</p>
            </div>
          ))}
        </div>

        {/* Expired stock (batches) and what expiry cost */}
        {outletId && (
          <ExpiryWaste outletId={outletId} staff={{ id: staffId ?? null, name: staffName ?? "" }} onWrittenOff={() => void loadLogs()} />
        )}

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">

          {/* ── Left: Log Waste form ──────────────────────────────────────── */}
          <div className="lg:col-span-2 rounded-xl border bg-card p-5 space-y-4">
            <h2 className="text-sm font-semibold">Log Waste</h2>

            <form onSubmit={handleSubmit} className="space-y-4">

              {/* Item name + menu lookup */}
              <div className="space-y-1.5 relative">
                <Label htmlFor="item-name">Item name</Label>
                <Input
                  id="item-name"
                  placeholder="e.g. Chicken breast"
                  value={itemName}
                  onChange={e => {
                    setItemName(e.target.value);
                    setMenuQuery(e.target.value);
                    setMenuItemId(null);
                    setShowSuggestions(true);
                  }}
                  onBlur={e => {
                    // Keep the list open when focus moves into it (keyboard users tab to the options)
                    if (e.relatedTarget instanceof Node && document.getElementById("waste-menu-suggestions")?.contains(e.relatedTarget)) return;
                    setTimeout(() => setShowSuggestions(false), 150);
                  }}
                  onKeyDown={e => { if (e.key === "Escape" && showSuggestions) { e.preventDefault(); setShowSuggestions(false); } }}
                  role="combobox"
                  aria-autocomplete="list"
                  aria-expanded={showSuggestions && filteredMenu.length > 0}
                  aria-controls="waste-menu-suggestions"
                  autoComplete="off"
                />
                {showSuggestions && filteredMenu.length > 0 && (
                  <div
                    id="waste-menu-suggestions"
                    className="absolute top-full left-0 right-0 z-20 bg-popover border rounded-md shadow-md max-h-48 overflow-y-auto"
                    onKeyDown={e => { if (e.key === "Escape") { e.preventDefault(); setShowSuggestions(false); document.getElementById("item-name")?.focus(); } }}
                    onBlur={e => { if (!(e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget)) && e.relatedTarget !== document.getElementById("item-name")) setShowSuggestions(false); }}
                  >
                    {filteredMenu.map(m => (
                      <button
                        key={m.id}
                        type="button"
                        className="w-full text-left px-3 py-2 text-sm hover:bg-accent focus-visible:bg-accent transition-colors"
                        onMouseDown={() => {
                          setItemName(m.name);
                          setMenuItemId(m.id);
                          setMenuQuery(m.name);
                          setShowSuggestions(false);
                        }}
                        onClick={() => {
                          setItemName(m.name);
                          setMenuItemId(m.id);
                          setMenuQuery(m.name);
                          setShowSuggestions(false);
                          document.getElementById("item-name")?.focus();
                        }}
                      >
                        {m.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Quantity + Unit */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="quantity">Quantity</Label>
                  <Input
                    id="quantity"
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="0"
                    value={quantity}
                    onChange={e => setQuantity(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="unit">Unit</Label>
                  <select
                    id="unit"
                    value={unit}
                    onChange={e => setUnit(e.target.value as Unit)}
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
                  >
                    {UNITS.map(u => <option key={u} value={u}>{u}</option>)}
                  </select>
                </div>
              </div>

              {/* Reason */}
              <div className="space-y-1.5">
                <Label htmlFor="reason">Reason</Label>
                <select
                  id="reason"
                  value={reason}
                  onChange={e => setReason(e.target.value as Reason)}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
                >
                  {REASONS.map(r => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>

              {/* Cost */}
              <div className="space-y-1.5">
                <Label htmlFor="cost">Estimated cost (₹)</Label>
                <Input
                  id="cost"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  value={cost}
                  onChange={e => setCost(e.target.value)}
                />
              </div>

              {/* Notes */}
              <div className="space-y-1.5">
                <Label htmlFor="notes">Notes <span className="text-muted-foreground">(optional)</span></Label>
                <textarea
                  id="notes"
                  rows={2}
                  placeholder="Any additional details…"
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring resize-none"
                />
              </div>

              {formError && (
                <p className="text-xs text-destructive">{formError}</p>
              )}

              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? "Logging…" : "Log Waste"}
              </Button>
            </form>
          </div>

          {/* ── Right: Waste log table ────────────────────────────────────── */}
          <div className="lg:col-span-3 rounded-xl border bg-card overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3 border-b">
              <h2 className="text-sm font-semibold">Recent waste logs</h2>
              <span className="text-xs text-muted-foreground">Last 60 entries</span>
            </div>

            {logsLoading ? (
              <div className="p-8 text-center text-sm text-muted-foreground">Loading…</div>
            ) : logs.length === 0 ? (
              <div className="p-8 text-center text-sm text-muted-foreground">
                No waste logged yet. Use the form to record waste.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-xs text-muted-foreground border-b">
                      <th className="px-4 py-2 text-left font-medium">Date / Time</th>
                      <th className="px-4 py-2 text-left font-medium">Item</th>
                      <th className="px-4 py-2 text-left font-medium">Qty</th>
                      <th className="px-4 py-2 text-left font-medium">Reason</th>
                      <th className="px-4 py-2 text-right font-medium">Cost</th>
                      <th className="px-4 py-2 text-left font-medium">Logged by</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.map((log, i) => (
                      <tr
                        key={log.id}
                        className={cn(
                          "border-b last:border-0 transition-colors hover:bg-muted/40",
                          i % 2 === 0 ? "" : "bg-muted/20"
                        )}
                      >
                        <td className="px-4 py-2.5 whitespace-nowrap text-xs text-muted-foreground">
                          {fmtDateTime(log.logged_at)}
                        </td>
                        <td className="px-4 py-2.5 font-medium max-w-[140px] truncate">
                          {log.item_name}
                        </td>
                        <td className="px-4 py-2.5 whitespace-nowrap text-xs">
                          {log.quantity} {log.unit}
                        </td>
                        <td className="px-4 py-2.5">
                          <span className={cn(
                            "inline-block text-xs font-medium px-2 py-0.5 rounded-full",
                            reasonBadgeClass(log.reason)
                          )}>
                            {log.reason}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right font-medium whitespace-nowrap">
                          {fmtCurrency(log.cost)}
                        </td>
                        <td className="px-4 py-2.5 text-xs text-muted-foreground truncate max-w-[100px]">
                          {log.staff_name}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  );
}
