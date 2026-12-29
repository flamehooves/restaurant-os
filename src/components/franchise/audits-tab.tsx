"use client";

import { useMemo, useState } from "react";
import { ClipboardCheck, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { fmtDate, type Audit, type AuditResult } from "@/lib/franchise";
import { EmptyState, KpiTile, NativeSelect, Pills, SearchBox, StatusPill } from "./ui";
import { AuditDialog } from "./audit-dialog";
import { locationName } from "./metrics";
import type { FranchiseCtx } from "./use-franchise-data";

const scoreCls = (n: number) => n >= 85 ? "text-emerald-600 dark:text-emerald-400" : n >= 70 ? "text-amber-600 dark:text-amber-400" : "text-red-600 dark:text-red-400";

/** Audit records table — used by the Audits tab and the franchisee detail page. */
export function AuditList({ ctx, audits, onOpen }: { ctx: FranchiseCtx; audits: Audit[]; onOpen: (a: Audit) => void }) {
  if (!audits.length) return <p className="text-xs text-muted-foreground text-center py-8">No audits match.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs min-w-[820px]">
        <thead>
          <tr className="border-b text-muted-foreground">
            <th className="text-left font-medium px-3 py-2">Date</th>
            <th className="text-left font-medium px-2 py-2">Location</th>
            <th className="text-right font-medium px-2 py-2">Food safety</th>
            <th className="text-right font-medium px-2 py-2">Brand</th>
            <th className="text-right font-medium px-2 py-2">Cleanliness</th>
            <th className="text-right font-medium px-2 py-2">Customer</th>
            <th className="text-right font-medium px-2 py-2">Overall</th>
            <th className="text-left font-medium px-2 py-2">Issues / actions</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {audits.map(a => (
            <tr key={a.id} className="hover:bg-muted/30 cursor-pointer align-top focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset" onClick={() => onOpen(a)}
              tabIndex={0}
              onKeyDown={e => {
                if (e.target !== e.currentTarget) return;
                if (e.key === "Enter" || e.key === " ") { if (e.key === " ") e.preventDefault(); onOpen(a); }
              }}>
              <td className="px-3 py-2">
                <p className="font-medium">{fmtDate(a.audit_date)}</p>
                <p className="text-[11px] text-muted-foreground">{a.auditor ?? "—"} · {a.audit_type.replace("_", "-")}</p>
              </td>
              <td className="px-2 py-2 max-w-[180px] truncate">{locationName(ctx.data, a.location_id)}</td>
              {[a.score_food_safety, a.score_brand, a.score_cleanliness, a.score_customer].map((s, i) => (
                <td key={i} className={cn("px-2 py-2 text-right tabular-nums font-medium", scoreCls(s))}>{s}</td>
              ))}
              <td className="px-2 py-2 text-right"><StatusPill status={a.result} label={`${Math.round(a.overall_score)}% ${a.result}`} /></td>
              <td className="px-2 py-2 max-w-[260px]">
                {a.issues ? <p className="truncate">{a.issues}</p> : <span className="text-muted-foreground">No issues</span>}
                {a.action_status !== "none" && (
                  <p className={cn("text-[11px]", a.action_status === "open" ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground")}>
                    Actions {a.action_status}{a.follow_up_date ? ` · follow-up ${fmtDate(a.follow_up_date)}` : ""}
                  </p>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function AuditsTab({ ctx }: { ctx: FranchiseCtx }) {
  const { data } = ctx;
  const [q, setQ] = useState("");
  const [result, setResult] = useState<"all" | AuditResult | "open">("all");
  const [loc, setLoc] = useState("all");
  const [editing, setEditing] = useState<Audit | "new" | null>(null);

  const filtered = useMemo(() => data.audits.filter(a => {
    const s = q.trim().toLowerCase();
    return (loc === "all" || a.location_id === loc) &&
      (result === "all" || (result === "open" ? a.action_status === "open" : a.result === result)) &&
      (!s || [locationName(data, a.location_id), a.auditor, a.issues, a.corrective_actions].some(v => v?.toLowerCase().includes(s)));
  }), [data, q, result, loc]);

  const avg = data.audits.length ? data.audits.reduce((x, a) => x + a.overall_score, 0) / data.audits.length : null;
  const fails = data.audits.filter(a => a.result === "fail").length;
  const open = data.audits.filter(a => a.action_status === "open").length;
  const canAudit = data.locations.some(l => l.status !== "planned");

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiTile label="Audits logged" icon={ClipboardCheck} value={String(data.audits.length)} sub="All time" />
        <KpiTile label="Average score" icon={ClipboardCheck} value={avg === null ? "—" : `${Math.round(avg)}%`}
          tone={avg === null ? undefined : avg >= 85 ? "good" : avg >= 70 ? "warn" : "bad"} sub="Across all audits" />
        <KpiTile label="Failed audits" icon={ClipboardCheck} value={String(fails)} tone={fails ? "bad" : undefined} sub="Overall < 70 or food safety < 60" />
        <KpiTile label="Open corrective actions" icon={ClipboardCheck} value={String(open)} tone={open ? "warn" : undefined} sub="Awaiting closure / re-audit" />
      </div>

      <div className="border rounded-xl bg-card">
        <div className="flex flex-wrap items-center gap-2 p-3 border-b">
          <SearchBox value={q} onChange={setQ} placeholder="Search location, auditor, issues…" className="w-full sm:w-64" />
          <Pills value={result} onChange={setResult} options={[
            { key: "all", label: "All" }, { key: "pass", label: "Pass" }, { key: "conditional", label: "Conditional" },
            { key: "fail", label: "Fail" }, { key: "open", label: "Actions open" },
          ]} />
          <NativeSelect className="w-auto h-8 text-xs" value={loc} onChange={setLoc}
            options={[{ key: "all", label: "All locations" }, ...data.locations.map(l => ({ key: l.id, label: l.name }))]} />
          <Button size="sm" className="h-8 text-xs gap-1.5 ml-auto" disabled={!canAudit} onClick={() => setEditing("new")}>
            <Plus className="size-3.5" /> Log audit
          </Button>
        </div>
        {data.audits.length === 0 ? (
          <EmptyState icon={ClipboardCheck} title="No audits yet"
            text={canAudit
              ? "Log scheduled or surprise audits with scores for food safety, brand standards, cleanliness and customer reviews. Failed audits and open corrective actions show up as alerts."
              : "Audits become available once a franchise location is in fit-out or open."} />
        ) : <AuditList ctx={ctx} audits={filtered} onOpen={setEditing} />}
      </div>
      <AuditDialog ctx={ctx} audit={editing} onClose={() => setEditing(null)} />
    </div>
  );
}
