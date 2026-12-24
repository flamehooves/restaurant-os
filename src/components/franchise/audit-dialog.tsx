"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  auditOverall, auditResult, createAudit, deleteAudit, updateAudit,
  type ActionStatus, type Audit, type AuditType,
} from "@/lib/franchise";
import { Field, NativeSelect, StatusPill, strOrNull, textareaCls } from "./ui";
import type { FranchiseCtx } from "./use-franchise-data";

const TYPES = [{ key: "scheduled", label: "Scheduled" }, { key: "surprise", label: "Surprise / mystery" }, { key: "follow_up", label: "Follow-up" }];
const ACTIONS = [{ key: "none", label: "No actions needed" }, { key: "open", label: "Actions open" }, { key: "closed", label: "Actions closed" }];
const CATS = [
  { key: "score_food_safety", label: "Food safety & hygiene", weight: "35%" },
  { key: "score_brand", label: "Brand standards", weight: "25%" },
  { key: "score_cleanliness", label: "Cleanliness", weight: "25%" },
  { key: "score_customer", label: "Customer reviews / experience", weight: "15%" },
] as const;
type CatKey = typeof CATS[number]["key"];

export function AuditDialog({ ctx, audit, defaultLocationId, onClose }: {
  ctx: FranchiseCtx; audit: Audit | "new" | null; defaultLocationId?: string; onClose: () => void;
}) {
  return (
    <Dialog open={!!audit} onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        {audit && <AuditForm key={audit === "new" ? "new" : audit.id} ctx={ctx} audit={audit === "new" ? null : audit}
          defaultLocationId={defaultLocationId} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function AuditForm({ ctx, audit: a, defaultLocationId, onClose }: { ctx: FranchiseCtx; audit: Audit | null; defaultLocationId?: string; onClose: () => void }) {
  const locs = ctx.data.locations.filter(l => l.status !== "planned");
  const [loc, setLoc] = useState(a?.location_id ?? defaultLocationId ?? locs[0]?.id ?? "");
  const [date, setDate] = useState(a?.audit_date ?? ctx.today);
  const [auditor, setAuditor] = useState(a?.auditor ?? ctx.staffName);
  const [type, setType] = useState<AuditType>(a?.audit_type ?? "scheduled");
  const [scores, setScores] = useState<Record<CatKey, string>>(() => ({
    score_food_safety: a ? String(a.score_food_safety) : "", score_brand: a ? String(a.score_brand) : "",
    score_cleanliness: a ? String(a.score_cleanliness) : "", score_customer: a ? String(a.score_customer) : "",
  }));
  const [issues, setIssues] = useState(a?.issues ?? "");
  const [actions, setActions] = useState(a?.corrective_actions ?? "");
  const [actionStatus, setActionStatus] = useState<ActionStatus>(a?.action_status ?? "none");
  const [followUp, setFollowUp] = useState(a?.follow_up_date ?? "");
  const [saving, setSaving] = useState(false);

  const nums = Object.fromEntries(CATS.map(c => [c.key, Number(scores[c.key])])) as Record<CatKey, number>;
  const complete = CATS.every(c => scores[c.key].trim() !== "" && nums[c.key] >= 0 && nums[c.key] <= 100);
  const overall = complete ? auditOverall(nums) : null;
  const result = overall !== null ? auditResult(overall, nums.score_food_safety) : null;

  async function save() {
    if (!loc) { toast.error("Pick a location"); return; }
    if (!complete || overall === null || !result) { toast.error("Enter all four category scores (0–100)"); return; }
    setSaving(true);
    const p = {
      location_id: loc, audit_date: date, auditor: strOrNull(auditor), audit_type: type, ...nums, overall_score: overall, result,
      issues: strOrNull(issues), corrective_actions: strOrNull(actions),
      action_status: (actionStatus === "none" && strOrNull(actions) ? "open" : actionStatus) as ActionStatus,
      follow_up_date: followUp || null,
    };
    try {
      if (a) await updateAudit(a.id, p); else await createAudit(ctx.orgId, p);
      toast.success("Audit saved"); ctx.reload(); onClose();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not save audit"); }
    setSaving(false);
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle className="text-base">{a ? "Edit audit" : "Log audit"}</DialogTitle>
        <DialogDescription className="text-xs">Overall = weighted score. Fail if overall &lt; 70 or food safety &lt; 60; pass at 85+.</DialogDescription>
      </DialogHeader>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Location" className="col-span-2">
          <NativeSelect value={loc} onChange={setLoc} options={locs.map(l => ({ key: l.id, label: l.name }))} />
        </Field>
        <Field label="Audit date"><Input type="date" className="h-9 text-sm" value={date} onChange={e => setDate(e.target.value)} /></Field>
        <Field label="Type"><NativeSelect value={type} onChange={v => setType(v as AuditType)} options={TYPES} /></Field>
        <Field label="Auditor" className="col-span-2"><Input className="h-9 text-sm" value={auditor} onChange={e => setAuditor(e.target.value)} /></Field>
      </div>
      <div className="rounded-lg border p-3 space-y-2">
        {CATS.map(c => (
          <div key={c.key} className="flex items-center gap-3">
            <span className="text-xs flex-1">{c.label} <span className="text-muted-foreground">· {c.weight}</span></span>
            <Input type="number" min={0} max={100} className="h-8 w-20 text-sm text-right" value={scores[c.key]}
              onChange={e => setScores(s => ({ ...s, [c.key]: e.target.value }))} placeholder="0–100" />
          </div>
        ))}
        <div className="flex items-center justify-between border-t pt-2">
          <span className="text-xs font-semibold">Overall</span>
          <span className="flex items-center gap-2 text-sm font-bold tabular-nums">
            {overall === null ? "—" : `${overall.toFixed(1)}%`}
            {result && <StatusPill status={result} />}
          </span>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Issues found" className="col-span-2"><textarea rows={2} className={textareaCls} value={issues} onChange={e => setIssues(e.target.value)} /></Field>
        <Field label="Corrective actions" className="col-span-2"><textarea rows={2} className={textareaCls} value={actions} onChange={e => setActions(e.target.value)} /></Field>
        <Field label="Action status"><NativeSelect value={actionStatus} onChange={v => setActionStatus(v as ActionStatus)} options={ACTIONS} /></Field>
        <Field label="Follow-up / re-audit by"><Input type="date" className="h-9 text-sm" value={followUp} onChange={e => setFollowUp(e.target.value)} /></Field>
      </div>
      <DialogFooter className="gap-2">
        {a && <Button variant="outline" size="sm" className="h-8 text-xs text-destructive mr-auto" onClick={async () => {
          if (!confirm("Delete this audit record?")) return;
          await deleteAudit(a.id); ctx.reload(); onClose();
        }}>Delete</Button>}
        <Button variant="outline" size="sm" className="h-8 text-xs" onClick={onClose}>Cancel</Button>
        <Button size="sm" className="h-8 text-xs" onClick={save} disabled={saving}>{saving ? "Saving…" : "Save audit"}</Button>
      </DialogFooter>
    </>
  );
}
