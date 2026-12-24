"use client";

import { useOrg } from "@/contexts/org-context";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import {
  ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis,
  Tooltip, LineChart, Line, CartesianGrid,
} from "recharts";
import { Armchair, Globe, TrendingUp, TrendingDown, Clock, Utensils, Wallet } from "lucide-react";
import { format, subDays, startOfDay } from "date-fns";
import { TableGraphic } from "@/components/tables/table-graphic";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { VelocityBar } from "@/components/ui/velocity-bar";
import { SkeletonHandoff } from "@/components/ui/skeleton-handoff";
import { Skeleton } from "@/components/ui/skeleton";
import { TABLE_STATUS, TABLE_STATUS_ORDER, tableStatus } from "@/lib/table-status";

// ─── Types & helpers ──────────────────────────────────────────────────────────

interface OrderRow {
  total: number | null; type: string | null; source: string | null;
  payment_method: string | null; payment_status: string | null; created_at: string;
}
interface TableRow { id: string; number: string; status: string; capacity: number | null; occupied_since: string | null; }
interface ItemRow { name: string; quantity: number; }

type Channel = "dine_in" | "qr" | "takeaway" | "delivery";

// Fixed categorical order — colour follows the channel, never its rank
const CHANNELS: { key: Channel; label: string; color: string }[] = [
  { key: "dine_in",  label: "Dine-in (POS)", color: "var(--series-1)" },
  { key: "qr",       label: "QR / Online",   color: "var(--series-2)" },
  { key: "takeaway", label: "Takeaway",      color: "var(--series-3)" },
  { key: "delivery", label: "Delivery",      color: "var(--series-4)" },
];

// Status colours requested by the owner: occupied red, reserved blue, available yellow, inactive grey
const TABLE_STATES = TABLE_STATUS_ORDER.map(key => ({ key, ...TABLE_STATUS[key] }));

function channelOf(o: OrderRow): Channel {
  if (o.source === "qr") return "qr";
  if (o.type === "delivery") return "delivery";
  if (o.type === "takeaway") return "takeaway";
  return "dine_in";
}

const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const inrShort = (n: number) => n >= 100000 ? `₹${(n / 100000).toFixed(1)}L` : n >= 1000 ? `₹${(n / 1000).toFixed(1)}k` : `₹${Math.round(n)}`;

const AXIS = { fontSize: 12, fill: "var(--muted-foreground)" };

function ChartTooltip({ active, payload, label, money }: {
  active?: boolean; payload?: { name?: string; value?: number; color?: string; payload?: { fill?: string } }[];
  label?: string | number; money?: boolean;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
      {label !== undefined && <p className="font-medium mb-1">{label}</p>}
      {payload.map((p, i) => (
        <div key={i} className="flex items-center gap-2">
          <span className="size-2 rounded-full" style={{ background: p.color ?? p.payload?.fill }} />
          <span className="text-muted-foreground">{p.name}</span>
          <span className="ml-auto font-semibold tabular-nums">{money ? inr(Number(p.value ?? 0)) : p.value}</span>
        </div>
      ))}
    </div>
  );
}

function Panel({ title, icon: Icon, right, children, className }: {
  title: string; icon: React.ElementType; right?: React.ReactNode; children: React.ReactNode; className?: string;
}) {
  return (
    <div className={cn("border rounded-xl bg-card p-5 flex flex-col", className)}>
      <div className="flex items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <Icon className="size-4 text-muted-foreground" />
          <h3 className="text-sm font-semibold">{title}</h3>
        </div>
        {right}
      </div>
      {children}
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <div className="flex-1 flex items-center justify-center py-10 text-xs text-muted-foreground">{text}</div>;
}

// ─── Main component ───────────────────────────────────────────────────────────

export function OwnerInsights({ outletId }: { outletId: string | null }) {
  // Tea shops have no tables — skip the occupancy panel
  const { businessType } = useOrg();
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [tables, setTables] = useState<TableRow[]>([]);
  const [items, setItems] = useState<ItemRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [channelRange, setChannelRange] = useState<"today" | "7d">("today");
  // Clock for "occupied for N min" — ticks every minute
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!outletId) return;
    const sb = createClient();
    let cancelled = false;

    async function load() {
      const since14 = startOfDay(subDays(new Date(), 13)).toISOString();
      const since7 = startOfDay(subDays(new Date(), 6)).toISOString();
      const [o, t, it] = await Promise.all([
        sb.from("orders")
          .select("total, type, source, payment_method, payment_status, created_at")
          .eq("outlet_id", outletId)
          .not("status", "in", "(draft,cancelled)")
          .gte("created_at", since14),
        sb.from("restaurant_tables")
          .select("id, number, status, capacity, occupied_since")
          .eq("outlet_id", outletId),
        sb.from("order_items")
          .select("*, orders!inner(outlet_id, status, created_at)")
          .eq("orders.outlet_id", outletId)
          .not("orders.status", "in", "(draft,cancelled)")
          .gte("orders.created_at", since7),
      ]);
      if (cancelled) return;
      setOrders((o.data ?? []) as OrderRow[]);
      setTables(((t.data ?? []) as TableRow[]).sort((a, b) =>
        a.number.localeCompare(b.number, undefined, { numeric: true })));
      // Voided lines (migration 015) aren't sales
      setItems((it.data ?? []).filter(r => r.status !== "void").map(r => ({ name: r.name, quantity: Number(r.quantity ?? 0) })));
      setLoading(false);
    }

    load();
    const channel = sb.channel("dashboard-insights")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders", filter: `outlet_id=eq.${outletId}` }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "restaurant_tables", filter: `outlet_id=eq.${outletId}` }, load)
      .subscribe();
    return () => { cancelled = true; sb.removeChannel(channel); };
  }, [outletId]);

  // ── Derived data ────────────────────────────────────────────────────────────
  const todayStart = startOfDay(new Date()).getTime();
  const todayOrders = useMemo(() => orders.filter(o => new Date(o.created_at).getTime() >= todayStart), [orders, todayStart]);

  const tableCounts = useMemo(() => {
    const c: Record<string, number> = { occupied: 0, reserved: 0, cleaning: 0, available: 0 };
    for (const t of tables) c[tableStatus(t.status)]++;
    return c;
  }, [tables]);

  const channelData = useMemo(() => {
    const src = channelRange === "today" ? todayOrders : orders.filter(o => new Date(o.created_at).getTime() >= startOfDay(subDays(new Date(), 6)).getTime());
    const c: Record<Channel, number> = { dine_in: 0, qr: 0, takeaway: 0, delivery: 0 };
    for (const o of src) c[channelOf(o)]++;
    return CHANNELS.map(ch => ({ ...ch, value: c[ch.key] }));
  }, [orders, todayOrders, channelRange]);
  const channelTotal = channelData.reduce((s, d) => s + d.value, 0);
  const onlineCount = channelData.filter(d => d.key === "qr" || d.key === "delivery").reduce((s, d) => s + d.value, 0);

  const hourly = useMemo(() => {
    const byHour = new Map<number, number>();
    for (const o of todayOrders) {
      const h = new Date(o.created_at).getHours();
      byHour.set(h, (byHour.get(h) ?? 0) + 1);
    }
    const hours = [...byHour.keys()];
    const from = Math.min(9, ...hours), to = Math.max(23, ...hours);
    return Array.from({ length: to - from + 1 }, (_, i) => {
      const h = from + i;
      return { hour: format(new Date(2000, 0, 1, h), "ha").toLowerCase(), orders: byHour.get(h) ?? 0 };
    });
  }, [todayOrders]);
  const peak = hourly.reduce((m, h) => h.orders > m.orders ? h : m, { hour: "", orders: 0 });

  const weekly = useMemo(() => {
    const paid = orders.filter(o => o.payment_status === "paid");
    return Array.from({ length: 7 }, (_, i) => {
      const day = startOfDay(subDays(new Date(), 6 - i));
      const prev = startOfDay(subDays(day, 7));
      const sumFor = (d: Date) => {
        const start = d.getTime(), end = start + 86400000;
        return paid.filter(o => { const t = new Date(o.created_at).getTime(); return t >= start && t < end; })
          .reduce((s, o) => s + Number(o.total ?? 0), 0);
      };
      return { day: format(day, "EEE"), "This week": sumFor(day), "Last week": sumFor(prev) };
    });
  }, [orders]);
  const thisWeek = weekly.reduce((s, d) => s + d["This week"], 0);
  const lastWeek = weekly.reduce((s, d) => s + d["Last week"], 0);
  const weekDelta = lastWeek > 0 ? ((thisWeek - lastWeek) / lastWeek) * 100 : null;
  const paidThisWeek = orders.filter(o => o.payment_status === "paid" && new Date(o.created_at).getTime() >= startOfDay(subDays(new Date(), 6)).getTime());
  const avgOrder = paidThisWeek.length ? thisWeek / paidThisWeek.length : 0;

  const topItems = useMemo(() => {
    const m = new Map<string, number>();
    for (const it of items) m.set(it.name, (m.get(it.name) ?? 0) + it.quantity);
    return [...m.entries()].map(([name, qty]) => ({ name, qty })).sort((a, b) => b.qty - a.qty).slice(0, 6);
  }, [items]);

  const payments = useMemo(() => {
    const m = new Map<string, number>();
    for (const o of todayOrders.filter(o => o.payment_status === "paid")) {
      const k = (o.payment_method ?? "other").toUpperCase();
      m.set(k, (m.get(k) ?? 0) + Number(o.total ?? 0));
    }
    return [...m.entries()].map(([method, amount]) => ({ method, amount })).sort((a, b) => b.amount - a.amount);
  }, [todayOrders]);

  const occupied = tableCounts.occupied;

  return (
    <SkeletonHandoff loading={loading} skeleton={<InsightsSkeleton />}>
    <div className="space-y-6">
      {/* Row 1: tables + channels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {businessType !== "tea_shop" && (
        <Panel
          title="Table Occupancy"
          icon={Armchair}
          right={<Link href="/tables" className="text-xs text-muted-foreground hover:text-foreground">Floor view →</Link>}
        >
          {tables.length === 0 ? <Empty text="No tables set up yet." /> : (
            <>
              <div className="flex items-baseline gap-2 mb-3">
                <span className="text-3xl font-bold tabular-nums">{occupied}</span>
                <span className="text-sm text-muted-foreground">of {tables.length} tables occupied</span>
                <span className="ml-auto text-sm font-semibold tabular-nums">{Math.round((occupied / tables.length) * 100)}%</span>
              </div>
              {/* Segmented bar with 2px surface gaps */}
              <div className="flex h-3 w-full gap-0.5 rounded-full overflow-hidden">
                {TABLE_STATES.filter(s => tableCounts[s.key] > 0).map(s => (
                  <div
                    key={s.key}
                    title={`${s.label}: ${tableCounts[s.key]}`}
                    style={{ width: `${(tableCounts[s.key] / tables.length) * 100}%`, background: s.color }}
                  />
                ))}
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-xs">
                {TABLE_STATES.map(s => (
                  <span key={s.key} className="flex items-center gap-1.5">
                    <span className="size-2.5 rounded-sm" style={{ background: s.color }} />
                    <span className="text-muted-foreground">{s.label}</span>
                    <span className="font-semibold tabular-nums">{tableCounts[s.key]}</span>
                  </span>
                ))}
              </div>
              {/* Table map — one chair per seat */}
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-4">
                {tables.map(t => {
                  const st = TABLE_STATUS[tableStatus(t.status)];
                  const mins = t.occupied_since ? Math.floor((now - new Date(t.occupied_since).getTime()) / 60000) : null;
                  const seats = t.capacity ?? 4;
                  return (
                    <div
                      key={t.id}
                      title={`Table ${t.number} · ${seats} seats · ${st.label}${t.status === "occupied" && mins !== null ? ` · ${mins} min` : ""}`}
                    >
                      <TableGraphic number={t.number} capacity={seats} status={t.status} minutes={mins} scale={1.05} />
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </Panel>
        )}

        <Panel
          title="Orders by Channel"
          icon={Globe}
          right={
            <SegmentedControl
              size="xs"
              ariaLabel="Channel period"
              value={channelRange}
              onChange={setChannelRange}
              options={[{ value: "today", label: "Today" }, { value: "7d", label: "7 days" }]}
            />
          }
        >
          {channelTotal === 0 ? <Empty text="No orders in this period yet." /> : (
            <div className="flex items-center gap-6">
              <div className="relative size-44 shrink-0">
                <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 180 }}>
                  <PieChart>
                    <Pie
                      data={channelData.filter(d => d.value > 0)}
                      dataKey="value" nameKey="label"
                      innerRadius="62%" outerRadius="100%"
                      stroke="var(--card)" strokeWidth={2}
                      startAngle={90} endAngle={-270}
                      isAnimationActive={false}
                    >
                      {channelData.filter(d => d.value > 0).map(d => <Cell key={d.key} fill={d.color} />)}
                    </Pie>
                    <Tooltip content={<ChartTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-2xl font-bold tabular-nums">{channelTotal}</span>
                  <span className="text-xs text-muted-foreground">orders</span>
                </div>
              </div>
              <div className="flex-1 space-y-2.5 min-w-0">
                <div className="grid grid-cols-2 gap-2 mb-3">
                  <div className="rounded-lg bg-muted/50 px-3 py-2">
                    <p className="text-xs text-muted-foreground">Online</p>
                    <p className="text-lg font-bold tabular-nums">{onlineCount}</p>
                  </div>
                  <div className="rounded-lg bg-muted/50 px-3 py-2">
                    <p className="text-xs text-muted-foreground">At tables / counter</p>
                    <p className="text-lg font-bold tabular-nums">{channelTotal - onlineCount}</p>
                  </div>
                </div>
                {channelData.map(d => (
                  <div key={d.key} className="flex items-center gap-2 text-xs">
                    <span className="size-2.5 rounded-sm shrink-0" style={{ background: d.color }} />
                    <span className="text-muted-foreground truncate">{d.label}</span>
                    <span className="ml-auto font-semibold tabular-nums">{d.value}</span>
                    <span className="w-10 text-right text-muted-foreground tabular-nums">
                      {channelTotal ? Math.round((d.value / channelTotal) * 100) : 0}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Panel>
      </div>

      {/* Row 2: revenue trend + hourly */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Panel
          title="Revenue — This Week vs Last"
          icon={weekDelta !== null && weekDelta < 0 ? TrendingDown : TrendingUp}
        >
          <div className="flex items-end gap-6 mb-3">
            <div>
              <p className="text-2xl font-bold tabular-nums">{inr(thisWeek)}</p>
              <p className="text-xs text-muted-foreground">last 7 days (paid)</p>
            </div>
            {weekDelta !== null && (
              <span className={cn("text-sm font-semibold flex items-center gap-1 mb-1",
                weekDelta >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400")}>
                {weekDelta >= 0 ? <TrendingUp className="size-3.5" /> : <TrendingDown className="size-3.5" />}
                {weekDelta >= 0 ? "+" : ""}{weekDelta.toFixed(0)}% vs last week
              </span>
            )}
            <div className="ml-auto text-right">
              <p className="text-lg font-semibold tabular-nums">{inr(avgOrder)}</p>
              <p className="text-xs text-muted-foreground">avg order</p>
            </div>
          </div>
          <div className="flex gap-4 text-xs mb-2">
            <span className="flex items-center gap-1.5"><span className="w-4 h-0.5 rounded" style={{ background: "var(--series-1)" }} />This week</span>
            <span className="flex items-center gap-1.5"><span className="w-4 border-t-2 border-dashed" style={{ borderColor: "var(--series-muted)" }} />Last week</span>
          </div>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 180 }}>
              <LineChart data={weekly} margin={{ top: 5, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis dataKey="day" tick={AXIS} axisLine={false} tickLine={false} />
                <YAxis tick={AXIS} axisLine={false} tickLine={false} tickFormatter={inrShort} width={48} />
                <Tooltip content={<ChartTooltip money />} cursor={{ stroke: "var(--border)" }} />
                <Line type="monotone" dataKey="Last week" stroke="var(--series-muted)" strokeWidth={2} strokeDasharray="4 4" dot={false} isAnimationActive={false} />
                <Line type="monotone" dataKey="This week" stroke="var(--series-1)" strokeWidth={2} dot={{ r: 4, fill: "var(--series-1)", stroke: "var(--card)", strokeWidth: 2 }} activeDot={{ r: 5 }} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel
          title="Orders by Hour — Today"
          icon={Clock}
          right={peak.orders > 0 ? <span className="text-xs text-muted-foreground">Peak: <span className="font-semibold text-foreground">{peak.hour}</span> ({peak.orders})</span> : undefined}
        >
          {todayOrders.length === 0 ? <Empty text="No orders today yet." /> : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 180 }}>
                <BarChart data={hourly} margin={{ top: 5, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="hour" tick={AXIS} axisLine={false} tickLine={false} interval={1} />
                  <YAxis tick={AXIS} axisLine={false} tickLine={false} allowDecimals={false} width={28} />
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: "var(--muted)" }} />
                  <Bar dataKey="orders" name="Orders" fill="var(--series-1)" radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>
      </div>

      {/* Row 3: top items + payments */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Panel title="Top Selling Items — 7 Days" icon={Utensils}>
          {topItems.length === 0 ? <Empty text="No items sold in the last 7 days." /> : (
            <div style={{ height: topItems.length * 38 + 10 }}>
              <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 180 }}>
                <BarChart data={topItems} layout="vertical" margin={{ top: 0, right: 36, left: 0, bottom: 0 }}>
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="name" tick={{ ...AXIS, fill: "var(--foreground)" }} axisLine={false} tickLine={false} width={130} />
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: "var(--muted)" }} />
                  <Bar dataKey="qty" name="Sold" fill="var(--series-1)" radius={[0, 4, 4, 0]} barSize={18} isAnimationActive={false}
                    label={{ position: "right", fontSize: 12, fill: "var(--foreground)" }} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>

        <Panel title="Payments Collected — Today" icon={Wallet}>
          {payments.length === 0 ? <Empty text="No paid orders today yet." /> : (
            <div className="space-y-3">
              {payments.map(p => {
                const max = payments[0].amount || 1;
                const total = payments.reduce((s, x) => s + x.amount, 0);
                return (
                  <div key={p.method} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium">{p.method}</span>
                      <span className="tabular-nums">
                        <span className="font-semibold">{inr(p.amount)}</span>
                        <span className="text-muted-foreground ml-2">{Math.round((p.amount / total) * 100)}%</span>
                      </span>
                    </div>
                    <VelocityBar
                      value={p.amount} max={max} className="h-2"
                      fillStyle={{ background: "var(--series-1)" }}
                      ariaLabel={`${p.method} share`}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </Panel>
      </div>
    </div>
    </SkeletonHandoff>
  );
}

function InsightsSkeleton() {
  const card = (h: string) => (
    <div className="border rounded-xl bg-card p-5 space-y-4">
      <div className="flex items-center gap-2"><Skeleton className="size-4 rounded" /><Skeleton className="h-4 w-36" /></div>
      <Skeleton className={cn("w-full", h)} />
    </div>
  );
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">{card("h-48")}{card("h-48")}</div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">{card("h-56")}{card("h-56")}</div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">{card("h-40")}{card("h-40")}</div>
    </div>
  );
}
