"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { format, parseISO } from "date-fns";
import {
  Store, IndianRupee, Wallet, Users, ClipboardCheck, CalendarClock, TrendingUp, BarChart3, ShieldCheck,
  AlertTriangle, ChevronRight, Building2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { inrCompact, formatLabel } from "@/lib/franchise";
import { KpiTile, Panel, EmptyState, StatusPill, Pills } from "./ui";
import { computeAlerts, computeKpis, currentMonth, lastMonth, locationSummary, monthsBack } from "./metrics";
import { SalesTrendChart, SalesByOutletChart, RoyaltyCollectionChart, AuditDistributionChart } from "./charts";
import type { FranchiseCtx } from "./use-franchise-data";

export function OverviewTab({ ctx, onLoadSample, sampleBusy }: { ctx: FranchiseCtx; onLoadSample: () => void; sampleBusy: boolean }) {
  const { data, today } = ctx;
  const [outletMonth, setOutletMonth] = useState<"last" | "mtd">("last");
  const [sort, setSort] = useState<"sales" | "audit" | "dues">("sales");
  const kpi = useMemo(() => computeKpis(data, today), [data, today]);
  const alerts = useMemo(() => computeAlerts(data, today), [data, today]);
  const months = useMemo(() => monthsBack(today, 7), [today]);
  const billingMonths = useMemo(() => monthsBack(today, 7).slice(0, 6), [today]);
  const rows = useMemo(() => {
    const r = data.locations.filter(l => l.status === "open").map(l => locationSummary(data, l, today));
    return r.sort((a, b) => sort === "sales" ? (b.lastMonth ?? 0) - (a.lastMonth ?? 0)
      : sort === "audit" ? (a.audit?.overall_score ?? 999) - (b.audit?.overall_score ?? 999)
      : b.outstanding - a.outstanding);
  }, [data, today, sort]);

  const isEmpty = !data.leads.length && !data.franchisees.length;
  if (isEmpty) {
    return (
      <div className="border rounded-xl bg-card">
        <EmptyState icon={Building2} title="Your franchise network starts here"
          text="Add franchise enquiries in Pipeline, convert signed partners into Franchisees (which seeds an onboarding checklist), then track sales, royalties and audits across every location. Or explore with realistic sample data first."
          action={
            <button onClick={onLoadSample} disabled={sampleBusy}
              className="h-8 px-3 rounded-md bg-foreground text-background text-xs font-medium disabled:opacity-50">
              {sampleBusy ? "Loading sample network…" : "Load sample franchise data"}
            </button>
          } />
      </div>
    );
  }

  const collectedPct = kpi.royaltyDue ? Math.round((kpi.royaltyCollected / kpi.royaltyDue) * 100) : null;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <KpiTile label="Active locations" icon={Store} value={String(kpi.activeLocations)}
          sub={`${kpi.totalLocations} total incl. pipeline builds`} />
        <KpiTile label={`Network sales · ${format(parseISO(today), "MMM")} MTD`} icon={IndianRupee} value={inrCompact(kpi.salesMtd)}
          sub={`Last month ${inrCompact(kpi.salesLastMonth)}`} />
        <KpiTile label="Royalties collected (6 mo)" icon={Wallet} value={inrCompact(kpi.royaltyCollected)}
          tone={collectedPct === null ? undefined : collectedPct >= 90 ? "good" : collectedPct >= 75 ? "warn" : "bad"}
          sub={kpi.royaltyDue ? `${collectedPct}% of ${inrCompact(kpi.royaltyDue)} billed` : "Nothing billed yet"} />
        <KpiTile label="Active pipeline" icon={Users} value={String(kpi.pipelineCount)}
          sub={kpi.pipelineCapacity ? `${inrCompact(kpi.pipelineCapacity)} investment capacity` : "No open leads"} />
        <KpiTile label="Avg audit score" icon={ClipboardCheck}
          value={kpi.avgAudit === null ? "—" : `${Math.round(kpi.avgAudit)}%`}
          tone={kpi.avgAudit === null ? undefined : kpi.avgAudit >= 85 ? "good" : kpi.avgAudit >= 70 ? "warn" : "bad"}
          sub="Latest audit per open location" />
        <KpiTile label="Openings this quarter" icon={CalendarClock} value={String(kpi.openedQ + kpi.plannedQ)}
          sub={`${kpi.openedQ} opened · ${kpi.plannedQ} targeted`} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <Panel title="Network sales trend" icon={TrendingUp} className="xl:col-span-2">
          <SalesTrendChart data={data} months={months} today={today} />
        </Panel>
        <Panel title={`Alerts (${alerts.length})`} icon={AlertTriangle}>
          {alerts.length === 0 ? (
            <p className="text-xs text-muted-foreground py-8 text-center">All clear — no overdue royalties, failed audits or underperformers.</p>
          ) : (
            <div className="space-y-1.5 overflow-y-auto max-h-[260px] -mr-2 pr-2">
              {alerts.map(a => {
                const body = (
                  <div className="flex items-start gap-2 rounded-lg border px-2.5 py-2 hover:bg-muted/40 transition-colors">
                    <span className={cn("mt-1 size-2 rounded-full shrink-0", a.severity === "high" ? "bg-red-500" : "bg-amber-500")} />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium leading-snug">{a.title}</p>
                      <p className="text-[12px] text-muted-foreground leading-snug">{a.detail}</p>
                    </div>
                    {a.franchiseeId && <ChevronRight className="size-3.5 text-muted-foreground shrink-0 mt-0.5" />}
                  </div>
                );
                return a.franchiseeId
                  ? <Link key={a.id} href={`/franchise/${a.franchiseeId}`} className="block">{body}</Link>
                  : <div key={a.id}>{body}</div>;
              })}
            </div>
          )}
        </Panel>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <Panel title="Sales by location" icon={BarChart3}
          right={<Pills value={outletMonth} onChange={setOutletMonth}
            options={[{ key: "last", label: format(parseISO(lastMonth(today)), "MMM") }, { key: "mtd", label: "MTD" }]} />}>
          <SalesByOutletChart data={data} month={outletMonth === "last" ? lastMonth(today) : currentMonth(today)} />
        </Panel>
        <Panel title="Royalty collection" icon={Wallet}>
          <RoyaltyCollectionChart data={data} months={billingMonths} />
        </Panel>
        <Panel title="Audit score distribution" icon={ShieldCheck}>
          <AuditDistributionChart data={data} />
        </Panel>
      </div>

      <Panel title="Outlet comparison" icon={Store}
        right={<Pills value={sort} onChange={setSort}
          options={[{ key: "sales", label: "Top sales" }, { key: "audit", label: "Lowest audit" }, { key: "dues", label: "Highest dues" }]} />}>
        {rows.length === 0 ? (
          <p className="text-xs text-muted-foreground py-6 text-center">No open locations yet. Locations move to “Open” once onboarding completes.</p>
        ) : (
          <div className="overflow-x-auto -mx-4">
            <table className="w-full text-xs min-w-[720px]">
              <thead>
                <tr className="text-muted-foreground border-b">
                  <th className="text-left font-medium px-4 py-2">Location</th>
                  <th className="text-left font-medium px-2 py-2">Format</th>
                  <th className="text-right font-medium px-2 py-2">Last month</th>
                  <th className="text-right font-medium px-2 py-2">MTD</th>
                  <th className="text-right font-medium px-2 py-2">Royalty %</th>
                  <th className="text-right font-medium px-2 py-2">Outstanding</th>
                  <th className="text-right font-medium px-4 py-2">Latest audit</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map(r => (
                  <tr key={r.loc.id} className="hover:bg-muted/30">
                    <td className="px-4 py-2">
                      <Link href={`/franchise/${r.loc.franchisee_id}`} className="font-medium hover:underline">{r.loc.name}</Link>
                      {r.loc.outlet_id && <span className="ml-1.5 text-[11px] text-muted-foreground">· POS linked</span>}
                    </td>
                    <td className="px-2 py-2 text-muted-foreground">{formatLabel(r.loc.format)}</td>
                    <td className="px-2 py-2 text-right tabular-nums font-medium">{r.lastMonth === null ? "—" : inrCompact(r.lastMonth)}</td>
                    <td className="px-2 py-2 text-right tabular-nums text-muted-foreground">{r.mtd === null ? "—" : inrCompact(r.mtd)}</td>
                    <td className="px-2 py-2 text-right tabular-nums">{r.agreement ? `${r.agreement.royalty_pct}% + ${r.agreement.ad_fund_pct}%` : "—"}</td>
                    <td className={cn("px-2 py-2 text-right tabular-nums", r.overdue && "text-red-600 dark:text-red-400 font-semibold")}>
                      {r.outstanding ? inrCompact(r.outstanding) : "—"}{r.overdue ? ` · ${r.overdue} overdue` : ""}
                    </td>
                    <td className="px-4 py-2 text-right">
                      {r.audit ? <StatusPill status={r.audit.result} label={`${Math.round(r.audit.overall_score)}%`} /> : <span className="text-muted-foreground">—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
