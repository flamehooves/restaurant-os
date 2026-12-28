"use client";

// Waste page, expiry part (migration 018):
//  - Expired stock: open batches past their expiry, and those expiring within 5 days,
//    each with Write off (logs it as waste with the cost and days on the shelf).
//  - Two charts from what was written off as Expired in the last 90 days: value thrown
//    away per item, and how many days it sat on the shelf first (one measure per chart).

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlertTriangle, Loader2, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { EXPIRY_TONE } from "@/components/inventory/batches";
import { NEAR_EXPIRY_DAYS, addDays, expiryLabel, expiryState, fmtDate, isoDate, writeOffBatch } from "@/lib/batches";

interface ExpiringBatch {
  id: string;
  lot_number: string;
  quantity_left: number;
  cost_per_unit: number;
  received_on: string;
  expires_on: string;
  ingredients: { name: string; unit: string; cost_per_unit: number } | null;
}

interface ExpiredLog { item_name: string; cost: number; days_on_shelf: number | null; quantity: number; unit: string }

const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
const fmtQty = (n: number) => Number(n.toFixed(3)).toString();
const AXIS = { fontSize: 12, fill: "var(--foreground)" };

function ChartTooltip({ active, payload, label, suffix, money }: {
  active?: boolean; payload?: { value?: number; payload?: { items?: number } }[]; label?: string; suffix?: string; money?: boolean;
}) {
  if (!active || !payload?.length) return null;
  const v = Number(payload[0].value ?? 0);
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
      <p className="font-medium mb-0.5">{label}</p>
      <p className="tabular-nums">{money ? inr(v) : `${v}${suffix ?? ""}`}</p>
      {payload[0].payload?.items !== undefined && (
        <p className="text-muted-foreground">{payload[0].payload.items} write-off{payload[0].payload.items === 1 ? "" : "s"}</p>
      )}
    </div>
  );
}

/** One measure, one hue, items sorted, value labelled at the bar end */
function HBar({ data, dataKey, money, suffix }: { data: { name: string; items: number; [k: string]: string | number }[]; dataKey: string; money?: boolean; suffix?: string }) {
  return (
    <div style={{ height: data.length * 34 + 8 }}>
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 160 }}>
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 48, left: 0, bottom: 0 }}>
          <XAxis type="number" hide />
          <YAxis type="category" dataKey="name" tick={AXIS} axisLine={false} tickLine={false} width={120} />
          <Tooltip content={<ChartTooltip money={money} suffix={suffix} />} cursor={{ fill: "var(--muted)" }} />
          <Bar dataKey={dataKey} fill="var(--series-2)" radius={[0, 4, 4, 0]} barSize={16} isAnimationActive={false}
            label={{ position: "right", fontSize: 12, fill: "var(--foreground)", formatter: (v: unknown) => (money ? inr(Number(v)) : `${v}${suffix ?? ""}`) }} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ExpiryWaste({ outletId, staff, onWrittenOff }: {
  outletId: string; staff: { id: string | null; name: string }; onWrittenOff: () => void;
}) {
  const [batches, setBatches] = useState<ExpiringBatch[] | null>(null);
  const [logs, setLogs] = useState<ExpiredLog[]>([]);
  const [missing, setMissing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const sb = createClient();
    const since = new Date(Date.now() - 90 * 86_400_000).toISOString();
    const [b, l] = await Promise.all([
      sb.from("ingredient_batches")
        .select("id, lot_number, quantity_left, cost_per_unit, received_on, expires_on, ingredients(name, unit, cost_per_unit)")
        .eq("outlet_id", outletId).eq("status", "open").gt("quantity_left", 0)
        .not("expires_on", "is", null).lte("expires_on", addDays(isoDate(), NEAR_EXPIRY_DAYS))
        .order("expires_on"),
      sb.from("waste_logs").select("item_name, cost, days_on_shelf, quantity, unit")
        .eq("outlet_id", outletId).eq("reason", "Expired").gte("logged_at", since),
    ]);
    if (b.error) { setMissing(true); setBatches([]); return; }
    setBatches(((b.data ?? []) as unknown as ExpiringBatch[]).map(x => ({ ...x, quantity_left: Number(x.quantity_left), cost_per_unit: Number(x.cost_per_unit) })));
    setLogs(((l.data ?? []) as ExpiredLog[]).map(x => ({ ...x, cost: Number(x.cost) })));
  }, [outletId]);

  useEffect(() => {
    if (!outletId) return;
    let live = true;
    void (async () => { if (live) await load(); })();
    return () => { live = false; };
  }, [outletId, load]);

  const byItem = useMemo(() => {
    const m = new Map<string, { cost: number; days: number[]; items: number }>();
    for (const l of logs) {
      const e = m.get(l.item_name) ?? { cost: 0, days: [], items: 0 };
      e.cost += l.cost; e.items += 1;
      if (l.days_on_shelf != null) e.days.push(l.days_on_shelf);
      m.set(l.item_name, e);
    }
    const rows = [...m.entries()].map(([name, e]) => ({
      name, items: e.items, cost: Math.round(e.cost),
      days: e.days.length ? Math.round((e.days.reduce((s, d) => s + d, 0) / e.days.length) * 10) / 10 : null,
    }));
    return {
      cost: rows.slice().sort((a, b) => b.cost - a.cost).slice(0, 8).map(r => ({ name: r.name, items: r.items, cost: r.cost })),
      days: rows.filter(r => r.days !== null).map(r => ({ name: r.name, items: r.items, days: r.days as number })).sort((a, b) => b.days - a.days).slice(0, 8),
      total: rows.reduce((s, r) => s + r.cost, 0),
    };
  }, [logs]);

  async function writeOff(b: ExpiringBatch) {
    const name = b.ingredients?.name ?? "this batch";
    const reason = expiryState(b.expires_on) === "expired" ? "Expired" : "Spoilage";
    if (!confirm(`Write off ${fmtQty(b.quantity_left)} ${b.ingredients?.unit ?? ""} of ${name} (lot ${b.lot_number})? It is taken out of stock and logged as waste (${reason}).`)) return;
    setBusyId(b.id);
    const { data, error } = await writeOffBatch(createClient(), b.id, reason, staff);
    setBusyId(null);
    if (error) { toast.error(error.message); return; }
    toast.success(`${name} written off, ${inr(Number(data ?? 0))} logged as waste`);
    await load();
    onWrittenOff();
  }

  if (batches === null) return null;
  if (missing) {
    return (
      <div className="rounded-xl border border-dashed bg-card p-5 text-sm text-muted-foreground">
        Run <code className="font-mono text-foreground">supabase/migrations/018_ingredient_batches.sql</code> to track stock by batch, list expired stock here and chart what was thrown away.
      </div>
    );
  }

  const expired = batches.filter(b => expiryState(b.expires_on) === "expired");
  const soon = batches.filter(b => expiryState(b.expires_on) !== "expired");
  const value = (b: ExpiringBatch) => b.quantity_left * (b.cost_per_unit || b.ingredients?.cost_per_unit || 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
      {/* Expired and expiring batches */}
      <div className="lg:col-span-2 rounded-xl border bg-card p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-sm font-semibold">Expired stock</h2>
          {expired.length > 0 && (
            <span className="text-xs text-red-600 dark:text-red-400 tabular-nums">{inr(expired.reduce((s, b) => s + value(b), 0))} on the shelf</span>
          )}
        </div>
        <p className="text-xs text-muted-foreground mt-0.5">Batches past their expiry, then those expiring in the next {NEAR_EXPIRY_DAYS} days.</p>
        {batches.length === 0 ? (
          <div className="mt-6 mb-2 text-center">
            <p className="text-sm font-medium">Nothing expired</p>
            <p className="text-xs text-muted-foreground mt-1">Receive stock in Inventory with an expiry date or shelf life to track it here.</p>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {[{ title: "Expired", rows: expired }, { title: "Expiring soon", rows: soon }].filter(g => g.rows.length).map(g => (
              <div key={g.title}>
                <p className="text-[12px] font-medium text-muted-foreground mb-1.5">{g.title} ({g.rows.length})</p>
                <div className="divide-y rounded-lg border">
                  {g.rows.map(b => (
                    <div key={b.id} className="flex items-center gap-3 px-3 py-2 text-[13px]">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium truncate">{b.ingredients?.name ?? "Unknown item"}</p>
                        <p className="text-[12px] text-muted-foreground truncate">
                          Lot {b.lot_number}, {fmtQty(b.quantity_left)} {b.ingredients?.unit}, received {fmtDate(b.received_on)}
                        </p>
                      </div>
                      <span className={cn("px-1.5 py-0.5 rounded text-[11px] font-semibold whitespace-nowrap", EXPIRY_TONE[expiryState(b.expires_on)])}>
                        {expiryLabel(b.expires_on)}
                      </span>
                      <Button size="sm" variant="outline" className="h-7 px-2 text-xs gap-1" onClick={() => writeOff(b)} disabled={busyId === b.id}>
                        {busyId === b.id ? <Loader2 className="size-3 animate-spin" /> : <Trash2 className="size-3" />} Write off
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* What expiry cost, and how long it sat first */}
      <div className="lg:col-span-3 rounded-xl border bg-card p-5 space-y-6">
        <div>
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-sm font-semibold">Thrown away after expiry</h2>
            <span className="text-xs text-muted-foreground">Last 90 days{byItem.total ? `, ${inr(byItem.total)} in all` : ""}</span>
          </div>
          {byItem.cost.length === 0 ? (
            <p className="mt-4 text-xs text-muted-foreground flex items-center gap-2"><AlertTriangle className="size-3.5" />Nothing written off as expired yet. Write off a batch above and it shows here.</p>
          ) : (
            <div className="mt-3"><HBar data={byItem.cost} dataKey="cost" money /></div>
          )}
        </div>
        {byItem.days.length > 0 && (
          <div>
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-sm font-semibold">Days on the shelf before it was thrown away</h2>
              <span className="text-xs text-muted-foreground">Average per item</span>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">Long bars sat unused the longest. Order less of these, or less often.</p>
            <div className="mt-3"><HBar data={byItem.days} dataKey="days" suffix=" d" /></div>
          </div>
        )}
      </div>
    </div>
  );
}
