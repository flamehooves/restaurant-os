"use client";

import { useEffect, useState, useCallback } from "react";
import { Topbar } from "@/components/layout/topbar";
import { useOrg } from "@/contexts/org-context";
import { createClient } from "@/lib/supabase/client";
import { getTableSessions, getWasteLogs, createWasteLog, deleteWasteLog, getMenuItems } from "@/lib/crud";
import { cn } from "@/lib/utils";
import {
  BarChart3, TrendingUp, Download, LayoutGrid, Clock,
  Trash2, Plus, X, Loader2, AlertTriangle, Flame,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { format, subDays, startOfDay, endOfDay } from "date-fns";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, BarChart, Bar } from "recharts";
import { toast } from "sonner";

interface DaySummary { day: string; revenue: number; orders: number; }

interface TableSession {
  id: string;
  table_number: string;
  occupied_at: string;
  first_served_at?: string | null;
  vacated_at?: string | null;
}

interface WasteLog {
  id: string;
  staff_name: string;
  item_name: string;
  quantity: number;
  unit: string;
  reason: string;
  cost: number;
  notes?: string | null;
  logged_at: string;
}

interface MenuItem { id: string; name: string; }

type Tab = "revenue" | "tables" | "wastage";

const WASTE_REASONS = [
  { value: "spoilage",     label: "Spoilage" },
  { value: "overcooking",  label: "Overcooked" },
  { value: "dropped",      label: "Dropped / Spilled" },
  { value: "expired",      label: "Expired" },
  { value: "preparation",  label: "Preparation trim" },
  { value: "returned",     label: "Returned by customer" },
  { value: "other",        label: "Other" },
];

const WASTE_UNITS = ["portions", "pieces", "kg", "g", "litres", "ml"];

const REASON_COLORS: Record<string, string> = {
  spoilage:    "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  overcooking: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400",
  dropped:     "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400",
  expired:     "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  preparation: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  returned:    "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400",
  other:       "bg-muted text-muted-foreground",
};

// ─── Revenue tab ──────────────────────────────────────────────────────────────

function RevenueTab({ outletId }: { outletId: string }) {
  const [data, setData]       = useState<DaySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [totals, setTotals]   = useState({ revenue: 0, orders: 0, avg: 0 });

  useEffect(() => {
    const sb = createClient();
    async function load() {
      const from = startOfDay(subDays(new Date(), 29)).toISOString();
      const { data: orders } = await sb
        .from("orders")
        .select("total, created_at, payment_status")
        .eq("outlet_id", outletId)
        .eq("payment_status", "paid")
        .gte("created_at", from)
        .order("created_at");

      if (!orders) { setLoading(false); return; }

      const byDay: Record<string, { revenue: number; orders: number }> = {};
      for (let i = 29; i >= 0; i--) {
        const d = format(subDays(new Date(), i), "MMM d");
        byDay[d] = { revenue: 0, orders: 0 };
      }
      orders.forEach(o => {
        const d = format(new Date(o.created_at), "MMM d");
        if (byDay[d]) {
          byDay[d].revenue += Number(o.total ?? 0);
          byDay[d].orders  += 1;
        }
      });

      const summaries = Object.entries(byDay).map(([day, v]) => ({ day, ...v }));
      setData(summaries);

      const totalRev  = orders.reduce((s, o) => s + Number(o.total ?? 0), 0);
      const totalOrds = orders.length;
      setTotals({ revenue: totalRev, orders: totalOrds, avg: totalOrds ? totalRev / totalOrds : 0 });
      setLoading(false);
    }
    load();
  }, [outletId]);

  const last7 = data.slice(-7);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: "Total Revenue (30d)", value: `₹${totals.revenue.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`, color: "text-emerald-600 dark:text-emerald-400" },
          { label: "Total Orders (30d)",  value: totals.orders.toString() },
          { label: "Avg Order Value",     value: `₹${totals.avg.toFixed(0)}` },
        ].map(s => (
          <div key={s.label} className="border rounded-xl p-5 bg-card">
            <div className="flex items-center gap-2 mb-2">
              <TrendingUp className="size-3.5 text-muted-foreground" />
              <span className="text-xs text-muted-foreground">{s.label}</span>
            </div>
            <div className={cn("text-2xl font-bold", s.color ?? "text-foreground")}>
              {loading ? "—" : s.value}
            </div>
          </div>
        ))}
      </div>

      <div className="border rounded-xl p-5 bg-card">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="text-sm font-semibold">Revenue — Last 30 days</h3>
            <p className="text-xs text-muted-foreground mt-0.5">Paid orders only</p>
          </div>
          <BarChart3 className="size-4 text-muted-foreground" />
        </div>
        {loading ? (
          <div className="h-40 flex items-center justify-center text-xs text-muted-foreground">Loading chart…</div>
        ) : data.every(d => d.revenue === 0) ? (
          <div className="h-40 flex items-center justify-center text-xs text-muted-foreground">No paid orders in the last 30 days yet.</div>
        ) : (
          <ResponsiveContainer width="100%" height={180}>
            <AreaChart data={data} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="currentColor" stopOpacity={0.15} />
                  <stop offset="95%" stopColor="currentColor" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="day" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} interval={4} />
              <YAxis tick={{ fontSize: 10 }} tickLine={false} axisLine={false} tickFormatter={v => `₹${(v/1000).toFixed(0)}k`} />
              <Tooltip
                contentStyle={{ fontSize: 12, border: "1px solid var(--border)", borderRadius: 8, boxShadow: "none" }}
                formatter={(v: unknown) => [`₹${(v as number).toLocaleString("en-IN")}`, "Revenue"]}
              />
              <Area type="monotone" dataKey="revenue" stroke="currentColor" strokeWidth={2} fill="url(#rev)" />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>

      {!loading && last7.some(d => d.orders > 0) && (
        <div className="border rounded-xl bg-card overflow-hidden">
          <div className="px-5 py-4 border-b">
            <h3 className="text-sm font-semibold">Last 7 Days</h3>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/30">
                <th className="text-left px-5 py-2.5 text-xs font-medium text-muted-foreground">Day</th>
                <th className="text-right px-5 py-2.5 text-xs font-medium text-muted-foreground">Orders</th>
                <th className="text-right px-5 py-2.5 text-xs font-medium text-muted-foreground">Revenue</th>
                <th className="text-right px-5 py-2.5 text-xs font-medium text-muted-foreground">Avg</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {last7.map(row => (
                <tr key={row.day} className="hover:bg-muted/20 transition-colors">
                  <td className="px-5 py-3 text-xs font-medium">{row.day}</td>
                  <td className="px-5 py-3 text-right text-xs tabular-nums">{row.orders}</td>
                  <td className="px-5 py-3 text-right text-xs font-semibold tabular-nums">
                    ₹{row.revenue.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                  </td>
                  <td className="px-5 py-3 text-right text-xs text-muted-foreground tabular-nums">
                    {row.orders > 0 ? `₹${(row.revenue / row.orders).toFixed(0)}` : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ─── Tables tab ───────────────────────────────────────────────────────────────

function fmtMins(mins: number) {
  if (mins < 60) return `${mins.toFixed(0)}m`;
  return `${Math.floor(mins / 60)}h ${(mins % 60).toFixed(0)}m`;
}

function TablesTab({ outletId }: { outletId: string }) {
  const [sessions, setSessions] = useState<TableSession[]>([]);
  const [loading, setLoading]   = useState(true);

  useEffect(() => {
    async function load() {
      const data = await getTableSessions(outletId, { days: 30 });
      setSessions(data as TableSession[]);
      setLoading(false);
    }
    load();
  }, [outletId]);

  if (loading) {
    return <div className="flex items-center justify-center py-20 text-xs text-muted-foreground">Loading analytics…</div>;
  }

  if (sessions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center border rounded-xl bg-card">
        <div className="size-14 rounded-2xl bg-muted flex items-center justify-center mb-4">
          <LayoutGrid className="size-6 text-muted-foreground" />
        </div>
        <p className="text-sm font-semibold mb-1">No table sessions yet</p>
        <p className="text-xs text-muted-foreground max-w-xs">
          Analytics appear after tables are occupied and freed. Place orders via POS or QR, then use the Floor Status tab to mark tables free.
        </p>
      </div>
    );
  }

  const servedSessions    = sessions.filter(s => s.first_served_at);
  const completedSessions = sessions.filter(s => s.vacated_at);

  const avgOrderToServe = servedSessions.length > 0
    ? servedSessions.reduce((sum, s) => {
        const diff = new Date(s.first_served_at!).getTime() - new Date(s.occupied_at).getTime();
        return sum + diff / 60000;
      }, 0) / servedSessions.length
    : null;

  const avgTableTurn = completedSessions.length > 0
    ? completedSessions.reduce((sum, s) => {
        const diff = new Date(s.vacated_at!).getTime() - new Date(s.occupied_at).getTime();
        return sum + diff / 60000;
      }, 0) / completedSessions.length
    : null;

  const byTable: Record<string, { sessions: number; avgTurn: number | null; avgServe: number | null }> = {};
  sessions.forEach(s => {
    if (!byTable[s.table_number]) byTable[s.table_number] = { sessions: 0, avgTurn: null, avgServe: null };
    byTable[s.table_number].sessions += 1;
  });
  completedSessions.forEach(s => {
    const diff = (new Date(s.vacated_at!).getTime() - new Date(s.occupied_at).getTime()) / 60000;
    const prev = byTable[s.table_number].avgTurn;
    byTable[s.table_number].avgTurn = prev === null ? diff : (prev + diff) / 2;
  });
  servedSessions.forEach(s => {
    const diff = (new Date(s.first_served_at!).getTime() - new Date(s.occupied_at).getTime()) / 60000;
    const prev = byTable[s.table_number].avgServe;
    byTable[s.table_number].avgServe = prev === null ? diff : (prev + diff) / 2;
  });

  const dayMap: Record<string, number> = {};
  for (let i = 13; i >= 0; i--) {
    dayMap[format(subDays(new Date(), i), "MMM d")] = 0;
  }
  sessions.forEach(s => {
    const d = format(new Date(s.occupied_at), "MMM d");
    if (dayMap[d] !== undefined) dayMap[d] += 1;
  });
  const chartData = Object.entries(dayMap).map(([day, count]) => ({ day, count }));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: "Table Sessions (30d)", value: sessions.length.toString(), icon: LayoutGrid },
          {
            label: "Avg Order → Served",
            value: avgOrderToServe !== null ? fmtMins(avgOrderToServe) : "—",
            sub: `${servedSessions.length} sessions with data`,
            color: "text-blue-600 dark:text-blue-400",
            icon: Clock,
          },
          {
            label: "Avg Table Turn Time",
            value: avgTableTurn !== null ? fmtMins(avgTableTurn) : "—",
            sub: `${completedSessions.length} completed sessions`,
            color: "text-emerald-600 dark:text-emerald-400",
            icon: TrendingUp,
          },
        ].map(s => (
          <div key={s.label} className="border rounded-xl p-5 bg-card">
            <div className="flex items-center gap-2 mb-2">
              <s.icon className="size-3.5 text-muted-foreground" />
              <span className="text-xs text-muted-foreground">{s.label}</span>
            </div>
            <div className={cn("text-2xl font-bold", s.color ?? "text-foreground")}>{s.value}</div>
            {s.sub && <p className="text-[12px] text-muted-foreground mt-1">{s.sub}</p>}
          </div>
        ))}
      </div>

      <div className="border rounded-xl p-5 bg-card">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="text-sm font-semibold">Table Sessions — Last 14 days</h3>
            <p className="text-xs text-muted-foreground mt-0.5">Number of occupied sessions per day</p>
          </div>
          <LayoutGrid className="size-4 text-muted-foreground" />
        </div>
        <ResponsiveContainer width="100%" height={160}>
          <BarChart data={chartData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
            <XAxis dataKey="day" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} interval={1} />
            <YAxis tick={{ fontSize: 10 }} tickLine={false} axisLine={false} allowDecimals={false} />
            <Tooltip
              contentStyle={{ fontSize: 12, border: "1px solid var(--border)", borderRadius: 8, boxShadow: "none" }}
              formatter={(v: unknown) => [v as number, "Sessions"]}
            />
            <Bar dataKey="count" fill="currentColor" radius={[3, 3, 0, 0]} className="fill-foreground/70" />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="border rounded-xl bg-card overflow-hidden">
        <div className="px-5 py-4 border-b">
          <h3 className="text-sm font-semibold">Per-table breakdown (30d)</h3>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/30">
              <th className="text-left px-5 py-2.5 text-xs font-medium text-muted-foreground">Table</th>
              <th className="text-right px-5 py-2.5 text-xs font-medium text-muted-foreground">Sessions</th>
              <th className="text-right px-5 py-2.5 text-xs font-medium text-muted-foreground">Avg Serve Time</th>
              <th className="text-right px-5 py-2.5 text-xs font-medium text-muted-foreground">Avg Turn Time</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {Object.entries(byTable)
              .sort((a, b) => b[1].sessions - a[1].sessions)
              .map(([tableNum, stats]) => (
                <tr key={tableNum} className="hover:bg-muted/20 transition-colors">
                  <td className="px-5 py-3 text-xs font-medium">Table {tableNum}</td>
                  <td className="px-5 py-3 text-right text-xs tabular-nums">{stats.sessions}</td>
                  <td className="px-5 py-3 text-right text-xs tabular-nums text-blue-600 dark:text-blue-400">
                    {stats.avgServe !== null ? fmtMins(stats.avgServe) : "—"}
                  </td>
                  <td className="px-5 py-3 text-right text-xs tabular-nums text-emerald-600 dark:text-emerald-400">
                    {stats.avgTurn !== null ? fmtMins(stats.avgTurn) : "—"}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Log Waste Dialog ─────────────────────────────────────────────────────────

interface LogWasteDialogProps {
  outletId: string;
  staffName: string;
  staffId: string;
  orgId: string;
  onClose: () => void;
  onSaved: (log: WasteLog) => void;
}

function LogWasteDialog({ outletId, staffName, staffId, orgId, onClose, onSaved }: LogWasteDialogProps) {
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [saving, setSaving]       = useState(false);

  const [form, setForm] = useState({
    item_name:    "",
    menu_item_id: "",
    quantity:     "",
    unit:         "portions",
    reason:       "spoilage",
    cost:         "",
    notes:        "",
  });

  useEffect(() => {
    getMenuItems(orgId).then(items => setMenuItems(items as MenuItem[]));
  }, [orgId]);

  function set(k: string, v: string) {
    setForm(prev => ({ ...prev, [k]: v }));
    // Auto-fill item_name from menu item selection
    if (k === "menu_item_id" && v) {
      const item = menuItems.find(m => m.id === v);
      if (item) setForm(prev => ({ ...prev, menu_item_id: v, item_name: item.name }));
    }
  }

  async function handleSave() {
    if (!form.item_name.trim()) { toast.error("Item name is required"); return; }
    if (!form.quantity || isNaN(Number(form.quantity)) || Number(form.quantity) <= 0) {
      toast.error("Enter a valid quantity"); return;
    }
    setSaving(true);
    const { data, error } = await createWasteLog({
      outlet_id:    outletId,
      staff_id:     staffId || undefined,
      staff_name:   staffName,
      item_name:    form.item_name.trim(),
      menu_item_id: form.menu_item_id || undefined,
      quantity:     Number(form.quantity),
      unit:         form.unit,
      reason:       form.reason,
      cost:         Number(form.cost) || 0,
      notes:        form.notes.trim() || undefined,
    });
    setSaving(false);
    if (error) { toast.error("Failed to log waste"); return; }
    toast.success("Waste logged");
    onSaved(data as WasteLog);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-card border rounded-2xl shadow-xl w-full max-w-md">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b">
          <h2 className="text-sm font-semibold">Log Waste</h2>
          <button onClick={onClose} aria-label="Close" className="text-muted-foreground hover:text-foreground transition-colors">
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* Item — pick from menu or type custom */}
          <div>
            <label className="text-xs font-medium text-muted-foreground block mb-1.5">Item</label>
            <select
              value={form.menu_item_id}
              onChange={e => set("menu_item_id", e.target.value)}
              className="w-full border rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring mb-2"
            >
              <option value="">— Pick from menu (optional) —</option>
              {menuItems.map(m => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Or type item name…"
              value={form.item_name}
              onChange={e => set("item_name", e.target.value)}
              className="w-full border rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

          {/* Quantity + Unit */}
          <div className="flex gap-3">
            <div className="flex-1">
              <label className="text-xs font-medium text-muted-foreground block mb-1.5">Quantity</label>
              <input
                type="number"
                min="0"
                step="0.1"
                placeholder="0"
                value={form.quantity}
                onChange={e => set("quantity", e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div className="w-32">
              <label className="text-xs font-medium text-muted-foreground block mb-1.5">Unit</label>
              <select
                value={form.unit}
                onChange={e => set("unit", e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {WASTE_UNITS.map(u => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
          </div>

          {/* Reason */}
          <div>
            <label className="text-xs font-medium text-muted-foreground block mb-1.5">Reason</label>
            <div className="flex flex-wrap gap-2">
              {WASTE_REASONS.map(r => (
                <button
                  key={r.value}
                  onClick={() => set("reason", r.value)}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors",
                    form.reason === r.value
                      ? "bg-foreground text-background border-foreground"
                      : "bg-background border-border text-muted-foreground hover:text-foreground"
                  )}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          {/* Estimated cost */}
          <div>
            <label className="text-xs font-medium text-muted-foreground block mb-1.5">Estimated Cost (₹)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              placeholder="0.00"
              value={form.cost}
              onChange={e => set("cost", e.target.value)}
              className="w-full border rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

          {/* Notes */}
          <div>
            <label className="text-xs font-medium text-muted-foreground block mb-1.5">Notes (optional)</label>
            <textarea
              rows={2}
              placeholder="Any additional details…"
              value={form.notes}
              onChange={e => set("notes", e.target.value)}
              className="w-full border rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring resize-none"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex gap-2 px-5 pb-5">
          <Button variant="outline" className="flex-1 h-9 text-xs" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button className="flex-1 h-9 text-xs gap-1.5" onClick={handleSave} disabled={saving}>
            {saving ? <Loader2 className="size-3 animate-spin" /> : <Plus className="size-3" />}
            Log Waste
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─── Wastage tab ──────────────────────────────────────────────────────────────

function WastageTab({ outletId, orgId, staffId, staffName }: {
  outletId: string; orgId: string; staffId: string; staffName: string;
}) {
  const [logs, setLogs]         = useState<WasteLog[]>([]);
  const [loading, setLoading]   = useState(true);
  const [logOpen, setLogOpen]   = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [range, setRange]       = useState<"7" | "30" | "90">("30");

  const load = useCallback(async () => {
    setLoading(true);
    const from = startOfDay(subDays(new Date(), Number(range))).toISOString();
    const to   = endOfDay(new Date()).toISOString();
    const data = await getWasteLogs(outletId, { fromDate: from, toDate: to });
    setLogs(data as WasteLog[]);
    setLoading(false);
  }, [outletId, range]);

  useEffect(() => { load(); }, [load]);

  async function handleDelete(id: string) {
    setDeleting(id);
    const error = await deleteWasteLog(id);
    setDeleting(null);
    if (error) { toast.error("Failed to delete"); return; }
    setLogs(prev => prev.filter(l => l.id !== id));
    toast.success("Entry deleted");
  }

  // ── Derived stats ──
  const totalCost = logs.reduce((s, l) => s + Number(l.cost ?? 0), 0);
  const totalEntries = logs.length;

  // Top wasted items
  const byItem: Record<string, { count: number; cost: number }> = {};
  logs.forEach(l => {
    if (!byItem[l.item_name]) byItem[l.item_name] = { count: 0, cost: 0 };
    byItem[l.item_name].count += 1;
    byItem[l.item_name].cost  += Number(l.cost ?? 0);
  });
  const topItems = Object.entries(byItem)
    .sort((a, b) => b[1].cost - a[1].cost)
    .slice(0, 5);

  // By reason
  const byReason: Record<string, number> = {};
  logs.forEach(l => {
    byReason[l.reason] = (byReason[l.reason] ?? 0) + Number(l.cost ?? 0);
  });
  const reasonChart = Object.entries(byReason)
    .map(([reason, cost]) => ({
      reason: WASTE_REASONS.find(r => r.value === reason)?.label ?? reason,
      cost,
    }))
    .sort((a, b) => b.cost - a.cost);

  // Daily chart
  const dayWaste: Record<string, number> = {};
  for (let i = Number(range) - 1; i >= 0; i--) {
    dayWaste[format(subDays(new Date(), i), "MMM d")] = 0;
  }
  logs.forEach(l => {
    const d = format(new Date(l.logged_at), "MMM d");
    if (dayWaste[d] !== undefined) dayWaste[d] += Number(l.cost ?? 0);
  });
  const dailyChart = Object.entries(dayWaste).map(([day, cost]) => ({ day, cost }));

  return (
    <>
      {logOpen && (
        <LogWasteDialog
          outletId={outletId}
          orgId={orgId}
          staffId={staffId}
          staffName={staffName}
          onClose={() => setLogOpen(false)}
          onSaved={newLog => setLogs(prev => [newLog, ...prev])}
        />
      )}

      <div className="space-y-6">
        {/* Action bar */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          {/* Range selector */}
          <div className="flex gap-1 border rounded-lg p-0.5 w-fit">
            {(["7", "30", "90"] as const).map(r => (
              <button
                key={r}
                onClick={() => setRange(r)}
                className={cn(
                  "px-3 py-1.5 rounded-md text-xs font-medium transition-colors",
                  range === r ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {r}d
              </button>
            ))}
          </div>
          <Button size="sm" className="h-8 gap-1.5 text-xs" onClick={() => setLogOpen(true)}>
            <Plus className="size-3" /> Log Waste
          </Button>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="border rounded-xl p-5 bg-card">
            <div className="flex items-center gap-2 mb-2">
              <AlertTriangle className="size-3.5 text-red-500" />
              <span className="text-xs text-muted-foreground">Total Waste Cost ({range}d)</span>
            </div>
            <div className="text-2xl font-bold text-red-600 dark:text-red-400">
              {loading ? "—" : `₹${totalCost.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`}
            </div>
          </div>
          <div className="border rounded-xl p-5 bg-card">
            <div className="flex items-center gap-2 mb-2">
              <Trash2 className="size-3.5 text-muted-foreground" />
              <span className="text-xs text-muted-foreground">Waste Events ({range}d)</span>
            </div>
            <div className="text-2xl font-bold">{loading ? "—" : totalEntries}</div>
          </div>
          <div className="border rounded-xl p-5 bg-card">
            <div className="flex items-center gap-2 mb-2">
              <Flame className="size-3.5 text-orange-500" />
              <span className="text-xs text-muted-foreground">Avg Cost / Event</span>
            </div>
            <div className="text-2xl font-bold">
              {loading ? "—" : totalEntries > 0 ? `₹${(totalCost / totalEntries).toFixed(0)}` : "—"}
            </div>
          </div>
        </div>

        {/* Daily waste cost chart */}
        {!loading && logs.length > 0 && (
          <div className="border rounded-xl p-5 bg-card">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="text-sm font-semibold">Daily Waste Cost</h3>
                <p className="text-xs text-muted-foreground mt-0.5">Estimated cost of wasted items per day</p>
              </div>
              <AlertTriangle className="size-4 text-red-400" />
            </div>
            <ResponsiveContainer width="100%" height={160}>
              <BarChart data={dailyChart} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                <XAxis
                  dataKey="day"
                  tick={{ fontSize: 10 }}
                  tickLine={false}
                  axisLine={false}
                  interval={Number(range) <= 7 ? 0 : Number(range) <= 30 ? 4 : 9}
                />
                <YAxis tick={{ fontSize: 10 }} tickLine={false} axisLine={false} tickFormatter={v => `₹${v}`} />
                <Tooltip
                  contentStyle={{ fontSize: 12, border: "1px solid var(--border)", borderRadius: 8, boxShadow: "none" }}
                  formatter={(v: unknown) => [`₹${(v as number).toLocaleString("en-IN")}`, "Waste Cost"]}
                />
                <Bar dataKey="cost" fill="currentColor" radius={[3, 3, 0, 0]} className="fill-red-500/70" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Two-col: top items + by reason */}
        {!loading && logs.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Top wasted items */}
            <div className="border rounded-xl bg-card overflow-hidden">
              <div className="px-5 py-4 border-b">
                <h3 className="text-sm font-semibold">Top Wasted Items</h3>
                <p className="text-xs text-muted-foreground mt-0.5">By estimated cost</p>
              </div>
              <div className="divide-y">
                {topItems.length === 0 ? (
                  <p className="text-xs text-muted-foreground px-5 py-4">No data</p>
                ) : topItems.map(([name, stats]) => (
                  <div key={name} className="flex items-center justify-between px-5 py-3">
                    <div>
                      <p className="text-xs font-medium">{name}</p>
                      <p className="text-[12px] text-muted-foreground">{stats.count} event{stats.count !== 1 ? "s" : ""}</p>
                    </div>
                    <span className="text-xs font-semibold text-red-600 dark:text-red-400 tabular-nums">
                      ₹{stats.cost.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* By reason */}
            <div className="border rounded-xl bg-card overflow-hidden">
              <div className="px-5 py-4 border-b">
                <h3 className="text-sm font-semibold">By Reason</h3>
                <p className="text-xs text-muted-foreground mt-0.5">Waste cost breakdown</p>
              </div>
              <div className="divide-y">
                {reasonChart.length === 0 ? (
                  <p className="text-xs text-muted-foreground px-5 py-4">No data</p>
                ) : reasonChart.map(r => (
                  <div key={r.reason} className="flex items-center justify-between px-5 py-3">
                    <span className={cn("text-[12px] font-medium px-2 py-0.5 rounded-full whitespace-nowrap", REASON_COLORS[
                      WASTE_REASONS.find(x => x.label === r.reason)?.value ?? "other"
                    ])}>
                      {r.reason}
                    </span>
                    <span className="text-xs font-semibold tabular-nums">
                      ₹{r.cost.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Waste log table */}
        <div className="border rounded-xl bg-card overflow-hidden">
          <div className="px-5 py-4 border-b flex items-center justify-between">
            <h3 className="text-sm font-semibold">Waste Log</h3>
            <span className="text-xs text-muted-foreground">{totalEntries} entries</span>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-16 gap-2 text-xs text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin" /> Loading…
            </div>
          ) : logs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="size-12 rounded-2xl bg-muted flex items-center justify-center mb-3">
                <Trash2 className="size-5 text-muted-foreground" />
              </div>
              <p className="text-sm font-semibold mb-1">No waste logged yet</p>
              <p className="text-xs text-muted-foreground mb-4 max-w-xs">
                Start recording waste events to track costs and identify areas for improvement.
              </p>
              <Button size="sm" className="h-8 gap-1.5 text-xs" onClick={() => setLogOpen(true)}>
                <Plus className="size-3" /> Log First Entry
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[600px]">
                <thead>
                  <tr className="border-b bg-muted/30">
                    <th className="text-left px-5 py-2.5 text-xs font-medium text-muted-foreground">Date & Time</th>
                    <th className="text-left px-5 py-2.5 text-xs font-medium text-muted-foreground">Item</th>
                    <th className="text-left px-5 py-2.5 text-xs font-medium text-muted-foreground">Qty</th>
                    <th className="text-left px-5 py-2.5 text-xs font-medium text-muted-foreground">Reason</th>
                    <th className="text-left px-5 py-2.5 text-xs font-medium text-muted-foreground">Logged by</th>
                    <th className="text-right px-5 py-2.5 text-xs font-medium text-muted-foreground">Cost</th>
                    <th className="px-5 py-2.5" />
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {logs.map(log => (
                    <tr key={log.id} className="hover:bg-muted/20 transition-colors">
                      <td className="px-5 py-3 text-xs text-muted-foreground whitespace-nowrap">
                        {format(new Date(log.logged_at), "dd MMM, h:mm a")}
                      </td>
                      <td className="px-5 py-3">
                        <p className="text-xs font-medium">{log.item_name}</p>
                        {log.notes && <p className="text-[12px] text-muted-foreground mt-0.5 max-w-[160px] truncate">{log.notes}</p>}
                      </td>
                      <td className="px-5 py-3 text-xs tabular-nums whitespace-nowrap">
                        {log.quantity} {log.unit}
                      </td>
                      <td className="px-5 py-3">
                        <span className={cn("text-[12px] font-medium px-2 py-0.5 rounded-full whitespace-nowrap", REASON_COLORS[log.reason])}>
                          {WASTE_REASONS.find(r => r.value === log.reason)?.label ?? log.reason}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-xs text-muted-foreground">{log.staff_name}</td>
                      <td className="px-5 py-3 text-right text-xs font-semibold tabular-nums text-red-600 dark:text-red-400">
                        {Number(log.cost) > 0 ? `₹${Number(log.cost).toLocaleString("en-IN", { maximumFractionDigits: 0 })}` : "—"}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          onClick={() => handleDelete(log.id)}
                          disabled={deleting === log.id}
                          aria-label={`Delete waste entry for ${log.item_name}`}
                          className="text-muted-foreground hover:text-red-500 transition-colors disabled:opacity-40"
                        >
                          {deleting === log.id
                            ? <Loader2 className="size-3.5 animate-spin" />
                            : <X className="size-3.5" />
                          }
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                {/* Totals footer */}
                <tfoot>
                  <tr className="border-t bg-muted/20">
                    <td colSpan={5} className="px-5 py-3 text-xs font-semibold">Total</td>
                    <td className="px-5 py-3 text-right text-xs font-bold text-red-600 dark:text-red-400 tabular-nums">
                      ₹{totalCost.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                    </td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function ReportsPage() {
  const { outletId, orgId, staffId, staffName } = useOrg();
  const [tab, setTab] = useState<Tab>("revenue");

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <Topbar title="Reports" subtitle="Analytics & insights">
        <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs" onClick={() => {}}>
          <Download className="size-3" /> Export
        </Button>
      </Topbar>

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {/* Tab switcher */}
        <div className="flex gap-1 border rounded-lg p-0.5 w-fit">
          {([
            { key: "revenue", label: "Revenue",  icon: BarChart3 },
            { key: "tables",  label: "Tables",   icon: LayoutGrid },
            { key: "wastage", label: "Wastage",  icon: Trash2 },
          ] as const).map(t => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={cn(
                "flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors",
                tab === t.key ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"
              )}
            >
              <t.icon className="size-3" /> {t.label}
            </button>
          ))}
        </div>

        {tab === "revenue" && <RevenueTab outletId={outletId} />}
        {tab === "tables"  && <TablesTab  outletId={outletId} />}
        {tab === "wastage" && (
          <WastageTab
            outletId={outletId}
            orgId={orgId}
            staffId={staffId}
            staffName={staffName}
          />
        )}
      </div>
    </div>
  );
}
