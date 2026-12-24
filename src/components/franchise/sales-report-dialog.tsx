"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { deleteSalesReport, monthLabel, saveSalesReport } from "@/lib/franchise";
import { Field, NativeSelect } from "./ui";
import { monthsBack } from "./metrics";
import type { FranchiseCtx } from "./use-franchise-data";

export interface SalesDraft { location_id: string; period_month: string }

export function SalesReportDialog({ ctx, draft, onClose }: { ctx: FranchiseCtx; draft: SalesDraft | null; onClose: () => void }) {
  return (
    <Dialog open={!!draft} onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-md">
        {draft && <SalesForm key={`${draft.location_id}|${draft.period_month}`} ctx={ctx} draft={draft} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function SalesForm({ ctx, draft, onClose }: { ctx: FranchiseCtx; draft: SalesDraft; onClose: () => void }) {
  const { data } = ctx;
  const selfReported = data.locations.filter(l => !l.outlet_id && l.status !== "planned");
  const [loc, setLoc] = useState(draft.location_id || selfReported[0]?.id || "");
  const [month, setMonth] = useState(draft.period_month);
  const existing = data.reports.find(r => r.location_id === loc && r.period_month === month);
  const [gross, setGross] = useState(existing ? String(existing.gross_sales) : "");
  const [orders, setOrders] = useState(existing ? String(existing.orders_count) : "");
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [saving, setSaving] = useState(false);
  const linked = data.locations.find(l => l.id === loc)?.outlet_id;

  // Switching location/month loads that month's existing report into the form
  function pick(nextLoc: string, nextMonth: string) {
    setLoc(nextLoc); setMonth(nextMonth);
    const r = data.reports.find(x => x.location_id === nextLoc && x.period_month === nextMonth);
    setGross(r ? String(r.gross_sales) : ""); setOrders(r ? String(r.orders_count) : ""); setNotes(r?.notes ?? "");
  }

  async function save() {
    if (!loc) { toast.error("Pick a location"); return; }
    const g = Number(gross);
    if (!(g >= 0) || gross.trim() === "") { toast.error("Enter gross sales"); return; }
    setSaving(true);
    try {
      await saveSalesReport(ctx.orgId, { location_id: loc, period_month: month, gross_sales: g, orders_count: Number(orders) || 0, notes: notes.trim() || null });
      toast.success("Sales report saved"); ctx.reload(); onClose();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not save report"); }
    setSaving(false);
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle className="text-base">Monthly sales report</DialogTitle>
        <DialogDescription className="text-xs">Self-reported gross sales (excl. GST) used for royalty statements. POS-linked locations report automatically.</DialogDescription>
      </DialogHeader>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Location" className="col-span-2">
          <NativeSelect value={loc} onChange={v => pick(v, month)} options={data.locations.filter(l => l.status !== "planned").map(l => ({ key: l.id, label: `${l.name}${l.outlet_id ? " (POS linked)" : ""}` }))} />
        </Field>
        <Field label="Month" className="col-span-2">
          <NativeSelect value={month} onChange={v => pick(loc, v)} options={monthsBack(ctx.today, 12).reverse().map(m => ({ key: m, label: monthLabel(m) }))} />
        </Field>
        <Field label="Gross sales (₹)"><Input type="number" min={0} className="h-9 text-sm" value={gross} onChange={e => setGross(e.target.value)} autoFocus /></Field>
        <Field label="Orders / bills"><Input type="number" min={0} className="h-9 text-sm" value={orders} onChange={e => setOrders(e.target.value)} /></Field>
        <Field label="Notes" className="col-span-2"><Input className="h-9 text-sm" value={notes} onChange={e => setNotes(e.target.value)} placeholder="e.g. includes Swiggy/Zomato net of commission" /></Field>
      </div>
      {linked && <p className="text-[12px] text-amber-600 dark:text-amber-400">This location is POS-linked; POS sales override a manual report for months with orders.</p>}
      <DialogFooter className="gap-2">
        {existing && (
          <Button variant="outline" size="sm" className="h-8 text-xs text-destructive mr-auto" onClick={async () => {
            if (!confirm("Delete this sales report?")) return;
            await deleteSalesReport(existing.id); ctx.reload(); onClose();
          }}>Delete</Button>
        )}
        <Button variant="outline" size="sm" className="h-8 text-xs" onClick={onClose}>Cancel</Button>
        <Button size="sm" className="h-8 text-xs" onClick={save} disabled={saving}>{existing ? "Update" : "Save report"}</Button>
      </DialogFooter>
    </>
  );
}
