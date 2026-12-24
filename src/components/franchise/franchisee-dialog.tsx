"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { addYears, format, parseISO } from "date-fns";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  FORMATS, ONBOARDING_TEMPLATE, addLeadActivity, createAgreement, createFranchisee, createLocation, updateFranchisee, updateLead,
  type Franchisee, type FranchiseeStatus, type FranchiseFormat, type Lead,
} from "@/lib/franchise";
import { Field, NativeSelect, numOrNull, strOrNull, textareaCls } from "./ui";
import type { FranchiseCtx } from "./use-franchise-data";

const STATUSES = [
  { key: "onboarding", label: "Onboarding" }, { key: "active", label: "Active" },
  { key: "suspended", label: "Suspended" }, { key: "terminated", label: "Terminated" },
];

export function FranchiseeDialog({ ctx, open, franchisee, fromLead, onClose }: {
  ctx: FranchiseCtx; open: boolean; franchisee: Franchisee | null; fromLead?: Lead | null; onClose: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        {open && <FranchiseeForm key={franchisee?.id ?? fromLead?.id ?? "new"} ctx={ctx} franchisee={franchisee} fromLead={fromLead ?? null} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function FranchiseeForm({ ctx, franchisee, fromLead, onClose }: {
  ctx: FranchiseCtx; franchisee: Franchisee | null; fromLead: Lead | null; onClose: () => void;
}) {
  const router = useRouter();
  const isNew = !franchisee;
  const [f, setF] = useState(() => ({
    legal_name: franchisee?.legal_name ?? "",
    contact_name: franchisee?.contact_name ?? fromLead?.name ?? "",
    phone: franchisee?.phone ?? fromLead?.phone ?? "",
    email: franchisee?.email ?? fromLead?.email ?? "",
    city: franchisee?.city ?? fromLead?.city ?? "",
    state: franchisee?.state ?? fromLead?.state ?? "",
    gstin: franchisee?.gstin ?? "",
    status: (franchisee?.status ?? "onboarding") as FranchiseeStatus,
    target_opening_date: franchisee?.target_opening_date ?? "",
    notes: franchisee?.notes ?? "",
    // first location + agreement (create only)
    loc_name: fromLead?.preferred_territory ?? "",
    loc_format: (fromLead?.format ?? "qsr") as FranchiseFormat,
    loc_address: "",
    territory: fromLead?.preferred_territory ?? "",
    franchise_fee: "1000000", royalty_pct: "6", ad_fund_pct: "2", security_deposit: "300000", term_years: "9",
    start_date: ctx.today,
  }));
  const [addLoc, setAddLoc] = useState(true);
  const [addAgr, setAddAgr] = useState(true);
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF(p => ({ ...p, [k]: v }));

  async function save() {
    if (!f.legal_name.trim() || !f.contact_name.trim()) { toast.error("Legal name and contact name are required"); return; }
    if (isNew && addLoc && !f.loc_name.trim()) { toast.error("Give the first location a name, or untick it"); return; }
    setSaving(true);
    const base = {
      legal_name: f.legal_name.trim(), contact_name: f.contact_name.trim(), phone: strOrNull(f.phone), email: strOrNull(f.email),
      city: strOrNull(f.city), state: strOrNull(f.state), gstin: strOrNull(f.gstin)?.toUpperCase() ?? null, status: f.status,
      target_opening_date: f.target_opening_date || null, notes: strOrNull(f.notes),
    };
    try {
      if (!isNew) {
        await updateFranchisee(franchisee.id, base);
        toast.success("Franchisee updated");
        ctx.reload(); onClose();
      } else {
        const fr = await createFranchisee(ctx.orgId, { ...base, lead_id: fromLead?.id ?? null });
        let locationId: string | null = null;
        if (addLoc) {
          const loc = await createLocation(ctx.orgId, {
            franchisee_id: fr.id, name: f.loc_name.trim(), format: f.loc_format, address: strOrNull(f.loc_address),
            city: base.city, state: base.state, status: "planned",
          });
          locationId = loc.id;
        }
        if (addAgr) {
          const term = Math.max(1, Number(f.term_years) || 9);
          await createAgreement(ctx.orgId, {
            franchisee_id: fr.id, location_id: locationId, territory: strOrNull(f.territory),
            franchise_fee: numOrNull(f.franchise_fee) ?? 0, royalty_pct: numOrNull(f.royalty_pct) ?? 0,
            ad_fund_pct: numOrNull(f.ad_fund_pct) ?? 0, security_deposit: numOrNull(f.security_deposit) ?? 0, term_years: term,
            signed_on: ctx.today, start_date: f.start_date || ctx.today,
            expiry_date: format(addYears(parseISO(f.start_date || ctx.today), term), "yyyy-MM-dd"),
            agreement_number: `FA-${ctx.today.slice(0, 4)}-${String(ctx.data.agreements.length + 101)}`,
          });
        }
        if (fromLead) {
          await updateLead(fromLead.id, { stage: "onboarding", franchisee_id: fr.id, stage_changed_at: new Date().toISOString() });
          await addLeadActivity(ctx.orgId, fromLead.id, "stage_change", `Converted to franchisee “${fr.legal_name}” — onboarding started`, ctx.staffName);
        }
        toast.success("Franchisee created with onboarding checklist");
        ctx.reload(); onClose();
        router.push(`/franchise/${fr.id}`);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save franchisee");
    }
    setSaving(false);
  }

  const inp = (k: keyof typeof f, props: React.ComponentProps<typeof Input> = {}) => (
    <Input className="h-9 text-sm" value={String(f[k])} onChange={e => set(k, e.target.value as never)} {...props} />
  );

  return (
    <>
      <DialogHeader>
        <DialogTitle className="text-base">{isNew ? (fromLead ? `Convert ${fromLead.name}` : "New franchisee") : "Edit franchisee"}</DialogTitle>
        <DialogDescription className="text-xs">
          {isNew ? `Creates the partner entity and seeds a ${ONBOARDING_TEMPLATE.length}-step onboarding checklist due-dated back from the target opening.` : "Partner entity and contact details."}
        </DialogDescription>
      </DialogHeader>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Legal entity name *">{inp("legal_name", { placeholder: "e.g. Sharma Foods Pvt Ltd", autoFocus: true })}</Field>
        <Field label="Primary contact *">{inp("contact_name")}</Field>
        <Field label="Phone">{inp("phone")}</Field>
        <Field label="Email">{inp("email", { type: "email" })}</Field>
        <Field label="City">{inp("city")}</Field>
        <Field label="State">{inp("state")}</Field>
        <Field label="GSTIN">{inp("gstin", { placeholder: "15-character GSTIN" })}</Field>
        <Field label="Status"><NativeSelect value={f.status} onChange={v => set("status", v as FranchiseeStatus)} options={STATUSES} /></Field>
        <Field label="Target opening date">{inp("target_opening_date", { type: "date" })}</Field>
        <Field label="Notes" className="sm:col-span-2"><textarea rows={2} className={textareaCls} value={f.notes} onChange={e => set("notes", e.target.value)} /></Field>
      </div>

      {isNew && (
        <>
          <label className="flex items-center gap-2 text-xs font-semibold pt-1"><input type="checkbox" checked={addLoc} onChange={e => setAddLoc(e.target.checked)} /> Add first location</label>
          {addLoc && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-lg border p-3">
              <Field label="Location name">{inp("loc_name", { placeholder: "e.g. Pune – Baner" })}</Field>
              <Field label="Format"><NativeSelect value={f.loc_format} onChange={v => set("loc_format", v as FranchiseFormat)} options={FORMATS} /></Field>
              <Field label="Address" className="sm:col-span-2">{inp("loc_address")}</Field>
            </div>
          )}
          <label className="flex items-center gap-2 text-xs font-semibold"><input type="checkbox" checked={addAgr} onChange={e => setAddAgr(e.target.checked)} /> Record franchise agreement</label>
          {addAgr && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 rounded-lg border p-3">
              <Field label="Territory" className="col-span-2 sm:col-span-3">{inp("territory", { placeholder: "e.g. Baner & Balewadi, 3 km radius" })}</Field>
              <Field label="Franchise fee (₹)">{inp("franchise_fee", { type: "number", min: 0 })}</Field>
              <Field label="Royalty % of sales">{inp("royalty_pct", { type: "number", step: "0.1", min: 0 })}</Field>
              <Field label="Ad fund %">{inp("ad_fund_pct", { type: "number", step: "0.1", min: 0 })}</Field>
              <Field label="Security deposit (₹)">{inp("security_deposit", { type: "number", min: 0 })}</Field>
              <Field label="Term (years)">{inp("term_years", { type: "number", min: 1 })}</Field>
              <Field label="Start date">{inp("start_date", { type: "date" })}</Field>
            </div>
          )}
        </>
      )}
      <DialogFooter>
        <Button variant="outline" size="sm" className="h-8 text-xs" onClick={onClose}>Cancel</Button>
        <Button size="sm" className="h-8 text-xs" onClick={save} disabled={saving}>{saving ? "Saving…" : isNew ? "Create franchisee" : "Save changes"}</Button>
      </DialogFooter>
    </>
  );
}
