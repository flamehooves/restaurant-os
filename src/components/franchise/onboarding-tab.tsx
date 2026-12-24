"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ListChecks, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";
import { fmtDate, taskProgress } from "@/lib/franchise";
import { EmptyState, ProgressBar, SearchBox, StatusPill } from "./ui";
import { OnboardingChecklist } from "./onboarding-checklist";
import type { FranchiseCtx } from "./use-franchise-data";

export function OnboardingTab({ ctx }: { ctx: FranchiseCtx }) {
  const { data, today } = ctx;
  const [q, setQ] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  const list = useMemo(() => data.franchisees
    .filter(f => showAll || f.status === "onboarding")
    .filter(f => !q.trim() || [f.legal_name, f.contact_name, f.city].some(v => v?.toLowerCase().includes(q.trim().toLowerCase())))
    .map(f => {
      const tasks = data.tasks.filter(t => t.franchisee_id === f.id);
      return { f, prog: taskProgress(tasks), overdue: tasks.filter(t => t.status !== "done" && t.due_date && t.due_date < today).length,
        blocked: tasks.filter(t => t.status === "blocked").length };
    })
    .sort((a, b) => (a.f.target_opening_date ?? "9999").localeCompare(b.f.target_opening_date ?? "9999")), [data, q, showAll, today]);

  const current = list.find(r => r.f.id === selected) ?? list[0];

  if (!data.franchisees.length) {
    return (
      <div className="border rounded-xl bg-card">
        <EmptyState icon={ListChecks} title="Nothing to onboard yet"
          text="When you create a franchisee (or convert a signed lead), a standard opening checklist is generated here with phases from legal through grand opening." />
      </div>
    );
  }

  return (
    <div className="flex flex-col lg:flex-row gap-4">
      <div className="lg:w-72 shrink-0 space-y-2">
        <SearchBox value={q} onChange={setQ} placeholder="Search franchisees…" />
        <label className="flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer">
          <input type="checkbox" checked={showAll} onChange={e => setShowAll(e.target.checked)} /> Include active / completed
        </label>
        {list.length === 0 ? (
          <p className="text-xs text-muted-foreground border rounded-xl bg-card p-4">
            No franchisees currently onboarding. Tick “Include active” to review completed checklists.
          </p>
        ) : list.map(r => (
          <button key={r.f.id} onClick={() => setSelected(r.f.id)}
            className={cn("w-full text-left border rounded-xl p-3 transition-colors",
              current?.f.id === r.f.id ? "bg-muted/60 border-foreground/20" : "bg-card hover:bg-muted/30")}>
            <div className="flex items-center gap-2">
              <p className="text-xs font-semibold truncate flex-1">{r.f.legal_name}</p>
              <StatusPill status={r.f.status} />
            </div>
            <p className="text-[12px] text-muted-foreground truncate">{r.f.city ?? "—"} · opens {fmtDate(r.f.target_opening_date)}</p>
            <div className="flex items-center gap-2 mt-2">
              <ProgressBar pct={r.prog.pct} />
              <span className="text-[11px] tabular-nums text-muted-foreground">{r.prog.pct}%</span>
            </div>
            {(r.overdue > 0 || r.blocked > 0) && (
              <p className="text-[11px] text-red-600 dark:text-red-400 mt-1">
                {[r.overdue && `${r.overdue} overdue`, r.blocked && `${r.blocked} blocked`].filter(Boolean).join(" · ")}
              </p>
            )}
          </button>
        ))}
      </div>
      <div className="flex-1 min-w-0 border rounded-xl bg-card p-4">
        {current ? (
          <>
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold truncate">{current.f.legal_name}</h3>
                <p className="text-xs text-muted-foreground">{current.f.contact_name}{current.f.phone ? ` · ${current.f.phone}` : ""}</p>
              </div>
              <Link href={`/franchise/${current.f.id}`} className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1">
                Profile <ExternalLink className="size-3" />
              </Link>
            </div>
            <OnboardingChecklist ctx={ctx} franchisee={current.f} />
          </>
        ) : <p className="text-xs text-muted-foreground text-center py-10">Select a franchisee to see its checklist.</p>}
      </div>
    </div>
  );
}
