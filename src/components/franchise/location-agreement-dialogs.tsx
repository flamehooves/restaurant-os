"use client";

import { useState } from "react";
import { toast } from "sonner";
import { addYears, format, parseISO } from "date-fns";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  FORMATS, LOCATION_STATUSES, createAgreement, createLocation, updateAgreement, updateLocation,
  type Agreement, type FeeStatus, type FranchiseFormat, type FranchiseLocation, type LocationStatus, type RenewalStatus,
} from "@/lib/franchise";
import { Field, NativeSelect, numOrNull, strOrNull } from "./ui";
import type { FranchiseCtx } from "./use-franchise-data";

// ─── Location ─────────────────────────────────────────────────────────────────

export function LocationDialog({ ctx, franchiseeId, location, onClose }: {
  ctx: FranchiseCtx; franchiseeId: string; location: FranchiseLocation | "new" | null; onClose: () => void;
}) {
  return (
    <Dialog open={!!location} onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        {location && <LocationForm key={location === "new" ? "new" : location.id} ctx={ctx} franchiseeId={franchiseeId}
          location={location === "new" ? null : location} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function LocationForm({ ctx, franchiseeId, location, onClose }: {
  ctx: FranchiseCtx; franchiseeId: string; location: FranchiseLocation | null; onClose: () => void;
}) {
  const fr = ctx.data.franchisees.find(x => x.id === franchiseeId);
  const [f, setF] = useState({
    name: location?.name ?? "", address: location?.address ?? "", city: location?.city ?? fr?.city ?? "",
    state: location?.state ?? fr?.state ?? "", format: (location?.format ?? "qsr") as FranchiseFormat,
    status: (location?.status ?? "planned") as LocationStatus, opened_on: location?.opened_on ?? "",
    area_sqft: location?.area_sqft != null ? String(location.area_sqft) : "", seats: location?.seats != null ? String(location.seats) : "",
    outlet_id: location?.outlet_id ?? "",
  });
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF(p => ({ ...p, [k]: v }));
  const linkedElsewhere = new Set(ctx.data.locations.filter(l => l.outlet_id && l.id !== location?.id).map(l => l.outlet_id));

  async function save() {
    if (!f.name.trim()) { toast.error("Location name is required"); return; }
    if (f.status === "open" && !f.opened_on) { toast.error("Set the opening date for an open location"); return; }
    setSaving(true);
    const p = {
      franchisee_id: franchiseeId, name: f.name.trim(), address: strOrNull(f.address), city: strOrNull(f.city), state: strOrNull(f.state),
      format: f.format, status: f.status, opened_on: f.opened_on || null, area_sqft: numOrNull(f.area_sqft), seats: numOrNull(f.seats),
      outlet_id: f.outlet_id || null,
    };
    try {
      if (location) await updateLocation(location.id, p); else await createLocation(ctx.orgId, p);
      toast.success("Location saved"); ctx.reload(); onClose();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not save location"); }
    setSaving(false);
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle className="text-base">{location ? "Edit location" : "Add location"}</DialogTitle>
        <DialogDescription className="text-xs">Link a Restos outlet to pull sales from real POS orders; otherwise the franchisee self-reports monthly sales.</DialogDescription>
      </DialogHeader>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Name *" className="sm:col-span-2"><Input className="h-9 text-sm" value={f.name} onChange={e => set("name", e.target.value)} placeholder="e.g. Pune – Baner" /></Field>
        <Field label="Address" className="sm:col-span-2"><Input className="h-9 text-sm" value={f.address} onChange={e => set("address", e.target.value)} /></Field>
        <Field label="City"><Input className="h-9 text-sm" value={f.city} onChange={e => set("city", e.target.value)} /></Field>
        <Field label="State"><Input className="h-9 text-sm" value={f.state} onChange={e => set("state", e.target.value)} /></Field>
        <Field label="Format"><NativeSelect value={f.format} onChange={v => set("format", v as FranchiseFormat)} options={FORMATS} /></Field>
        <Field label="Status"><NativeSelect value={f.status} onChange={v => set("status", v as LocationStatus)} options={LOCATION_STATUSES} /></Field>
        <Field label="Opened on"><Input type="date" className="h-9 text-sm" value={f.opened_on} onChange={e => set("opened_on", e.target.value)} /></Field>
        <Field label="Area (sq ft)"><Input type="number" min={0} className="h-9 text-sm" value={f.area_sqft} onChange={e => set("area_sqft", e.target.value)} /></Field>
        <Field label="Seats"><Input type="number" min={0} className="h-9 text-sm" value={f.seats} onChange={e => set("seats", e.target.value)} /></Field>
        <Field label="Linked Restos outlet">
          <NativeSelect value={f.outlet_id} onChange={v => set("outlet_id", v)}
            options={[{ key: "", label: "Not linked (self-reported)" },
              ...ctx.data.outlets.filter(o => !linkedElsewhere.has(o.id)).map(o => ({ key: o.id, label: `${o.name}${o.city ? ` · ${o.city}` : ""}` }))]} />
        </Field>
      </div>
      <DialogFooter>
        <Button variant="outline" size="sm" className="h-8 text-xs" onClick={onClose}>Cancel</Button>
        <Button size="sm" className="h-8 text-xs" onClick={save} disabled={saving}>{saving ? "Saving…" : "Save location"}</Button>
      </DialogFooter>
    </>
  );
}

// ─── Agreement ────────────────────────────────────────────────────────────────

const FEE_STATUSES = [{ key: "pending", label: "Pending" }, { key: "partial", label: "Partially paid" }, { key: "paid", label: "Paid" }, { key: "waived", label: "Waived" }];
const RENEWALS = [{ key: "active", label: "Active" }, { key: "renewal_due", label: "Renewal due" }, { key: "renewed", label: "Renewed" }, { key: "expired", label: "Expired" }, { key: "terminated", label: "Terminated" }];

export function AgreementDialog({ ctx, franchiseeId, agreement, onClose }: {
  ctx: FranchiseCtx; franchiseeId: string; agreement: Agreement | "new" | null; onClose: () => void;
}) {
  return (
    <Dialog open={!!agreement} onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        {agreement && <AgreementForm key={agreement === "new" ? "new" : agreement.id} ctx={ctx} franchiseeId={franchiseeId}
          agreement={agreement === "new" ? null : agreement} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function AgreementForm({ ctx, franchiseeId, agreement: a, onClose }: {
  ctx: FranchiseCtx; franchiseeId: string; agreement: Agreement | null; onClose: () => void;
}) {
  const locs = ctx.data.locations.filter(l => l.franchisee_id === franchiseeId);
  const s = (v: number | null | undefined, d = "") => (v != null ? String(v) : d);
  const [f, setF] = useState({
    agreement_number: a?.agreement_number ?? "", territory: a?.territory ?? "", location_id: a?.location_id ?? "",
    franchise_fee: s(a?.franchise_fee, "1000000"), fee_paid_amount: s(a?.fee_paid_amount, "0"),
    fee_status: (a?.fee_status ?? "pending") as FeeStatus, royalty_pct: s(a?.royalty_pct, "6"), ad_fund_pct: s(a?.ad_fund_pct, "2"),
    security_deposit: s(a?.security_deposit, "300000"), term_years: s(a?.term_years, "9"), signed_on: a?.signed_on ?? ctx.today,
    start_date: a?.start_date ?? ctx.today, expiry_date: a?.expiry_date ?? "", renewal_status: (a?.renewal_status ?? "active") as RenewalStatus,
    notes: a?.notes ?? "",
  });
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF(p => ({ ...p, [k]: v }));

  async function save() {
    setSaving(true);
    const term = Math.max(1, Number(f.term_years) || 1);
    const fee = numOrNull(f.franchise_fee) ?? 0, paid = numOrNull(f.fee_paid_amount) ?? 0;
    const feeStatus: FeeStatus = f.fee_status === "waived" ? "waived" : paid >= fee && fee > 0 ? "paid" : paid > 0 ? "partial" : f.fee_status;
    const p = {
      franchisee_id: franchiseeId, agreement_number: strOrNull(f.agreement_number), territory: strOrNull(f.territory),
      location_id: f.location_id || null, franchise_fee: fee, fee_paid_amount: paid, fee_status: feeStatus,
      royalty_pct: numOrNull(f.royalty_pct) ?? 0, ad_fund_pct: numOrNull(f.ad_fund_pct) ?? 0,
      security_deposit: numOrNull(f.security_deposit) ?? 0, term_years: term, signed_on: f.signed_on || null,
      start_date: f.start_date || null,
      expiry_date: f.expiry_date || (f.start_date ? format(addYears(parseISO(f.start_date), term), "yyyy-MM-dd") : null),
      renewal_status: f.renewal_status, notes: strOrNull(f.notes),
    };
    try {
      if (a) await updateAgreement(a.id, p); else await createAgreement(ctx.orgId, p);
      toast.success("Agreement saved"); ctx.reload(); onClose();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not save agreement"); }
    setSaving(false);
  }

  const num = (k: keyof typeof f, label: string, step = "1") => (
    <Field label={label}><Input type="number" min={0} step={step} className="h-9 text-sm" value={String(f[k])} onChange={e => set(k, e.target.value as never)} /></Field>
  );

  return (
    <>
      <DialogHeader>
        <DialogTitle className="text-base">{a ? "Edit agreement" : "New agreement"}</DialogTitle>
        <DialogDescription className="text-xs">Royalty and ad-fund % drive monthly royalty statements. Expiry defaults to start + term.</DialogDescription>
      </DialogHeader>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <Field label="Agreement no."><Input className="h-9 text-sm" value={f.agreement_number} onChange={e => set("agreement_number", e.target.value)} /></Field>
        <Field label="Applies to location" className="sm:col-span-2">
          <NativeSelect value={f.location_id} onChange={v => set("location_id", v)}
            options={[{ key: "", label: "All locations of this franchisee" }, ...locs.map(l => ({ key: l.id, label: l.name }))]} />
        </Field>
        <Field label="Territory" className="col-span-2 sm:col-span-3"><Input className="h-9 text-sm" value={f.territory} onChange={e => set("territory", e.target.value)} /></Field>
        {num("franchise_fee", "Franchise fee (₹)")}
        {num("fee_paid_amount", "Fee paid (₹)")}
        <Field label="Fee status"><NativeSelect value={f.fee_status} onChange={v => set("fee_status", v as FeeStatus)} options={FEE_STATUSES} /></Field>
        {num("royalty_pct", "Royalty % of gross", "0.1")}
        {num("ad_fund_pct", "Ad / marketing fund %", "0.1")}
        {num("security_deposit", "Security deposit (₹)")}
        {num("term_years", "Term (years)")}
        <Field label="Signed on"><Input type="date" className="h-9 text-sm" value={f.signed_on} onChange={e => set("signed_on", e.target.value)} /></Field>
        <Field label="Start date"><Input type="date" className="h-9 text-sm" value={f.start_date} onChange={e => set("start_date", e.target.value)} /></Field>
        <Field label="Expiry date"><Input type="date" className="h-9 text-sm" value={f.expiry_date} onChange={e => set("expiry_date", e.target.value)} /></Field>
        <Field label="Renewal status"><NativeSelect value={f.renewal_status} onChange={v => set("renewal_status", v as RenewalStatus)} options={RENEWALS} /></Field>
        <Field label="Notes" className="col-span-2"><Input className="h-9 text-sm" value={f.notes} onChange={e => set("notes", e.target.value)} /></Field>
      </div>
      <DialogFooter>
        <Button variant="outline" size="sm" className="h-8 text-xs" onClick={onClose}>Cancel</Button>
        <Button size="sm" className="h-8 text-xs" onClick={save} disabled={saving}>{saving ? "Saving…" : "Save agreement"}</Button>
      </DialogFooter>
    </>
  );
}
