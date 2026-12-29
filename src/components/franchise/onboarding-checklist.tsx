"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { differenceInCalendarDays, parseISO } from "date-fns";
import { Check, Plus, Trash2, ListChecks, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  PHASES, createTask, deleteTask, fmtDate, seedChecklist, taskProgress, updateTask, updateFranchisee,
  type Franchisee, type OnboardingPhase, type OnboardingTask, type TaskStatus,
} from "@/lib/franchise";
import { EmptyState, Pills, ProgressBar, SearchBox } from "./ui";
import type { FranchiseCtx } from "./use-franchise-data";

const STATUS_OPTS: { key: TaskStatus; label: string }[] = [
  { key: "todo", label: "To do" }, { key: "in_progress", label: "In progress" }, { key: "blocked", label: "Blocked" }, { key: "done", label: "Done" },
];
type Filter = "all" | "open" | "overdue" | "blocked";

export function OnboardingChecklist({ ctx, franchisee }: { ctx: FranchiseCtx; franchisee: Franchisee }) {
  const { data, today } = ctx;
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [adding, setAdding] = useState<OnboardingPhase | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const tasks = useMemo(() => data.tasks.filter(t => t.franchisee_id === franchisee.id), [data.tasks, franchisee.id]);
  const prog = taskProgress(tasks);
  const overdue = tasks.filter(t => t.status !== "done" && t.due_date && t.due_date < today).length;
  const daysToOpen = franchisee.target_opening_date ? differenceInCalendarDays(parseISO(franchisee.target_opening_date), parseISO(today)) : null;

  const visible = tasks.filter(t => {
    const s = q.trim().toLowerCase();
    const m = filter === "all" || (filter === "open" && t.status !== "done") || (filter === "blocked" && t.status === "blocked")
      || (filter === "overdue" && t.status !== "done" && !!t.due_date && t.due_date < today);
    return m && (!s || t.title.toLowerCase().includes(s) || t.owner_name?.toLowerCase().includes(s));
  });

  async function patch(t: OnboardingTask, p: Partial<OnboardingTask>) {
    try { await updateTask(t.id, p); ctx.reload(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Could not update task"); }
  }
  async function add(phase: OnboardingPhase) {
    if (!newTitle.trim()) return;
    try {
      await createTask(ctx.orgId, { franchisee_id: franchisee.id, phase, title: newTitle.trim(), status: "todo",
        sort_order: Math.max(0, ...tasks.map(t => t.sort_order)) + 1, due_date: franchisee.target_opening_date });
      setNewTitle(""); setAdding(null); ctx.reload();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not add task"); }
  }
  async function seed() {
    try { await seedChecklist(ctx.orgId, franchisee.id, franchisee.target_opening_date); toast.success("Checklist created"); ctx.reload(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Could not create checklist"); }
  }
  async function markOpened() {
    try { await updateFranchisee(franchisee.id, { status: "active" }); toast.success("Franchisee marked active — set the location to Open with its opening date"); ctx.reload(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Could not update"); }
  }

  if (!tasks.length) {
    return (
      <EmptyState icon={ListChecks} title="No onboarding checklist"
        text="Create the standard checklist (legal, site & lease, fit-out, FSSAI/GST/trade/fire/health licences, equipment & POS, hiring & training, menu & suppliers, soft launch, grand opening). Due dates count back from the target opening date."
        action={<Button size="sm" className="h-8 text-xs" onClick={seed}>Create checklist from template</Button>} />
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex-1 min-w-[220px]">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-semibold">{prog.pct}% complete <span className="font-normal text-muted-foreground">· {prog.done} of {prog.total} tasks</span></span>
            {overdue > 0 && <span className="text-red-600 dark:text-red-400 font-medium">{overdue} overdue</span>}
          </div>
          <ProgressBar pct={prog.pct} className="h-2" />
        </div>
        <div className="text-xs">
          <p className="text-muted-foreground">Target opening</p>
          <p className="font-semibold">{fmtDate(franchisee.target_opening_date)}
            {daysToOpen !== null && <span className={cn("ml-1.5 font-normal", daysToOpen < 0 ? "text-red-600 dark:text-red-400" : "text-muted-foreground")}>
              {daysToOpen >= 0 ? `in ${daysToOpen}d` : `${-daysToOpen}d late`}</span>}
          </p>
        </div>
        {franchisee.status === "onboarding" && prog.pct === 100 && (
          <Button size="sm" className="h-8 text-xs" onClick={markOpened}>Mark franchisee active</Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <SearchBox value={q} onChange={setQ} placeholder="Search tasks or owners…" className="w-full sm:w-60" />
        <Pills value={filter} onChange={setFilter} options={[
          { key: "all", label: "All" }, { key: "open", label: "Open" }, { key: "overdue", label: "Overdue" }, { key: "blocked", label: "Blocked" },
        ]} />
      </div>

      <div className="space-y-2">
        {PHASES.map(ph => {
          const all = tasks.filter(t => t.phase === ph.key);
          const list = visible.filter(t => t.phase === ph.key).sort((a, b) => a.sort_order - b.sort_order);
          if (!all.length && adding !== ph.key) return null;
          if (!list.length && filter !== "all" && adding !== ph.key) return null;
          const p = taskProgress(all);
          const isCollapsed = collapsed.has(ph.key);
          return (
            <div key={ph.key} className="border rounded-lg">
              <div className="flex items-center gap-2 px-3 py-2">
                <button type="button" className="flex items-center gap-2 flex-1 min-w-0 text-left"
                  onClick={() => setCollapsed(s => { const n = new Set(s); if (n.has(ph.key)) n.delete(ph.key); else n.add(ph.key); return n; })}>
                  <ChevronDown className={cn("size-3.5 text-muted-foreground transition-transform", isCollapsed && "-rotate-90")} />
                  <span className="text-xs font-semibold truncate">{ph.label}</span>
                  <span className="text-[11px] text-muted-foreground tabular-nums">{p.done}/{p.total}</span>
                  {p.total > 0 && p.done === p.total && <Check className="size-3.5 text-emerald-600" />}
                </button>
                <div className="w-20 hidden sm:block"><ProgressBar pct={p.pct} /></div>
                <button type="button" aria-label={`Add task to ${ph.label}`} onClick={() => { setAdding(ph.key); setNewTitle(""); }}
                  className="size-6 rounded flex items-center justify-center text-muted-foreground hover:bg-muted"><Plus className="size-3.5" /></button>
              </div>
              {!isCollapsed && (
                <div className="border-t divide-y">
                  {list.map(t => {
                    const late = t.status !== "done" && !!t.due_date && t.due_date < today;
                    return (
                      <div key={t.id} className="flex flex-wrap sm:flex-nowrap items-center gap-2 px-3 py-1.5">
                        <button type="button" aria-label={t.status === "done" ? "Mark not done" : "Mark done"}
                          onClick={() => patch(t, { status: t.status === "done" ? "todo" : "done" })}
                          className={cn("size-4 rounded border flex items-center justify-center shrink-0",
                            t.status === "done" ? "bg-emerald-600 border-emerald-600 text-white" : "hover:border-foreground")}>
                          {t.status === "done" && <Check className="size-3" />}
                        </button>
                        <div className="min-w-0 flex-1">
                          <p className={cn("text-xs truncate", t.status === "done" && "line-through text-muted-foreground")}>{t.title}</p>
                          {t.notes && <p className="text-[11px] text-muted-foreground truncate">{t.notes}</p>}
                        </div>
                        <input defaultValue={t.owner_name ?? ""} placeholder="Owner" aria-label="Owner"
                          onBlur={e => e.target.value !== (t.owner_name ?? "") && patch(t, { owner_name: e.target.value || null })}
                          className="w-32 h-7 text-[12px] bg-transparent border rounded px-1.5 outline-none focus:ring-1 focus:ring-ring" />
                        <input type="date" value={t.due_date ?? ""} aria-label="Due date"
                          onChange={e => patch(t, { due_date: e.target.value || null })}
                          className={cn("h-7 text-[12px] bg-transparent border rounded px-1.5 outline-none focus:ring-1 focus:ring-ring",
                            late && "text-red-600 dark:text-red-400 border-red-300 dark:border-red-800")} />
                        <select value={t.status} aria-label="Status" onChange={e => patch(t, { status: e.target.value as TaskStatus })}
                          className={cn("h-7 text-[12px] rounded px-1.5 border outline-none focus-visible:ring-2 focus-visible:ring-ring",
                            t.status === "blocked" ? "bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-400"
                              : t.status === "in_progress" ? "bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400" : "bg-transparent")}>
                          {STATUS_OPTS.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
                        </select>
                        <button type="button" aria-label="Delete task" className="text-muted-foreground hover:text-destructive"
                          onClick={async () => { if (confirm(`Delete task “${t.title}”?`)) { await deleteTask(t.id); ctx.reload(); } }}>
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    );
                  })}
                  {adding === ph.key && (
                    <div className="flex items-center gap-2 px-3 py-1.5">
                      <input autoFocus value={newTitle} onChange={e => setNewTitle(e.target.value)} placeholder="New task title"
                        onKeyDown={e => { if (e.key === "Enter") add(ph.key); if (e.key === "Escape") setAdding(null); }}
                        className="flex-1 h-7 text-xs bg-transparent border rounded px-2 outline-none focus:ring-1 focus:ring-ring" />
                      <Button size="sm" className="h-7 text-xs" onClick={() => add(ph.key)}>Add</Button>
                      <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setAdding(null)}>Cancel</Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
        {visible.length === 0 && <p className="text-xs text-muted-foreground text-center py-6">No tasks match this filter.</p>}
      </div>
    </div>
  );
}
