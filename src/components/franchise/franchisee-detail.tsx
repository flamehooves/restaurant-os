"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft, Pencil, Trash2, Store, IndianRupee, Wallet, ClipboardCheck, FileSignature, Plus, MapPin, TrendingUp,
  ListChecks, Receipt, Phone, Mail, Link2, BarChart3, UserSearch,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  deleteFranchisee, fmtDate, formatLabel, getDailyOutletSales, inr, inrCompact, interviewAverage, invoiceOutstanding,
  invoiceStatus, latestAudit, locationStatusLabel, stageLabel, type Agreement, type Audit, type FranchiseLocation, type Franchisee,
} from "@/lib/franchise";
import { EmptyState, KpiTile, NativeSelect, Panel, StatusPill } from "./ui";
import { SalesTrendChart, DailySalesChart } from "./charts";
import { OnboardingChecklist } from "./onboarding-checklist";
import { InvoiceTable } from "./invoice-table";
import { AuditList } from "./audits-tab";
import { AuditDialog } from "./audit-dialog";
import { FranchiseeDialog } from "./franchisee-dialog";
import { LocationDialog, AgreementDialog } from "./location-agreement-dialogs";
import { SalesReportDialog, type SalesDraft } from "./sales-report-dialog";
import { currentMonth, lastMonth, monthsBack, salesFor } from "./metrics";
import type { FranchiseCtx } from "./use-franchise-data";

export function FranchiseeDetail({ ctx, franchisee: f }: { ctx: FranchiseCtx; franchisee: Franchisee }) {
  const { data, today } = ctx;
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [loc, setLoc] = useState<FranchiseLocation | "new" | null>(null);
  const [agr, setAgr] = useState<Agreement | "new" | null>(null);
  const [audit, setAudit] = useState<Audit | "new" | null>(null);
  const [draft, setDraft] = useState<SalesDraft | null>(null);

  const locs = useMemo(() => data.locations.filter(l => l.franchisee_id === f.id), [data.locations, f.id]);
  const locIds = useMemo(() => new Set(locs.map(l => l.id)), [locs]);
  const agreements = data.agreements.filter(a => a.franchisee_id === f.id);
  const invoices = data.invoices.filter(i => i.franchisee_id === f.id);
  const audits = data.audits.filter(a => locIds.has(a.location_id));
  const lead = f.lead_id ? data.leads.find(l => l.id === f.lead_id) : undefined;
  const leadInterviews = lead ? data.interviews.filter(i => i.lead_id === lead.id && i.status === "completed") : [];
  const months = useMemo(() => monthsBack(today, 7), [today]);

  const lm = lastMonth(today), cm = currentMonth(today);
  const lmSales = locs.reduce((a, l) => a + (salesFor(data, l.id, lm)?.gross_sales ?? 0), 0);
  const mtd = locs.reduce((a, l) => a + (salesFor(data, l.id, cm)?.gross_sales ?? 0), 0);
  const outstanding = invoices.reduce((a, i) => a + invoiceOutstanding(i), 0);
  const overdue = invoices.filter(i => invoiceStatus(i, today) === "overdue").length;
  const latest = locs.map(l => latestAudit(data.audits, l.id)).filter(Boolean).map(a => a!.overall_score);
  const auditAvg = latest.length ? latest.reduce((a, b) => a + b, 0) / latest.length : null;
  const feeDue = agreements.reduce((a, g) => a + (g.fee_status === "waived" ? 0 : Math.max(0, g.franchise_fee - g.fee_paid_amount)), 0);

  async function remove() {
    if (!confirm(`Delete ${f.legal_name} with all its locations, agreements, onboarding tasks, sales reports, invoices and audits? This cannot be undone.`)) return;
    try { await deleteFranchisee(f.id); toast.success("Franchisee deleted"); router.push("/franchise"); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Could not delete"); }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start gap-3">
        <Link href="/franchise" className="size-8 rounded-md border flex items-center justify-center hover:bg-muted" aria-label="Back to franchise">
          <ArrowLeft className="size-4" />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-base font-semibold">{f.legal_name}</h2>
            <StatusPill status={f.status} />
            {f.is_demo && <StatusPill status="sample" label="Sample" tone="violet" />}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground mt-0.5">
            <span>{f.contact_name}</span>
            {f.phone && <a href={`tel:${f.phone}`} className="flex items-center gap-1 hover:text-foreground"><Phone className="size-3" />{f.phone}</a>}
            {f.email && <a href={`mailto:${f.email}`} className="flex items-center gap-1 hover:text-foreground"><Mail className="size-3" />{f.email}</a>}
            {(f.city || f.state) && <span className="flex items-center gap-1"><MapPin className="size-3" />{[f.city, f.state].filter(Boolean).join(", ")}</span>}
            {f.gstin && <span>GSTIN {f.gstin}</span>}
          </div>
        </div>
        <div className="flex gap-1.5">
          <Button variant="outline" size="sm" className="h-8 text-xs gap-1" onClick={() => setEditing(true)}><Pencil className="size-3" /> Edit</Button>
          <Button variant="outline" size="sm" className="h-8 text-xs text-destructive" onClick={remove} aria-label="Delete franchisee"><Trash2 className="size-3" /></Button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <KpiTile label="Locations" icon={Store} value={`${locs.filter(l => l.status === "open").length} open`} sub={`${locs.length} total`} />
        <KpiTile label="Sales last month" icon={IndianRupee} value={lmSales ? inrCompact(lmSales) : "—"} sub={`MTD ${inrCompact(mtd)}`} />
        <KpiTile label="Royalty outstanding" icon={Wallet} value={outstanding ? inrCompact(outstanding) : "₹0"}
          tone={overdue ? "bad" : outstanding ? "warn" : "good"} sub={overdue ? `${overdue} overdue` : "Nothing overdue"} />
        <KpiTile label="Avg audit score" icon={ClipboardCheck} value={auditAvg === null ? "—" : `${Math.round(auditAvg)}%`}
          tone={auditAvg === null ? undefined : auditAvg >= 85 ? "good" : auditAvg >= 70 ? "warn" : "bad"} sub="Latest per location" />
        <KpiTile label="Franchise fee due" icon={FileSignature} value={feeDue ? inrCompact(feeDue) : "Paid"} tone={feeDue ? "warn" : "good"}
          sub={`${agreements.length} agreement${agreements.length === 1 ? "" : "s"}`} />
        <KpiTile label="Target / opened" icon={MapPin}
          value={f.status === "onboarding" ? fmtDate(f.target_opening_date) : fmtDate(locs.map(l => l.opened_on).filter(Boolean).sort()[0] ?? null)}
          sub={f.status === "onboarding" ? "Target opening" : "First opening"} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <Panel title="Monthly sales" icon={TrendingUp} className="xl:col-span-2">
          <SalesTrendChart data={data} months={months} today={today} locations={locs.filter(l => l.status !== "planned")} />
        </Panel>
        <DailySalesPanel locations={locs.filter(l => l.outlet_id)} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Panel title="Locations" icon={Store}
          right={<Button variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={() => setLoc("new")}><Plus className="size-3" /> Add</Button>}>
          {locs.length === 0 ? <p className="text-xs text-muted-foreground py-4 text-center">No locations yet. Add the outlet(s) this partner will operate.</p> : (
            <div className="space-y-2">
              {locs.map(l => {
                const outlet = data.outlets.find(o => o.id === l.outlet_id);
                const au = latestAudit(data.audits, l.id);
                return (
                  <button key={l.id} onClick={() => setLoc(l)} className="w-full text-left border rounded-lg p-3 hover:bg-muted/30">
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-semibold truncate flex-1">{l.name}</p>
                      <StatusPill status={l.status} label={locationStatusLabel(l.status)} />
                    </div>
                    <p className="text-[12px] text-muted-foreground truncate">
                      {formatLabel(l.format)}{l.area_sqft ? ` · ${l.area_sqft} sq ft` : ""}{l.seats ? ` · ${l.seats} seats` : ""}{l.opened_on ? ` · opened ${fmtDate(l.opened_on)}` : ""}
                    </p>
                    <div className="flex items-center gap-3 mt-1.5 text-[12px]">
                      <span className="flex items-center gap-1 text-muted-foreground"><Link2 className="size-3" />{outlet ? `POS: ${outlet.name}` : "Self-reported"}</span>
                      <span className="ml-auto tabular-nums">{inrCompact(salesFor(data, l.id, lm)?.gross_sales ?? 0)} last mo.</span>
                      {au && <StatusPill status={au.result} label={`Audit ${Math.round(au.overall_score)}%`} />}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </Panel>

        <Panel title="Agreements & fees" icon={FileSignature}
          right={<Button variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={() => setAgr("new")}><Plus className="size-3" /> Add</Button>}>
          {agreements.length === 0 ? <p className="text-xs text-muted-foreground py-4 text-center">No agreement recorded. Add one to set royalty %, ad fund %, fees and term — royalty statements need it.</p> : (
            <div className="space-y-2">
              {agreements.map(a => (
                <button key={a.id} onClick={() => setAgr(a)} className="w-full text-left border rounded-lg p-3 hover:bg-muted/30">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-xs font-semibold">{a.agreement_number ?? "Agreement"}</p>
                    <StatusPill status={a.renewal_status} />
                    <StatusPill status={a.fee_status} label={`Fee ${a.fee_status}`} className="ml-auto" />
                  </div>
                  <p className="text-[12px] text-muted-foreground truncate">{a.territory ?? "No territory"}{a.location_id ? ` · ${data.locations.find(l => l.id === a.location_id)?.name ?? ""}` : " · all locations"}</p>
                  <div className="grid grid-cols-3 gap-2 mt-2 text-[12px]">
                    <div><p className="text-muted-foreground text-[11px]">Royalty + ad fund</p><p className="font-medium">{a.royalty_pct}% + {a.ad_fund_pct}%</p></div>
                    <div><p className="text-muted-foreground text-[11px]">Fee / deposit</p><p className="font-medium tabular-nums">{inrCompact(a.franchise_fee)} / {inrCompact(a.security_deposit)}</p></div>
                    <div><p className="text-muted-foreground text-[11px]">Term</p><p className="font-medium">{a.term_years} yrs → {fmtDate(a.expiry_date)}</p></div>
                  </div>
                  {a.fee_status === "partial" && <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-1">{inr(a.franchise_fee - a.fee_paid_amount)} of franchise fee still due</p>}
                </button>
              ))}
            </div>
          )}
        </Panel>
      </div>

      <Panel title="Onboarding checklist" icon={ListChecks}>
        <OnboardingChecklist ctx={ctx} franchisee={f} />
      </Panel>

      <Panel title="Royalty invoices" icon={Receipt}
        right={<Button variant="outline" size="sm" className="h-7 text-xs gap-1" disabled={!locs.some(l => l.status !== "planned")}
          onClick={() => setDraft({ location_id: locs.find(l => !l.outlet_id && l.status !== "planned")?.id ?? "", period_month: lm })}>
          <BarChart3 className="size-3" /> Report sales</Button>}>
        {invoices.length === 0
          ? <p className="text-xs text-muted-foreground py-4 text-center">No invoices yet. Generate monthly statements from Franchise → Royalties once sales are reported.</p>
          : <div className="-mx-4"><InvoiceTable ctx={ctx} invoices={invoices} showFranchisee={false} /></div>}
      </Panel>

      <Panel title="Audits" icon={ClipboardCheck}
        right={<Button variant="outline" size="sm" className="h-7 text-xs gap-1" disabled={!locs.some(l => l.status !== "planned")} onClick={() => setAudit("new")}><Plus className="size-3" /> Log audit</Button>}>
        {audits.length === 0
          ? <p className="text-xs text-muted-foreground py-4 text-center">No audits yet for this partner’s locations.</p>
          : <div className="-mx-4"><AuditList ctx={ctx} audits={audits} onOpen={setAudit} /></div>}
      </Panel>

      {lead && (
        <Panel title="Recruitment history" icon={UserSearch}>
          <div className="text-xs space-y-1">
            <p>Lead <span className="font-medium">{lead.name}</span> · {stageLabel(lead.stage)} · score {lead.score ?? "—"} · enquired {fmtDate(lead.created_at.slice(0, 10))}</p>
            {leadInterviews.map(i => (
              <p key={i.id} className="text-muted-foreground">
                Interview {fmtDate(i.scheduled_at.slice(0, 10))} by {i.interviewer ?? "—"} · avg {interviewAverage(i)?.toFixed(1) ?? "—"}/5
                {i.recommendation && ` · ${i.recommendation}`}{i.notes && ` — ${i.notes}`}
              </p>
            ))}
          </div>
        </Panel>
      )}

      <FranchiseeDialog ctx={ctx} open={editing} franchisee={f} onClose={() => setEditing(false)} />
      <LocationDialog ctx={ctx} franchiseeId={f.id} location={loc} onClose={() => setLoc(null)} />
      <AgreementDialog ctx={ctx} franchiseeId={f.id} agreement={agr} onClose={() => setAgr(null)} />
      <AuditDialog ctx={ctx} audit={audit} defaultLocationId={locs.find(l => l.status === "open")?.id} onClose={() => setAudit(null)} />
      <SalesReportDialog ctx={ctx} draft={draft} onClose={() => setDraft(null)} />
    </div>
  );
}

/** Last-30-day daily sales from POS orders for a linked outlet. */
function DailySalesPanel({ locations }: { locations: FranchiseLocation[] }) {
  const [pick, setPick] = useState<string>("");
  const sel = locations.find(l => l.id === pick) ?? locations[0];
  const outletId = sel?.outlet_id ?? null;
  const [result, setResult] = useState<{ outletId: string; rows: { day: string; sales: number }[] } | null>(null);

  useEffect(() => {
    if (!outletId) return;
    let cancelled = false;
    getDailyOutletSales(outletId, 30).then(rows => { if (!cancelled) setResult({ outletId, rows }); });
    return () => { cancelled = true; };
  }, [outletId]);

  return (
    <Panel title="Daily sales (POS)" icon={BarChart3}
      right={locations.length > 1 ? <NativeSelect className="w-40 h-7 text-xs" value={sel?.id ?? ""} onChange={setPick}
        options={locations.map(l => ({ key: l.id, label: l.name }))} /> : undefined}>
      {!sel ? (
        <EmptyState icon={Link2} title="No POS-linked location"
          text="Edit a location and link it to a Restos outlet to see daily sales from real orders. Self-reported locations show monthly figures only." />
      ) : result?.outletId !== outletId ? (
        <div className="h-[200px] flex items-center justify-center text-xs text-muted-foreground">Loading…</div>
      ) : <DailySalesChart rows={result.rows} />}
    </Panel>
  );
}
