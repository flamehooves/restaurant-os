"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Sparkles } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ALL_STAGES, FORMATS, SOURCES, createLead, updateLead, addLeadActivity, suggestLeadScore,
  type Lead, type LeadStage, type FranchiseFormat, type LeadSource,
} from "@/lib/franchise";
import { Field, NativeSelect, numOrNull, strOrNull, textareaCls } from "./ui";
import type { FranchiseCtx } from "./use-franchise-data";

type Form = {
  name: string; phone: string; email: string; city: string; state: string; preferred_territory: string;
  investment_capacity: string; format: FranchiseFormat; experience: string; source: LeadSource; score: string;
  stage: LeadStage; owner_name: string; notes: string;
};

function toForm(l: Lead | null, staffName: string): Form {
  return {
    name: l?.name ?? "", phone: l?.phone ?? "", email: l?.email ?? "", city: l?.city ?? "", state: l?.state ?? "",
    preferred_territory: l?.preferred_territory ?? "",
    investment_capacity: l?.investment_capacity != null ? String(l.investment_capacity) : "",
    format: l?.format ?? "qsr", experience: l?.experience ?? "", source: l?.source ?? "website",
    score: l?.score != null ? String(l.score) : "", stage: l?.stage ?? "enquiry", owner_name: l?.owner_name ?? staffName,
    notes: l?.notes ?? "",
  };
}

export function LeadDialog({ ctx, open, lead, onClose }: {
  ctx: FranchiseCtx; open: boolean; lead: Lead | null; onClose: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        {open && <LeadForm key={lead?.id ?? "new"} ctx={ctx} lead={lead} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function LeadForm({ ctx, lead, onClose }: { ctx: FranchiseCtx; lead: Lead | null; onClose: () => void }) {
  const [f, setF] = useState<Form>(() => toForm(lead, ctx.staffName));
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF(p => ({ ...p, [k]: v }));

  const autoScore = () => {
    const s = suggestLeadScore({
      investment_capacity: numOrNull(f.investment_capacity), format: f.format, experience: f.experience, source: f.source,
    });
    set("score", String(s));
  };

  async function save() {
    if (!f.name.trim()) { toast.error("Name is required"); return; }
    if (!f.phone.trim() && !f.email.trim()) { toast.error("Add a phone number or email"); return; }
    setSaving(true);
    const inv = numOrNull(f.investment_capacity);
    const payload = {
      name: f.name.trim(), phone: strOrNull(f.phone), email: strOrNull(f.email), city: strOrNull(f.city),
      state: strOrNull(f.state), preferred_territory: strOrNull(f.preferred_territory), investment_capacity: inv,
      format: f.format, experience: strOrNull(f.experience), source: f.source,
      score: f.score.trim() ? Math.max(0, Math.min(100, Number(f.score))) : suggestLeadScore({ investment_capacity: inv, format: f.format, experience: f.experience, source: f.source }),
      stage: f.stage, owner_name: strOrNull(f.owner_name), notes: strOrNull(f.notes),
    };
    try {
      if (lead) {
        await updateLead(lead.id, { ...payload, ...(payload.stage !== lead.stage ? { stage_changed_at: new Date().toISOString() } : {}) });
        if (payload.stage !== lead.stage) {
          await addLeadActivity(ctx.orgId, lead.id, "stage_change", `Stage set to ${ALL_STAGES.find(s => s.key === payload.stage)?.label}`, ctx.staffName);
        }
        toast.success("Lead updated");
      } else {
        const created = await createLead(ctx.orgId, payload);
        await addLeadActivity(ctx.orgId, created.id, "note", `Lead created (${SOURCES.find(s => s.key === f.source)?.label})`, ctx.staffName);
        toast.success("Lead added to pipeline");
      }
      ctx.reload();
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save lead");
    }
    setSaving(false);
  }

  const fmtMin = FORMATS.find(x => x.key === f.format)!.minInvestment;
  const inv = numOrNull(f.investment_capacity);

  return (
    <>
      <DialogHeader>
        <DialogTitle className="text-base">{lead ? "Edit lead" : "New franchise enquiry"}</DialogTitle>
        <DialogDescription className="text-xs">Capture the prospect’s profile. Score is auto-suggested if left blank.</DialogDescription>
      </DialogHeader>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Full name *"><Input className="h-9 text-sm" value={f.name} onChange={e => set("name", e.target.value)} autoFocus={!lead} /></Field>
        <Field label="Phone"><Input className="h-9 text-sm" value={f.phone} onChange={e => set("phone", e.target.value)} placeholder="98xxxxxxxx" /></Field>
        <Field label="Email"><Input className="h-9 text-sm" type="email" value={f.email} onChange={e => set("email", e.target.value)} /></Field>
        <Field label="Source"><NativeSelect value={f.source} onChange={v => set("source", v as LeadSource)} options={SOURCES} /></Field>
        <Field label="City"><Input className="h-9 text-sm" value={f.city} onChange={e => set("city", e.target.value)} /></Field>
        <Field label="State"><Input className="h-9 text-sm" value={f.state} onChange={e => set("state", e.target.value)} /></Field>
        <Field label="Preferred territory" className="sm:col-span-2">
          <Input className="h-9 text-sm" value={f.preferred_territory} onChange={e => set("preferred_territory", e.target.value)} placeholder="e.g. Pune – Baner / Balewadi" />
        </Field>
        <Field label="Format interested in"><NativeSelect value={f.format} onChange={v => set("format", v as FranchiseFormat)} options={FORMATS} /></Field>
        <Field label="Investment capacity (₹)">
          <Input className="h-9 text-sm" type="number" min={0} value={f.investment_capacity} onChange={e => set("investment_capacity", e.target.value)} placeholder="e.g. 4000000" />
          <p className={inv !== null && inv < fmtMin ? "text-[11px] text-amber-600 dark:text-amber-400" : "text-[11px] text-muted-foreground"}>
            Typical minimum for this format: ₹{(fmtMin / 1e5).toFixed(0)} L
          </p>
        </Field>
        <Field label="Experience" className="sm:col-span-2">
          <textarea rows={2} className={textareaCls} value={f.experience} onChange={e => set("experience", e.target.value)} placeholder="F&B / retail / business background" />
        </Field>
        <Field label="Stage"><NativeSelect value={f.stage} onChange={v => set("stage", v as LeadStage)} options={ALL_STAGES} /></Field>
        <Field label="Score (0–100)">
          <div className="flex gap-1.5">
            <Input className="h-9 text-sm" type="number" min={0} max={100} value={f.score} onChange={e => set("score", e.target.value)} placeholder="auto" />
            <Button type="button" variant="outline" size="sm" className="h-9 px-2.5 text-xs gap-1" onClick={autoScore}><Sparkles className="size-3" /> Suggest</Button>
          </div>
        </Field>
        <Field label="Lead owner"><Input className="h-9 text-sm" value={f.owner_name} onChange={e => set("owner_name", e.target.value)} /></Field>
        <Field label="Notes" className="sm:col-span-2">
          <textarea rows={2} className={textareaCls} value={f.notes} onChange={e => set("notes", e.target.value)} />
        </Field>
      </div>
      <DialogFooter>
        <Button variant="outline" size="sm" className="h-8 text-xs" onClick={onClose}>Cancel</Button>
        <Button size="sm" className="h-8 text-xs" onClick={save} disabled={saving}>{saving ? "Saving…" : lead ? "Save changes" : "Add lead"}</Button>
      </DialogFooter>
    </>
  );
}
