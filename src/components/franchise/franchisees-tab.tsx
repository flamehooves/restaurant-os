"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Handshake, MapPin, Store, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { formatLabel, inrCompact, invoiceOutstanding, invoiceStatus, latestAudit, locationStatusLabel, taskProgress, fmtDate } from "@/lib/franchise";
import { EmptyState, Pills, ProgressBar, SearchBox, StatusPill } from "./ui";
import { FranchiseeDialog } from "./franchisee-dialog";
import { lastMonth, salesFor } from "./metrics";
import type { FranchiseCtx } from "./use-franchise-data";

type StatusFilter = "all" | "active" | "onboarding" | "inactive";

export function FranchiseesTab({ ctx }: { ctx: FranchiseCtx }) {
  const { data, today } = ctx;
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [creating, setCreating] = useState(false);

  const rows = useMemo(() => data.franchisees.map(f => {
    const locs = data.locations.filter(l => l.franchisee_id === f.id);
    const invs = data.invoices.filter(i => i.franchisee_id === f.id);
    const audits = locs.map(l => latestAudit(data.audits, l.id)).filter(Boolean).map(a => a!.overall_score);
    const lm = lastMonth(today);
    return {
      f, locs,
      agreement: data.agreements.filter(a => a.franchisee_id === f.id).sort((a, b) => (b.start_date ?? "").localeCompare(a.start_date ?? ""))[0],
      progress: taskProgress(data.tasks.filter(t => t.franchisee_id === f.id)),
      outstanding: invs.reduce((a, i) => a + invoiceOutstanding(i), 0),
      overdue: invs.filter(i => invoiceStatus(i, today) === "overdue").length,
      audit: audits.length ? audits.reduce((a, b) => a + b, 0) / audits.length : null,
      sales: locs.reduce((a, l) => a + (salesFor(data, l.id, lm)?.gross_sales ?? 0), 0),
    };
  }), [data, today]);

  const filtered = rows.filter(r => {
    const s = q.trim().toLowerCase();
    const st = status === "all" || (status === "inactive" ? ["suspended", "terminated"].includes(r.f.status) : r.f.status === status);
    return st && (!s || [r.f.legal_name, r.f.contact_name, r.f.city, r.f.state, r.f.phone, r.f.email, ...r.locs.map(l => l.name)]
      .some(v => v?.toLowerCase().includes(s)));
  });
  const count = (k: StatusFilter) => rows.filter(r => k === "all" || (k === "inactive" ? ["suspended", "terminated"].includes(r.f.status) : r.f.status === k)).length;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <SearchBox value={q} onChange={setQ} placeholder="Search partner, contact, city, location…" className="w-full sm:w-72" />
        <Pills value={status} onChange={setStatus} options={[
          { key: "all", label: "All", count: count("all") }, { key: "active", label: "Active", count: count("active") },
          { key: "onboarding", label: "Onboarding", count: count("onboarding") }, { key: "inactive", label: "Suspended / ended", count: count("inactive") },
        ]} />
        <Button size="sm" className="h-8 text-xs gap-1.5 ml-auto" onClick={() => setCreating(true)}><Plus className="size-3.5" /> New franchisee</Button>
      </div>

      {data.franchisees.length === 0 ? (
        <div className="border rounded-xl bg-card">
          <EmptyState icon={Handshake} title="No franchisees yet"
            text="Convert a signed lead from the Pipeline, or add a franchisee directly. Each franchisee gets locations, an agreement (fee, royalty %, ad fund %, term) and an onboarding checklist."
            action={<Button size="sm" className="h-8 text-xs gap-1.5" onClick={() => setCreating(true)}><Plus className="size-3.5" /> Add franchisee</Button>} />
        </div>
      ) : filtered.length === 0 ? (
        <p className="text-xs text-muted-foreground text-center py-10 border rounded-xl bg-card">No franchisees match — clear the search or status filter.</p>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-3">
          {filtered.map(r => (
            <Link key={r.f.id} href={`/franchise/${r.f.id}`}
              className="group border rounded-xl bg-card p-4 hover:border-foreground/25 transition-colors flex flex-col gap-3">
              <div className="flex items-start gap-3">
                <div className="size-9 rounded-lg bg-muted flex items-center justify-center text-xs font-bold shrink-0">
                  {r.f.legal_name.split(/\s+/).slice(0, 2).map(w => w[0]).join("").toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold truncate">{r.f.legal_name}</p>
                    <StatusPill status={r.f.status} />
                  </div>
                  <p className="text-xs text-muted-foreground truncate">{r.f.contact_name} · {[r.f.city, r.f.state].filter(Boolean).join(", ") || "—"}</p>
                </div>
                <ChevronRight className="size-4 text-muted-foreground group-hover:translate-x-0.5 transition-transform" />
              </div>

              {r.f.status === "onboarding" ? (
                <div>
                  <div className="flex items-center justify-between text-[12px] mb-1">
                    <span className="text-muted-foreground">Onboarding {r.progress.done}/{r.progress.total}</span>
                    <span className="text-muted-foreground">Target opening {fmtDate(r.f.target_opening_date)}</span>
                  </div>
                  <ProgressBar pct={r.progress.pct} />
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  <div><p className="text-[11px] text-muted-foreground">Last month</p><p className="text-xs font-semibold tabular-nums">{r.sales ? inrCompact(r.sales) : "—"}</p></div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">Outstanding</p>
                    <p className={cn("text-xs font-semibold tabular-nums", r.overdue && "text-red-600 dark:text-red-400")}>{r.outstanding ? inrCompact(r.outstanding) : "—"}</p>
                  </div>
                  <div><p className="text-[11px] text-muted-foreground">Audit avg</p><p className="text-xs font-semibold tabular-nums">{r.audit === null ? "—" : `${Math.round(r.audit)}%`}</p></div>
                </div>
              )}

              <div className="space-y-1">
                {r.locs.length === 0 ? <p className="text-[12px] text-muted-foreground">No locations yet</p> : r.locs.map(l => (
                  <div key={l.id} className="flex items-center gap-1.5 text-[12px]">
                    {l.status === "open" ? <Store className="size-3 text-muted-foreground" /> : <MapPin className="size-3 text-muted-foreground" />}
                    <span className="truncate">{l.name}</span>
                    <span className="text-muted-foreground">· {formatLabel(l.format)}</span>
                    <StatusPill status={l.status} label={locationStatusLabel(l.status)} className="ml-auto" />
                  </div>
                ))}
              </div>
              {r.agreement && (
                <p className="text-[11px] text-muted-foreground border-t pt-2">
                  Royalty {r.agreement.royalty_pct}% + ad fund {r.agreement.ad_fund_pct}% · {r.agreement.term_years}-yr term · expires {fmtDate(r.agreement.expiry_date)}
                </p>
              )}
            </Link>
          ))}
        </div>
      )}
      <FranchiseeDialog ctx={ctx} open={creating} franchisee={null} onClose={() => setCreating(false)} />
    </div>
  );
}
