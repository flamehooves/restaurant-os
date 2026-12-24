"use client";

import { useState, useEffect, useMemo } from "react";
import { Topbar } from "@/components/layout/topbar";
import { useOrg } from "@/contexts/org-context";
import { getIngredients } from "@/lib/crud";
import { cn } from "@/lib/utils";
import {
  AlertTriangle, Clock, TrendingDown, Trash2, ArrowRight, Zap,
  Package, RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDistanceToNow } from "date-fns";

// ─── Types ────────────────────────────────────────────────────────────────────
interface Ingredient {
  id: string;
  name: string;
  category: string;
  unit: string;
  current_stock: number;
  min_stock: number;
  cost_per_unit: number;
  supplier: string | null;
  updated_at: string;
}

// Risk level based on current_stock vs min_stock ratio
type RiskLevel = "ok" | "low" | "critical" | "out";

function getRisk(item: Ingredient): RiskLevel {
  if (item.current_stock <= 0) return "out";
  if (item.min_stock > 0 && item.current_stock <= item.min_stock * 0.5) return "critical";
  if (item.min_stock > 0 && item.current_stock <= item.min_stock) return "low";
  return "ok";
}

function getRiskScore(item: Ingredient): number {
  const ratio = item.min_stock > 0 ? item.current_stock / item.min_stock : 1;
  if (item.current_stock <= 0) return 100;
  if (ratio <= 0.25) return 90;
  if (ratio <= 0.5)  return 70;
  if (ratio <= 1.0)  return 45;
  return Math.max(0, Math.round((1 - Math.min(ratio / 3, 1)) * 30));
}

function getRecommendation(item: Ingredient): "reorder" | "urgent" | "monitor" | "ok" {
  const risk = getRisk(item);
  if (risk === "out" || risk === "critical") return "urgent";
  if (risk === "low") return "reorder";
  const daysSinceUpdate = (Date.now() - new Date(item.updated_at).getTime()) / 86400000;
  if (daysSinceUpdate > 20) return "monitor";
  return "ok";
}

// ─── Config ───────────────────────────────────────────────────────────────────
const RISK_CONFIG: Record<RiskLevel, { label: string; color: string; bg: string; barColor: string }> = {
  ok:       { label: "OK",       color: "text-emerald-700 dark:text-emerald-400", bg: "bg-emerald-100 dark:bg-emerald-900/30", barColor: "bg-emerald-500" },
  low:      { label: "Low",      color: "text-amber-700 dark:text-amber-400",     bg: "bg-amber-100 dark:bg-amber-900/30",     barColor: "bg-amber-500" },
  critical: { label: "Critical", color: "text-red-700 dark:text-red-400",         bg: "bg-red-100 dark:bg-red-900/30",         barColor: "bg-red-500" },
  out:      { label: "Out",      color: "text-red-700 dark:text-red-400",         bg: "bg-red-200 dark:bg-red-950/50",         barColor: "bg-red-600" },
};

const REC_CONFIG = {
  urgent:  { label: "Urgent Reorder", icon: AlertTriangle, color: "text-red-700 bg-red-100 dark:text-red-400 dark:bg-red-900/30" },
  reorder: { label: "Reorder Soon",   icon: ArrowRight,    color: "text-amber-700 bg-amber-100 dark:text-amber-400 dark:bg-amber-900/30" },
  monitor: { label: "Monitor",        icon: Clock,         color: "text-blue-700 bg-blue-100 dark:text-blue-400 dark:bg-blue-900/30" },
  ok:      { label: "OK",             icon: TrendingDown,  color: "text-muted-foreground bg-muted" },
};

function RiskMeter({ score }: { score: number }) {
  const color = score >= 80 ? "bg-red-500" : score >= 60 ? "bg-orange-500" : score >= 40 ? "bg-amber-400" : "bg-emerald-500";
  return (
    <div className="flex items-center gap-2">
      <div className="w-16 h-1.5 bg-muted rounded-full overflow-hidden">
        <div className={cn("h-full rounded-full transition-all", color)} style={{ width: `${score}%` }} />
      </div>
      <span className="text-xs font-medium tabular-nums w-6">{score}</span>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function AgingStockPage() {
  const { outletId } = useOrg();
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [loading, setLoading]         = useState(true);
  const [riskFilter, setRiskFilter]   = useState<string>("all");
  const [selected, setSelected]       = useState<Ingredient | null>(null);

  async function load() {
    setLoading(true);
    const data = await getIngredients(outletId);
    setIngredients(data as Ingredient[]);
    setLoading(false);
  }

  useEffect(() => { load(); }, [outletId]);

  const enriched = useMemo(() => ingredients.map(item => ({
    ...item,
    risk: getRisk(item),
    score: getRiskScore(item),
    rec: getRecommendation(item),
    value: item.current_stock * item.cost_per_unit,
  })), [ingredients]);

  const filtered = useMemo(() => {
    const list = riskFilter === "all"
      ? enriched
      : enriched.filter(i => i.risk === riskFilter);
    return list.sort((a, b) => b.score - a.score);
  }, [enriched, riskFilter]);

  const stats = useMemo(() => ({
    out:      enriched.filter(i => i.risk === "out").length,
    critical: enriched.filter(i => i.risk === "critical").length,
    low:      enriched.filter(i => i.risk === "low").length,
    ok:       enriched.filter(i => i.risk === "ok").length,
    atRiskValue: enriched.filter(i => i.risk !== "ok").reduce((s, i) => s + i.value, 0),
  }), [enriched]);

  const selectedEnriched = selected
    ? enriched.find(i => i.id === selected.id) ?? null
    : null;

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <Topbar title="Stock Risk Analysis" subtitle="Identify low and critical stock before it impacts service">
        <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs" onClick={load}>
          <RefreshCw className="size-3" /> Refresh
        </Button>
      </Topbar>

      <div className="flex-1 overflow-y-auto p-5 space-y-5">

        {/* Stats cards */}
        {!loading && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {([
              { key: "out",      label: "Out of Stock",  value: stats.out,      color: "text-red-600 dark:text-red-400",         dotColor: "bg-red-500" },
              { key: "critical", label: "Critical",      value: stats.critical, color: "text-orange-600 dark:text-orange-400",   dotColor: "bg-orange-500" },
              { key: "low",      label: "Low Stock",     value: stats.low,      color: "text-amber-600 dark:text-amber-400",     dotColor: "bg-amber-500" },
              { key: "ok",       label: "OK",            value: stats.ok,       color: "text-emerald-600 dark:text-emerald-400", dotColor: "bg-emerald-500" },
            ] as const).map(s => (
              <button
                key={s.key}
                onClick={() => setRiskFilter(riskFilter === s.key ? "all" : s.key)}
                className={cn(
                  "border rounded-xl p-4 text-left hover:bg-muted/30 transition-colors",
                  riskFilter === s.key && "ring-2 ring-foreground bg-muted/20"
                )}
              >
                <div className="flex items-center gap-2 mb-2">
                  <div className={cn("size-2 rounded-full shrink-0", s.dotColor)} />
                  <span className="text-xs font-medium text-muted-foreground">{s.label}</span>
                </div>
                <div className={cn("text-2xl font-bold", s.color)}>{s.value}</div>
              </button>
            ))}
          </div>
        )}

        {/* At-risk value alert */}
        {!loading && stats.atRiskValue > 0 && (stats.out + stats.critical) > 0 && (
          <div className="flex items-center gap-3 border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/20 rounded-xl p-4">
            <AlertTriangle className="size-4 text-red-500 shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-medium text-red-700 dark:text-red-400">
                {stats.out + stats.critical} item{(stats.out + stats.critical) !== 1 ? "s" : ""} need immediate attention
              </p>
              <p className="text-xs text-red-600/70 dark:text-red-500/70 mt-0.5">
                ₹{stats.atRiskValue.toFixed(2)} in current at-risk inventory value. Reorder to prevent service disruption.
              </p>
            </div>
          </div>
        )}

        {/* Filter pills */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {(["all", "out", "critical", "low", "ok"] as const).map(r => (
            <button key={r} onClick={() => setRiskFilter(r)}
              className={cn("px-3 py-1 rounded-full text-xs font-medium transition-colors capitalize",
                riskFilter === r ? "bg-foreground text-background" : "bg-muted text-muted-foreground hover:text-foreground"
              )}>
              {r === "all" ? "All Items" : r === "ok" ? "OK" : r === "out" ? "Out of Stock" : r === "critical" ? "Critical" : "Low Stock"}
            </button>
          ))}
          <span className="ml-auto text-xs text-muted-foreground">
            {filtered.length} item{filtered.length !== 1 ? "s" : ""}
          </span>
        </div>

        {/* Table */}
        {loading ? (
          <div className="text-center py-20 text-xs text-muted-foreground">Loading stock data…</div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <Package className="size-10 text-muted-foreground mb-3" />
            <p className="text-sm font-medium mb-1">No items match this filter</p>
            <p className="text-xs text-muted-foreground">Try selecting a different risk level.</p>
          </div>
        ) : (
          <div className="border rounded-xl bg-card overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/30">
                  <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground">Ingredient</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground hidden md:table-cell">Category</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-muted-foreground">Stock</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-muted-foreground hidden md:table-cell">Min</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-muted-foreground hidden lg:table-cell">Value</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground hidden md:table-cell">Last Updated</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-muted-foreground">Risk</th>
                  <th className="text-right px-5 py-3 text-xs font-medium text-muted-foreground hidden lg:table-cell">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filtered.map(item => {
                  const riskCfg = RISK_CONFIG[item.risk];
                  const recCfg  = REC_CONFIG[item.rec];
                  const RecIcon = recCfg.icon;
                  const daysSince = Math.round((Date.now() - new Date(item.updated_at).getTime()) / 86400000);
                  return (
                    <tr
                      key={item.id}
                      className={cn("hover:bg-muted/20 transition-colors cursor-pointer", selected?.id === item.id && "bg-muted/30")}
                      onClick={() => setSelected(selected?.id === item.id ? null : item)}
                    >
                      <td className="px-5 py-3.5">
                        <p className="text-xs font-medium">{item.name}</p>
                        {item.supplier && <p className="text-[12px] text-muted-foreground">{item.supplier}</p>}
                      </td>
                      <td className="px-4 py-3.5 hidden md:table-cell">
                        <span className="text-xs capitalize text-muted-foreground">{item.category}</span>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <span className={cn("text-xs font-semibold tabular-nums", riskCfg.color)}>
                          {item.current_stock} {item.unit}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right text-xs text-muted-foreground tabular-nums hidden md:table-cell">
                        {item.min_stock} {item.unit}
                      </td>
                      <td className="px-4 py-3.5 text-right text-xs tabular-nums font-medium hidden lg:table-cell">
                        ₹{item.value.toFixed(2)}
                      </td>
                      <td className="px-4 py-3.5 hidden md:table-cell">
                        <span className={cn("text-[12px]", daysSince > 14 ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground")}>
                          {daysSince === 0 ? "Today" : `${daysSince}d ago`}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <RiskMeter score={item.score} />
                      </td>
                      <td className="px-5 py-3.5 text-right hidden lg:table-cell">
                        <span className={cn("inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[12px] font-medium whitespace-nowrap", recCfg.color)}>
                          <RecIcon className="size-2.5" />
                          {recCfg.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Expanded detail */}
        {selectedEnriched && (
          <div className="border rounded-xl bg-card p-5 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-sm font-semibold">{selectedEnriched.name}</h3>
                <p className="text-xs text-muted-foreground capitalize mt-0.5">{selectedEnriched.category}</p>
              </div>
              <span className={cn("text-xs font-semibold px-2.5 py-1 rounded-full whitespace-nowrap", RISK_CONFIG[selectedEnriched.risk].bg, RISK_CONFIG[selectedEnriched.risk].color)}>
                Risk: {selectedEnriched.score}/100
              </span>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: "Current Stock",   value: `${selectedEnriched.current_stock} ${selectedEnriched.unit}` },
                { label: "Reorder Point",   value: `${selectedEnriched.min_stock} ${selectedEnriched.unit}` },
                { label: "Cost per Unit",   value: `₹${selectedEnriched.cost_per_unit}` },
                { label: "Stock Value",     value: `₹${selectedEnriched.value.toFixed(2)}` },
              ].map(s => (
                <div key={s.label}>
                  <p className="text-[12px] text-muted-foreground mb-0.5">{s.label}</p>
                  <p className="text-sm font-medium">{s.value}</p>
                </div>
              ))}
            </div>
            {selectedEnriched.supplier && (
              <p className="text-xs text-muted-foreground">Supplier: <span className="font-medium text-foreground">{selectedEnriched.supplier}</span></p>
            )}
            <div className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
              <Zap className="size-4 text-amber-500 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-medium">{REC_CONFIG[selectedEnriched.rec].label}</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {selectedEnriched.rec === "urgent"  && "Stock is critically low or depleted. Place an order immediately to avoid service disruption."}
                  {selectedEnriched.rec === "reorder" && "Stock has fallen below the reorder point. Schedule a purchase order soon."}
                  {selectedEnriched.rec === "monitor" && `Stock hasn't been updated in a while. Verify current quantity and usage rate.`}
                  {selectedEnriched.rec === "ok"      && "Stock levels are healthy. No action needed at this time."}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
