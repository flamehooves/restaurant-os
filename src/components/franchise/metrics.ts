// Pure derived metrics for the franchise network (no React, no Supabase).
import { addDays, format, parseISO, startOfMonth, subMonths, startOfQuarter, endOfQuarter } from "date-fns";
import {
  ACTIVE_PIPELINE, agreementFor, inrCompact, invoiceOutstanding, invoiceStatus, latestAudit, monthKey,
  type FranchiseData, type FranchiseLocation,
} from "@/lib/franchise";

export function monthsBack(today: string, n: number): string[] {
  const t = parseISO(today);
  return Array.from({ length: n }, (_, i) => monthKey(subMonths(t, n - 1 - i)));
}
export const currentMonth = (today: string) => monthKey(parseISO(today));
export const lastMonth = (today: string) => monthKey(subMonths(startOfMonth(parseISO(today)), 1));

export function salesFor(d: FranchiseData, locationId: string, month: string) {
  return d.sales.find(s => s.location_id === locationId && s.period_month === month);
}
export function networkSales(d: FranchiseData, month: string) {
  return d.sales.filter(s => s.period_month === month).reduce((a, s) => a + s.gross_sales, 0);
}

export function locationName(d: FranchiseData, id: string) {
  return d.locations.find(l => l.id === id)?.name ?? "Unknown location";
}
export function franchiseeName(d: FranchiseData, id: string) {
  return d.franchisees.find(f => f.id === id)?.legal_name ?? "Unknown franchisee";
}

export interface Alert {
  id: string; severity: "high" | "medium"; kind: "sales" | "royalty" | "audit" | "agreement" | "onboarding" | "reporting" | "fee";
  title: string; detail: string; franchiseeId?: string;
}

export function computeAlerts(d: FranchiseData, today: string): Alert[] {
  const out: Alert[] = [];
  const lm = lastMonth(today);
  const pm = monthKey(subMonths(parseISO(lm), 1));
  const open = d.locations.filter(l => l.status === "open");
  const lmSales = open.map(l => salesFor(d, l.id, lm)?.gross_sales ?? 0).filter(v => v > 0);
  const avg = lmSales.length ? lmSales.reduce((a, b) => a + b, 0) / lmSales.length : 0;

  for (const l of open) {
    const cur = salesFor(d, l.id, lm)?.gross_sales;
    const prev = salesFor(d, l.id, pm)?.gross_sales;
    if (cur === undefined) {
      if (l.opened_on && l.opened_on >= currentMonth(today)) continue; // opened this month — nothing to report yet
      out.push({ id: `rep-${l.id}`, severity: "medium", kind: "reporting", franchiseeId: l.franchisee_id,
        title: `${l.name}: no sales reported for ${format(parseISO(lm), "MMM")}`,
        detail: l.outlet_id ? "Linked outlet has no POS orders last month" : "Ask the franchisee to submit last month's sales" });
      continue;
    }
    if (avg && cur < avg * 0.6) {
      out.push({ id: `low-${l.id}`, severity: "high", kind: "sales", franchiseeId: l.franchisee_id,
        title: `${l.name} is underperforming`, detail: `${inrCompact(cur)} last month vs network avg ${inrCompact(avg)}` });
    } else if (prev && cur < prev * 0.88) {
      out.push({ id: `drop-${l.id}`, severity: "medium", kind: "sales", franchiseeId: l.franchisee_id,
        title: `${l.name} sales down ${Math.round((1 - cur / prev) * 100)}% MoM`, detail: `${inrCompact(prev)} → ${inrCompact(cur)}` });
    }
  }

  const overdueByFr = new Map<string, { amt: number; n: number }>();
  for (const inv of d.invoices) {
    if (invoiceStatus(inv, today) !== "overdue") continue;
    const e = overdueByFr.get(inv.franchisee_id) ?? { amt: 0, n: 0 };
    e.amt += invoiceOutstanding(inv); e.n += 1;
    overdueByFr.set(inv.franchisee_id, e);
  }
  for (const [fid, e] of overdueByFr) {
    out.push({ id: `od-${fid}`, severity: e.n > 1 ? "high" : "medium", kind: "royalty", franchiseeId: fid,
      title: `${franchiseeName(d, fid)}: ${e.n} overdue royalty invoice${e.n > 1 ? "s" : ""}`, detail: `${inrCompact(e.amt)} outstanding` });
  }

  for (const l of open) {
    const a = latestAudit(d.audits, l.id);
    if (a && a.result !== "pass") {
      out.push({ id: `aud-${l.id}`, severity: a.result === "fail" ? "high" : "medium", kind: "audit", franchiseeId: l.franchisee_id,
        title: `${l.name}: ${a.result === "fail" ? "failed" : "conditional"} audit (${Math.round(a.overall_score)}%)`,
        detail: a.action_status === "open" ? `Corrective actions open${a.follow_up_date ? ` · re-audit by ${format(parseISO(a.follow_up_date), "d MMM")}` : ""}` : "Actions closed — schedule follow-up audit" });
    }
  }

  const in90 = format(addDays(parseISO(today), 90), "yyyy-MM-dd");
  for (const ag of d.agreements) {
    if (!ag.expiry_date || ["renewed", "terminated", "expired"].includes(ag.renewal_status)) continue;
    if (ag.expiry_date <= in90) {
      out.push({ id: `exp-${ag.id}`, severity: ag.expiry_date < today ? "high" : "medium", kind: "agreement", franchiseeId: ag.franchisee_id,
        title: `${franchiseeName(d, ag.franchisee_id)}: agreement ${ag.expiry_date < today ? "expired" : "expiring"}`,
        detail: `Expiry ${format(parseISO(ag.expiry_date), "d MMM yyyy")} — start renewal discussion` });
    }
    if (ag.fee_status === "pending" || ag.fee_status === "partial") {
      out.push({ id: `fee-${ag.id}`, severity: "medium", kind: "fee", franchiseeId: ag.franchisee_id,
        title: `${franchiseeName(d, ag.franchisee_id)}: franchise fee ${ag.fee_status}`,
        detail: `${inrCompact(ag.franchise_fee - ag.fee_paid_amount)} of ${inrCompact(ag.franchise_fee)} still due` });
    }
  }

  for (const f of d.franchisees.filter(f => f.status === "onboarding")) {
    const tasks = d.tasks.filter(t => t.franchisee_id === f.id);
    const late = tasks.filter(t => t.status !== "done" && t.due_date && t.due_date < today).length;
    const blocked = tasks.filter(t => t.status === "blocked").length;
    if (late || blocked) {
      out.push({ id: `onb-${f.id}`, severity: blocked ? "high" : "medium", kind: "onboarding", franchiseeId: f.id,
        title: `${f.legal_name}: onboarding at risk`,
        detail: [late && `${late} overdue task${late > 1 ? "s" : ""}`, blocked && `${blocked} blocked`].filter(Boolean).join(" · ") });
    }
  }
  return out.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === "high" ? -1 : 1));
}

export function computeKpis(d: FranchiseData, today: string) {
  const cm = currentMonth(today), lm = lastMonth(today);
  const open = d.locations.filter(l => l.status === "open");
  const since = monthsBack(today, 7)[0];
  const billed = d.invoices.filter(i => i.period_month >= since && i.status !== "void" && i.status !== "draft");
  const due = billed.reduce((a, i) => a + i.total_amount, 0);
  const collected = billed.reduce((a, i) => a + Math.min(i.paid_amount, i.total_amount), 0);
  const latest = open.map(l => latestAudit(d.audits, l.id)).filter(Boolean).map(a => a!.overall_score);
  const q0 = format(startOfQuarter(parseISO(today)), "yyyy-MM-dd"), q1 = format(endOfQuarter(parseISO(today)), "yyyy-MM-dd");
  const openedQ = d.locations.filter(l => l.opened_on && l.opened_on >= q0 && l.opened_on <= q1).length;
  const plannedQ = d.franchisees.filter(f => f.status === "onboarding" && f.target_opening_date && f.target_opening_date >= today && f.target_opening_date <= q1).length;
  const pipeline = d.leads.filter(l => ACTIVE_PIPELINE.includes(l.stage));
  return {
    activeLocations: open.length, totalLocations: d.locations.length,
    salesMtd: networkSales(d, cm), salesLastMonth: networkSales(d, lm),
    royaltyDue: due, royaltyCollected: collected,
    pipelineCount: pipeline.length, pipelineCapacity: pipeline.reduce((a, l) => a + (l.investment_capacity ?? 0), 0),
    avgAudit: latest.length ? latest.reduce((a, b) => a + b, 0) / latest.length : null,
    openedQ, plannedQ,
  };
}

/** Per-location row used in comparison tables. */
export function locationSummary(d: FranchiseData, l: FranchiseLocation, today: string) {
  const lm = lastMonth(today), cm = currentMonth(today);
  const ag = agreementFor(d, l);
  const invs = d.invoices.filter(i => i.location_id === l.id);
  return {
    loc: l, agreement: ag,
    lastMonth: salesFor(d, l.id, lm)?.gross_sales ?? null,
    mtd: salesFor(d, l.id, cm)?.gross_sales ?? null,
    outstanding: invs.reduce((a, i) => a + invoiceOutstanding(i), 0),
    overdue: invs.filter(i => invoiceStatus(i, today) === "overdue").length,
    audit: latestAudit(d.audits, l.id),
  };
}
