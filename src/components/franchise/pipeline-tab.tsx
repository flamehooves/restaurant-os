"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { format } from "date-fns";
import { Plus, MoreHorizontal, CalendarClock, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  ALL_STAGES, FORMATS, PIPELINE_STAGES, SIDE_STAGES, SOURCES, formatLabel, inrCompact, moveLeadStage, sourceLabel, stageLabel,
  type Lead, type LeadStage,
} from "@/lib/franchise";
import { EmptyState, NativeSelect, Pills, SearchBox, StatusPill } from "./ui";
import { LeadDialog } from "./lead-dialog";
import { LeadDrawer, daysInStage } from "./lead-drawer";
import { FranchiseeDialog } from "./franchisee-dialog";
import type { FranchiseCtx } from "./use-franchise-data";

function scoreCls(s: number | null) {
  if (s === null) return "bg-muted text-muted-foreground";
  if (s >= 70) return "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400";
  if (s >= 45) return "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400";
  return "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400";
}

export function PipelineTab({ ctx }: { ctx: FranchiseCtx }) {
  const { data, today } = ctx;
  const [q, setQ] = useState("");
  const [fmt, setFmt] = useState("all");
  const [src, setSrc] = useState("all");
  const [minScore, setMinScore] = useState("0");
  const [showClosed, setShowClosed] = useState(false);
  const [view, setView] = useState<"board" | "list">("board");
  const [dialog, setDialog] = useState<{ lead: Lead | null } | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [convert, setConvert] = useState<Lead | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overStage, setOverStage] = useState<LeadStage | null>(null);

  const nextInterview = useMemo(() => {
    const m = new Map<string, string>();
    for (const i of data.interviews) {
      if (i.status !== "scheduled" || i.scheduled_at.slice(0, 10) < today) continue;
      const cur = m.get(i.lead_id);
      if (!cur || i.scheduled_at < cur) m.set(i.lead_id, i.scheduled_at);
    }
    return m;
  }, [data.interviews, today]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return data.leads.filter(l =>
      (fmt === "all" || l.format === fmt) && (src === "all" || l.source === src) && (l.score ?? 0) >= Number(minScore) &&
      (!s || [l.name, l.city, l.state, l.preferred_territory, l.phone, l.email].some(v => v?.toLowerCase().includes(s))));
  }, [data.leads, q, fmt, src, minScore]);

  const columns = showClosed ? [...PIPELINE_STAGES, ...SIDE_STAGES] : PIPELINE_STAGES;
  const openLead = data.leads.find(l => l.id === openId) ?? null;

  async function move(lead: Lead, stage: LeadStage) {
    if (lead.stage === stage) return;
    if (stage === "onboarding" && !lead.franchisee_id) {
      setConvert(lead);
      return;
    }
    try {
      await moveLeadStage(ctx.orgId, lead, stage, ctx.staffName);
      toast.success(`${lead.name} → ${stageLabel(stage)}`);
      ctx.reload();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not move lead"); }
  }

  const card = (l: Lead) => (
    <div key={l.id} draggable
      onDragStart={e => { setDragId(l.id); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", l.id); }}
      onDragEnd={() => { setDragId(null); setOverStage(null); }}
      onClick={() => setOpenId(l.id)}
      className={cn("group bg-card border rounded-lg p-2.5 cursor-pointer hover:border-foreground/25 transition-colors",
        dragId === l.id && "opacity-40")}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold truncate">{l.name}</p>
          <p className="text-[12px] text-muted-foreground truncate">{l.preferred_territory ?? l.city ?? "—"}</p>
        </div>
        <span className={cn("text-[11px] font-semibold tabular-nums px-1.5 py-0.5 rounded", scoreCls(l.score))}>{l.score ?? "—"}</span>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button onClick={e => e.stopPropagation()} aria-label="Move lead"
              className="size-5 -mr-1 rounded flex items-center justify-center text-muted-foreground hover:bg-muted">
              <MoreHorizontal className="size-3.5" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" onClick={e => e.stopPropagation()}>
            <DropdownMenuLabel className="text-[11px]">Move to</DropdownMenuLabel>
            {ALL_STAGES.filter(s => s.key !== l.stage).map(s => (
              <DropdownMenuItem key={s.key} className="text-xs" onSelect={() => move(l, s.key)}>{s.label}</DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-xs" onSelect={() => setDialog({ lead: l })}>Edit lead</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div className="flex items-center gap-1.5 mt-2 flex-wrap">
        <span className="text-[11px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground">{formatLabel(l.format)}</span>
        {l.investment_capacity ? <span className="text-[11px] font-medium tabular-nums">{inrCompact(l.investment_capacity)}</span> : null}
        <span className="text-[11px] text-muted-foreground ml-auto">{daysInStage(l, today)}</span>
      </div>
      {nextInterview.has(l.id) && (
        <p className="flex items-center gap-1 text-[11px] text-blue-600 dark:text-blue-400 mt-1.5">
          <CalendarClock className="size-3" /> Interview {format(new Date(nextInterview.get(l.id)!), "d MMM, h:mm a")}
        </p>
      )}
    </div>
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <SearchBox value={q} onChange={setQ} placeholder="Search name, city, territory, phone…" className="w-full sm:w-72" />
        <NativeSelect className="w-auto h-8 text-xs" value={fmt} onChange={setFmt} options={[{ key: "all", label: "All formats" }, ...FORMATS]} />
        <NativeSelect className="w-auto h-8 text-xs" value={src} onChange={setSrc} options={[{ key: "all", label: "All sources" }, ...SOURCES]} />
        <NativeSelect className="w-auto h-8 text-xs" value={minScore} onChange={setMinScore}
          options={[{ key: "0", label: "Any score" }, { key: "45", label: "Score 45+" }, { key: "70", label: "Score 70+" }]} />
        <label className="flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer">
          <input type="checkbox" checked={showClosed} onChange={e => setShowClosed(e.target.checked)} /> On hold / rejected
        </label>
        <div className="ml-auto flex items-center gap-2">
          <Pills value={view} onChange={setView} options={[{ key: "board", label: "Board" }, { key: "list", label: "List" }]} />
          <Button size="sm" className="h-8 text-xs gap-1.5" onClick={() => setDialog({ lead: null })}><Plus className="size-3.5" /> New lead</Button>
        </div>
      </div>

      {data.leads.length === 0 ? (
        <div className="border rounded-xl bg-card">
          <EmptyState icon={Users} title="No franchise enquiries yet"
            text="Add enquiries from your website form, expos, brokers or referrals. Move them through Qualified → Interview → Discovery Day → Proposal & FDD → Agreement signed, then convert them into franchisees."
            action={<Button size="sm" className="h-8 text-xs gap-1.5" onClick={() => setDialog({ lead: null })}><Plus className="size-3.5" /> Add first lead</Button>} />
        </div>
      ) : view === "board" ? (
        <div className="flex gap-3 overflow-x-auto pb-2 -mx-1 px-1">
          {columns.map(col => {
            const items = filtered.filter(l => l.stage === col.key).sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
            const cap = items.reduce((a, l) => a + (l.investment_capacity ?? 0), 0);
            return (
              <div key={col.key}
                onDragOver={e => { e.preventDefault(); setOverStage(col.key); }}
                onDragLeave={() => setOverStage(s => (s === col.key ? null : s))}
                onDrop={e => {
                  e.preventDefault(); setOverStage(null);
                  const l = data.leads.find(x => x.id === (e.dataTransfer.getData("text/plain") || dragId));
                  if (l) move(l, col.key);
                }}
                className={cn("w-60 shrink-0 rounded-xl border bg-muted/30 flex flex-col max-h-[calc(100vh-15rem)] transition-colors",
                  overStage === col.key && "border-foreground/40 bg-muted/70")}>
                <div className="px-3 py-2 border-b">
                  <div className="flex items-center gap-2">
                    <p className="text-xs font-semibold truncate">{col.label}</p>
                    <span className="text-[11px] text-muted-foreground tabular-nums ml-auto">{items.length}</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground truncate">{cap ? `${inrCompact(cap)} capacity` : (ALL_STAGES.find(s => s.key === col.key)?.hint ?? "")}</p>
                </div>
                <div className="p-2 space-y-2 overflow-y-auto flex-1 min-h-[80px]">
                  {items.length ? items.map(card) : <p className="text-[11px] text-muted-foreground text-center py-4">Drop leads here</p>}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="border rounded-xl bg-card overflow-x-auto">
          <table className="w-full text-xs min-w-[760px]">
            <thead>
              <tr className="border-b text-muted-foreground">
                <th className="text-left font-medium px-3 py-2">Name</th>
                <th className="text-left font-medium px-2 py-2">Territory</th>
                <th className="text-left font-medium px-2 py-2">Format</th>
                <th className="text-right font-medium px-2 py-2">Investment</th>
                <th className="text-left font-medium px-2 py-2">Source</th>
                <th className="text-left font-medium px-2 py-2">Stage</th>
                <th className="text-right font-medium px-3 py-2">Score</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {filtered.filter(l => showClosed || !["rejected", "on_hold"].includes(l.stage)).map(l => (
                <tr key={l.id} className="hover:bg-muted/30 cursor-pointer focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset" onClick={() => setOpenId(l.id)}
                  tabIndex={0}
                  onKeyDown={e => {
                    if (e.target !== e.currentTarget) return;
                    if (e.key === "Enter" || e.key === " ") { if (e.key === " ") e.preventDefault(); setOpenId(l.id); }
                  }}>
                  <td className="px-3 py-2 font-medium">{l.name}<div className="text-[11px] text-muted-foreground font-normal">{l.phone ?? l.email}</div></td>
                  <td className="px-2 py-2 text-muted-foreground">{l.preferred_territory ?? l.city ?? "—"}</td>
                  <td className="px-2 py-2">{formatLabel(l.format)}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{l.investment_capacity ? inrCompact(l.investment_capacity) : "—"}</td>
                  <td className="px-2 py-2 text-muted-foreground">{sourceLabel(l.source)}</td>
                  <td className="px-2 py-2"><StatusPill status={l.stage} label={stageLabel(l.stage)}
                    tone={l.stage === "rejected" ? "red" : l.stage === "on_hold" ? "amber" : l.stage === "signed" || l.stage === "onboarding" ? "green" : "blue"} /></td>
                  <td className="px-3 py-2 text-right"><span className={cn("text-[11px] font-semibold px-1.5 py-0.5 rounded tabular-nums", scoreCls(l.score))}>{l.score ?? "—"}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && <p className="text-xs text-muted-foreground text-center py-8">No leads match these filters.</p>}
        </div>
      )}
      {data.leads.length > 0 && view === "board" && filtered.length === 0 && (
        <p className="text-xs text-muted-foreground text-center">No leads match these filters — clear the search or filters.</p>
      )}

      <LeadDialog ctx={ctx} open={!!dialog} lead={dialog?.lead ?? null} onClose={() => setDialog(null)} />
      {openLead && (
        <LeadDrawer ctx={ctx} lead={openLead} onClose={() => setOpenId(null)}
          onEdit={() => setDialog({ lead: openLead })} onConvert={() => setConvert(openLead)} />
      )}
      <FranchiseeDialog ctx={ctx} open={!!convert} franchisee={null} fromLead={convert} onClose={() => setConvert(null)} />
    </div>
  );
}
