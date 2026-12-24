"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { differenceInCalendarDays, format, parseISO } from "date-fns";
import {
  X, Pencil, Trash2, Phone, Mail, MapPin, IndianRupee, Briefcase, CalendarPlus, MessageSquare, PhoneCall,
  AtSign, Users, ArrowRightLeft, UserCheck, Send,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  ALL_STAGES, addLeadActivity, deleteLead, formatLabel, inrCompact, interviewAverage, moveLeadStage, sourceLabel, stageLabel,
  type ActivityType, type Interview, type Lead, type LeadStage,
} from "@/lib/franchise";
import { StatusPill, textareaCls } from "./ui";
import { InterviewDialog } from "./interview-dialog";
import type { FranchiseCtx } from "./use-franchise-data";

const ACT_ICON: Record<ActivityType, React.ElementType> = {
  note: MessageSquare, call: PhoneCall, email: AtSign, meeting: Users, stage_change: ArrowRightLeft,
};

export function daysInStage(lead: Lead, today: string) {
  const d = Math.max(0, differenceInCalendarDays(parseISO(today), new Date(lead.stage_changed_at)));
  return d === 0 ? "moved today" : `${d}d in stage`;
}

export function LeadDrawer({ ctx, lead, onClose, onEdit, onConvert }: {
  ctx: FranchiseCtx; lead: Lead; onClose: () => void; onEdit: () => void; onConvert: () => void;
}) {
  const { data } = ctx;
  const [noteType, setNoteType] = useState<ActivityType>("note");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [iv, setIv] = useState<Interview | "new" | null>(null);

  const activities = useMemo(() => data.activities.filter(a => a.lead_id === lead.id), [data.activities, lead.id]);
  const interviews = useMemo(() => data.interviews.filter(i => i.lead_id === lead.id), [data.interviews, lead.id]);

  async function addNote() {
    if (!note.trim()) return;
    setBusy(true);
    try {
      await addLeadActivity(ctx.orgId, lead.id, noteType, note.trim(), ctx.staffName);
      setNote("");
      ctx.reload();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not add note"); }
    setBusy(false);
  }

  async function move(stage: LeadStage) {
    try { await moveLeadStage(ctx.orgId, lead, stage, ctx.staffName); ctx.reload(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Could not move lead"); }
  }

  async function remove() {
    if (!confirm(`Delete lead “${lead.name}” and its activity log? This cannot be undone.`)) return;
    try { await deleteLead(lead.id); toast.success("Lead deleted"); ctx.reload(); onClose(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Could not delete"); }
  }

  const canConvert = !lead.franchisee_id && ["proposal", "signed"].includes(lead.stage);

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/20" onClick={onClose} />
      <aside className="fixed right-0 top-0 h-full w-full sm:w-[440px] z-50 bg-background border-l flex flex-col shadow-xl">
        <div className="flex items-start justify-between gap-3 px-4 py-3 border-b">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold truncate">{lead.name}</h3>
            <p className="text-xs text-muted-foreground truncate">
              {formatLabel(lead.format)} · {lead.preferred_territory ?? lead.city ?? "No territory"}
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <Button variant="ghost" size="icon" className="size-7" onClick={onEdit} aria-label="Edit lead"><Pencil className="size-3.5" /></Button>
            <Button variant="ghost" size="icon" className="size-7 text-destructive" onClick={remove} aria-label="Delete lead"><Trash2 className="size-3.5" /></Button>
            <Button variant="ghost" size="icon" className="size-7" onClick={onClose} aria-label="Close"><X className="size-4" /></Button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {/* Stage + score */}
          <div className="flex items-center gap-2 flex-wrap">
            <select value={lead.stage} onChange={e => move(e.target.value as LeadStage)}
              className="h-8 text-xs bg-muted rounded-md px-2 border-0 outline-none focus:ring-1 focus:ring-ring">
              {ALL_STAGES.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
            </select>
            <span className="text-[12px] text-muted-foreground">{daysInStage(lead, ctx.today)}</span>
            {lead.score !== null && (
              <span className={cn("ml-auto text-xs font-semibold tabular-nums px-2 py-1 rounded-md",
                lead.score >= 70 ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400"
                  : lead.score >= 45 ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
                  : "bg-muted text-muted-foreground")}>Score {lead.score}</span>
            )}
          </div>

          {lead.franchisee_id ? (
            <Link href={`/franchise/${lead.franchisee_id}`} className="flex items-center gap-2 rounded-lg border px-3 py-2 text-xs hover:bg-muted/40">
              <UserCheck className="size-4 text-emerald-600" /> Converted to franchisee — open profile →
            </Link>
          ) : canConvert && (
            <Button size="sm" className="w-full h-8 text-xs gap-1.5" onClick={onConvert}>
              <UserCheck className="size-3.5" /> Convert to franchisee & start onboarding
            </Button>
          )}

          {/* Profile */}
          <div className="grid grid-cols-2 gap-3 text-xs">
            {[
              { icon: Phone, label: "Phone", value: lead.phone, href: lead.phone ? `tel:${lead.phone}` : undefined },
              { icon: Mail, label: "Email", value: lead.email, href: lead.email ? `mailto:${lead.email}` : undefined },
              { icon: MapPin, label: "City", value: [lead.city, lead.state].filter(Boolean).join(", ") || null },
              { icon: IndianRupee, label: "Investment capacity", value: lead.investment_capacity ? inrCompact(lead.investment_capacity) : null },
              { icon: Send, label: "Source", value: sourceLabel(lead.source) },
              { icon: Users, label: "Owner", value: lead.owner_name },
            ].map(r => (
              <div key={r.label} className="flex items-start gap-2 min-w-0">
                <r.icon className="size-3.5 text-muted-foreground mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <p className="text-[11px] text-muted-foreground">{r.label}</p>
                  {r.href ? <a href={r.href} className="font-medium hover:underline truncate block">{r.value}</a>
                    : <p className="font-medium truncate">{r.value ?? "—"}</p>}
                </div>
              </div>
            ))}
          </div>
          {lead.experience && (
            <div className="flex items-start gap-2 text-xs">
              <Briefcase className="size-3.5 text-muted-foreground mt-0.5 shrink-0" />
              <div><p className="text-[11px] text-muted-foreground">Experience</p><p>{lead.experience}</p></div>
            </div>
          )}
          {lead.notes && <p className="text-xs bg-muted/50 rounded-lg p-2.5 whitespace-pre-line">{lead.notes}</p>}

          {/* Interviews */}
          <section>
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Interviews</h4>
              <Button variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={() => setIv("new")}>
                <CalendarPlus className="size-3" /> Schedule
              </Button>
            </div>
            {interviews.length === 0 ? (
              <p className="text-xs text-muted-foreground border rounded-lg p-3">No interviews yet. Schedule one to score this prospect on the 5-point evaluation scorecard.</p>
            ) : (
              <div className="space-y-1.5">
                {interviews.map(i => {
                  const avg = interviewAverage(i);
                  return (
                    <button key={i.id} onClick={() => setIv(i)} className="w-full text-left border rounded-lg px-3 py-2 hover:bg-muted/40">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-medium">{format(new Date(i.scheduled_at), "d MMM yyyy, h:mm a")}</span>
                        <StatusPill status={i.status} />
                        {i.recommendation && <StatusPill status={i.recommendation} className="ml-auto" />}
                      </div>
                      <p className="text-[12px] text-muted-foreground mt-0.5">
                        {i.interviewer ?? "—"} · {i.mode.replace("_", " ")}{avg !== null && ` · avg ${avg.toFixed(1)}/5`}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Activity log */}
          <section>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Activity</h4>
            <div className="border rounded-lg p-2.5 space-y-2 mb-3">
              <div className="flex gap-1">
                {(["note", "call", "email", "meeting"] as ActivityType[]).map(t => (
                  <button key={t} type="button" onClick={() => setNoteType(t)}
                    className={cn("px-2 py-0.5 rounded-full text-[12px] capitalize",
                      noteType === t ? "bg-foreground text-background" : "bg-muted text-muted-foreground")}>{t}</button>
                ))}
              </div>
              <textarea rows={2} className={textareaCls} value={note} onChange={e => setNote(e.target.value)}
                placeholder="Log a call, email or note…"
                onKeyDown={e => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) addNote(); }} />
              <div className="flex justify-end">
                <Button size="sm" className="h-7 text-xs" disabled={busy || !note.trim()} onClick={addNote}>Add</Button>
              </div>
            </div>
            {activities.length === 0 ? <p className="text-xs text-muted-foreground">No activity yet.</p> : (
              <ol className="space-y-3">
                {activities.map(a => {
                  const Icon = ACT_ICON[a.type];
                  return (
                    <li key={a.id} className="flex gap-2.5">
                      <div className="size-6 rounded-full bg-muted flex items-center justify-center shrink-0"><Icon className="size-3 text-muted-foreground" /></div>
                      <div className="min-w-0">
                        <p className="text-xs whitespace-pre-line">{a.body}</p>
                        <p className="text-[11px] text-muted-foreground">{a.created_by ?? "—"} · {format(new Date(a.created_at), "d MMM, h:mm a")}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
          <p className="text-[11px] text-muted-foreground">Created {format(new Date(lead.created_at), "d MMM yyyy")} · stage: {stageLabel(lead.stage)}</p>
        </div>
      </aside>
      <InterviewDialog ctx={ctx} lead={lead} interview={iv} onClose={() => setIv(null)} />
    </>
  );
}
