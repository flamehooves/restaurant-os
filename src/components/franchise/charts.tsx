"use client";

import { useMemo } from "react";
import {
  ResponsiveContainer, AreaChart, Area, BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, Cell,
} from "recharts";
import { format, parseISO } from "date-fns";
import {
  inrCompact, invoiceOutstanding, latestAudit, monthLabel, type FranchiseData, type FranchiseLocation,
} from "@/lib/franchise";
import { AXIS, ChartTooltip, Legend, SERIES } from "./ui";
import { currentMonth, salesFor } from "./metrics";

const INIT = { width: 320, height: 180 };
const yMoney = (v: number) => inrCompact(v);
const mLabel = (m: string, today: string) => (m === currentMonth(today) ? `${monthLabel(m)} (MTD)` : monthLabel(m));

function NoData({ text }: { text: string }) {
  return <div className="h-[220px] flex items-center justify-center text-xs text-muted-foreground text-center px-6">{text}</div>;
}

/** Monthly gross sales — one series for the network, or one per location (with legend). */
export function SalesTrendChart({ data, months, today, locations }: {
  data: FranchiseData; months: string[]; today: string; locations?: FranchiseLocation[];
}) {
  const multi = !!locations && locations.length > 1;
  const rows = useMemo(() => months.map(m => {
    const row: Record<string, string | number> = { month: mLabel(m, today) };
    if (locations) for (const l of locations) row[l.name] = salesFor(data, l.id, m)?.gross_sales ?? 0;
    else row["Network sales"] = data.sales.filter(s => s.period_month === m).reduce((a, s) => a + s.gross_sales, 0);
    return row;
  }), [data, months, today, locations]);
  const keys = locations ? locations.map(l => l.name) : ["Network sales"];
  const hasData = rows.some(r => keys.some(k => Number(r[k]) > 0));
  if (!hasData) return <NoData text="No sales yet. Link a location to a Restos outlet or add monthly sales reports under Royalties." />;

  return (
    <div className="space-y-2">
      {multi && <Legend items={keys.map((k, i) => ({ label: k, color: SERIES[i % 4] }))} />}
      <div className="h-[220px]">
        <ResponsiveContainer width="100%" height="100%" initialDimension={INIT}>
          {multi ? (
            <LineChart data={rows} margin={{ left: 0, right: 8, top: 8 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis dataKey="month" tick={AXIS} tickLine={false} axisLine={false} />
              <YAxis tick={AXIS} tickLine={false} axisLine={false} tickFormatter={yMoney} width={64} />
              <Tooltip content={<ChartTooltip />} />
              {keys.map((k, i) => (
                <Line key={k} type="monotone" dataKey={k} stroke={SERIES[i % 4]} strokeWidth={2} dot={{ r: 3 }} isAnimationActive={false} />
              ))}
            </LineChart>
          ) : (
            <AreaChart data={rows} margin={{ left: 0, right: 8, top: 8 }}>
              <defs>
                <linearGradient id="fr-sales" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--series-1)" stopOpacity={0.25} />
                  <stop offset="100%" stopColor="var(--series-1)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis dataKey="month" tick={AXIS} tickLine={false} axisLine={false} />
              <YAxis tick={AXIS} tickLine={false} axisLine={false} tickFormatter={yMoney} width={64} />
              <Tooltip content={<ChartTooltip />} />
              <Area type="monotone" dataKey={keys[0]} stroke="var(--series-1)" strokeWidth={2} fill="url(#fr-sales)" isAnimationActive={false} />
            </AreaChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/** Horizontal bars — gross sales by location for one month. */
export function SalesByOutletChart({ data, month }: { data: FranchiseData; month: string }) {
  const rows = useMemo(() => data.locations
    .map(l => ({ name: l.name, value: salesFor(data, l.id, month)?.gross_sales ?? 0 }))
    .filter(r => r.value > 0).sort((a, b) => b.value - a.value), [data, month]);
  if (!rows.length) return <NoData text={`No location sales recorded for ${format(parseISO(month), "MMMM yyyy")}.`} />;
  const avg = rows.reduce((a, r) => a + r.value, 0) / rows.length;
  return (
    <div style={{ height: Math.max(180, rows.length * 38 + 20) }}>
      <ResponsiveContainer width="100%" height="100%" initialDimension={INIT}>
        <BarChart data={rows} layout="vertical" margin={{ left: 4, right: 16 }}>
          <CartesianGrid horizontal={false} stroke="var(--border)" />
          <XAxis type="number" tick={AXIS} tickLine={false} axisLine={false} tickFormatter={yMoney} />
          <YAxis type="category" dataKey="name" tick={AXIS} tickLine={false} axisLine={false} width={150}
            tickFormatter={(v: string) => (v.length > 22 ? `${v.slice(0, 21)}…` : v)} />
          <Tooltip content={<ChartTooltip />} cursor={{ fill: "var(--muted)", opacity: 0.4 }} />
          <Bar dataKey="value" name="Gross sales" radius={[0, 4, 4, 0]} isAnimationActive={false} barSize={18}>
            {rows.map(r => <Cell key={r.name} fill={r.value < avg * 0.6 ? "var(--series-2)" : "var(--series-1)"} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Stacked bars per billing month: collected vs outstanding. */
export function RoyaltyCollectionChart({ data, months }: { data: FranchiseData; months: string[] }) {
  const rows = useMemo(() => months.map(m => {
    const invs = data.invoices.filter(i => i.period_month === m && i.status !== "void" && i.status !== "draft");
    const collected = invs.reduce((a, i) => a + Math.min(i.paid_amount, i.total_amount), 0);
    const outstanding = invs.reduce((a, i) => a + invoiceOutstanding(i), 0);
    return { month: monthLabel(m), Collected: collected, Outstanding: outstanding };
  }), [data, months]);
  if (!rows.some(r => r.Collected + r.Outstanding > 0)) {
    return <NoData text="No royalty invoices issued yet. Generate monthly statements from the Royalties tab." />;
  }
  return (
    <div className="space-y-2">
      <Legend items={[{ label: "Collected", color: "var(--series-3)" }, { label: "Outstanding", color: "var(--series-2)" }]} />
      <div className="h-[220px]">
        <ResponsiveContainer width="100%" height="100%" initialDimension={INIT}>
          <BarChart data={rows} margin={{ left: 0, right: 8, top: 8 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="month" tick={AXIS} tickLine={false} axisLine={false} />
            <YAxis tick={AXIS} tickLine={false} axisLine={false} tickFormatter={yMoney} width={64} />
            <Tooltip content={<ChartTooltip />} cursor={{ fill: "var(--muted)", opacity: 0.4 }} />
            <Bar dataKey="Collected" stackId="r" fill="var(--series-3)" isAnimationActive={false} />
            <Bar dataKey="Outstanding" stackId="r" fill="var(--series-2)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

const BUCKETS = [
  { label: "<70 (fail)", min: 0, max: 70, color: "var(--series-2)" },
  { label: "70–79", min: 70, max: 80, color: "var(--series-4)" },
  { label: "80–84", min: 80, max: 85, color: "var(--series-4)" },
  { label: "85–89", min: 85, max: 90, color: "var(--series-1)" },
  { label: "90+", min: 90, max: 101, color: "var(--series-3)" },
];

/** Distribution of the latest audit score per location. */
export function AuditDistributionChart({ data }: { data: FranchiseData }) {
  const rows = useMemo(() => {
    const latest = data.locations.map(l => latestAudit(data.audits, l.id)).filter(Boolean).map(a => a!.overall_score);
    return BUCKETS.map(b => ({ bucket: b.label, Locations: latest.filter(s => s >= b.min && s < b.max).length, color: b.color }));
  }, [data]);
  if (!rows.some(r => r.Locations > 0)) return <NoData text="No audits recorded yet. Log an audit from the Audits tab." />;
  return (
    <div className="h-[220px]">
      <ResponsiveContainer width="100%" height="100%" initialDimension={INIT}>
        <BarChart data={rows} margin={{ left: 0, right: 8, top: 8 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="bucket" tick={AXIS} tickLine={false} axisLine={false} />
          <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} width={32} />
          <Tooltip content={<ChartTooltip money={false} />} cursor={{ fill: "var(--muted)", opacity: 0.4 }} />
          <Bar dataKey="Locations" radius={[4, 4, 0, 0]} isAnimationActive={false}>
            {rows.map(r => <Cell key={r.bucket} fill={r.color} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Daily POS sales for a linked outlet. */
export function DailySalesChart({ rows }: { rows: { day: string; sales: number }[] }) {
  if (!rows.some(r => r.sales > 0)) return <NoData text="No POS orders on the linked outlet in the last 30 days." />;
  const data = rows.map(r => ({ day: format(parseISO(r.day), "d MMM"), "Daily sales": r.sales }));
  return (
    <div className="h-[200px]">
      <ResponsiveContainer width="100%" height="100%" initialDimension={INIT}>
        <BarChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="day" tick={AXIS} tickLine={false} axisLine={false} interval={4} />
          <YAxis tick={AXIS} tickLine={false} axisLine={false} tickFormatter={yMoney} width={56} />
          <Tooltip content={<ChartTooltip />} cursor={{ fill: "var(--muted)", opacity: 0.4 }} />
          <Bar dataKey="Daily sales" fill="var(--series-1)" radius={[3, 3, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
