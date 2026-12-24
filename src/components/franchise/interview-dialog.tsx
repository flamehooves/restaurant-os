"use client";

import { useState } from "react";
import { toast } from "sonner";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  SCORE_CRITERIA, createInterview, updateInterview, addLeadActivity,
  type Interview, type InterviewMode, type InterviewStatus, type Recommendation, type ScoreKey, type Lead,
} from "@/lib/franchise";
import { Field, NativeSelect, strOrNull, textareaCls } from "./ui";
import type { FranchiseCtx } from "./use-franchise-data";

const MODES = [{ key: "video", label: "Video call" }, { key: "in_person", label: "In person" }, { key: "phone", label: "Phone" }];
const STATUSES = [{ key: "scheduled", label: "Scheduled" }, { key: "completed", label: "Completed" }, { key: "cancelled", label: "Cancelled" }, { key: "no_show", label: "No show" }];
const RECS: { key: Recommendation; label: string; cls: string }[] = [
  { key: "proceed", label: "Proceed", cls: "data-[on=true]:bg-emerald-600 data-[on=true]:text-white" },
  { key: "hold", label: "Hold", cls: "data-[on=true]:bg-amber-500 data-[on=true]:text-white" },
  { key: "reject", label: "Reject", cls: "data-[on=true]:bg-red-600 data-[on=true]:text-white" },
];

export function InterviewDialog({ ctx, lead, interview, onClose }: {
  ctx: FranchiseCtx; lead: Lead; interview: Interview | "new" | null; onClose: () => void;
}) {
  return (
    <Dialog open={!!interview} onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        {interview && <InterviewForm key={interview === "new" ? "new" : interview.id} ctx={ctx} lead={lead}
          interview={interview === "new" ? null : interview} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function InterviewForm({ ctx, lead, interview, onClose }: { ctx: FranchiseCtx; lead: Lead; interview: Interview | null; onClose: () => void }) {
  const [when, setWhen] = useState(() => interview ? format(new Date(interview.scheduled_at), "yyyy-MM-dd'T'HH:mm") : `${ctx.today}T11:00`);
  const [interviewer, setInterviewer] = useState(interview?.interviewer ?? ctx.staffName);
  const [mode, setMode] = useState<InterviewMode>(interview?.mode ?? "video");
  const [status, setStatus] = useState<InterviewStatus>(interview?.status ?? "scheduled");
  const [scores, setScores] = useState<Record<ScoreKey, number | null>>(() =>
    Object.fromEntries(SCORE_CRITERIA.map(c => [c.key, interview?.[c.key] ?? null])) as Record<ScoreKey, number | null>);
  const [rec, setRec] = useState<Recommendation | null>(interview?.recommendation ?? null);
  const [notes, setNotes] = useState(interview?.notes ?? "");
  const [saving, setSaving] = useState(false);

  const filled = Object.values(scores).filter((v): v is number => v !== null);
  const total = filled.reduce((a, b) => a + b, 0);

  async function save() {
    if (!when) { toast.error("Pick a date and time"); return; }
    setSaving(true);
    const payload = {
      lead_id: lead.id, scheduled_at: new Date(when).toISOString(), interviewer: strOrNull(interviewer), mode, status,
      ...scores, recommendation: rec, notes: strOrNull(notes),
    };
    try {
      if (interview) await updateInterview(interview.id, payload);
      else await createInterview(ctx.orgId, payload);
      const scoreTxt = filled.length ? ` · scorecard ${total}/${filled.length * 5}` : "";
      await addLeadActivity(ctx.orgId, lead.id, "meeting",
        status === "completed"
          ? `Interview completed${scoreTxt}${rec ? ` · recommendation: ${rec}` : ""}`
          : `Interview ${interview ? "updated" : "scheduled"} for ${format(new Date(when), "d MMM, h:mm a")} (${MODES.find(m => m.key === mode)?.label})`,
        ctx.staffName);
      toast.success("Interview saved");
      ctx.reload();
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save interview");
    }
    setSaving(false);
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle className="text-base">{interview ? "Interview & scorecard" : "Schedule interview"}</DialogTitle>
        <DialogDescription className="text-xs">{lead.name} · {lead.preferred_territory ?? lead.city ?? "No territory"}</DialogDescription>
      </DialogHeader>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Date & time"><Input type="datetime-local" className="h-9 text-sm" value={when} onChange={e => setWhen(e.target.value)} /></Field>
        <Field label="Interviewer"><Input className="h-9 text-sm" value={interviewer} onChange={e => setInterviewer(e.target.value)} /></Field>
        <Field label="Mode"><NativeSelect value={mode} onChange={v => setMode(v as InterviewMode)} options={MODES} /></Field>
        <Field label="Status"><NativeSelect value={status} onChange={v => setStatus(v as InterviewStatus)} options={STATUSES} /></Field>
      </div>

      <div className="rounded-lg border p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold">Evaluation scorecard</p>
          <p className="text-xs text-muted-foreground tabular-nums">{filled.length ? `${total} / ${filled.length * 5}` : "Rate 1–5"}</p>
        </div>
        {SCORE_CRITERIA.map(c => (
          <div key={c.key} className="flex items-center gap-3">
            <span className="text-xs flex-1 min-w-0 truncate">{c.label}</span>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map(n => (
                <button key={n} type="button" aria-label={`${c.label} ${n}`}
                  onClick={() => setScores(p => ({ ...p, [c.key]: p[c.key] === n ? null : n }))}
                  className={cn("size-7 rounded-md text-xs font-semibold border transition-colors tabular-nums",
                    scores[c.key] !== null && n <= (scores[c.key] ?? 0) ? "bg-foreground text-background border-foreground" : "hover:bg-muted")}>
                  {n}
                </button>
              ))}
            </div>
          </div>
        ))}
        <div className="flex items-center gap-2 pt-1">
          <span className="text-xs flex-1">Recommendation</span>
          {RECS.map(r => (
            <button key={r.key} type="button" data-on={rec === r.key} onClick={() => setRec(rec === r.key ? null : r.key)}
              className={cn("h-7 px-2.5 rounded-md text-xs font-medium border transition-colors", r.cls)}>{r.label}</button>
          ))}
        </div>
      </div>
      <Field label="Notes"><textarea rows={3} className={textareaCls} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Strengths, concerns, follow-ups" /></Field>
      <DialogFooter>
        <Button variant="outline" size="sm" className="h-8 text-xs" onClick={onClose}>Cancel</Button>
        <Button size="sm" className="h-8 text-xs" onClick={save} disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
      </DialogFooter>
    </>
  );
}
