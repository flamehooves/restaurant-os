"use client";

import { useState } from "react";
import { toast } from "sonner";
import { MoreHorizontal, Receipt } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import {
  deleteInvoice, fmtDate, inr, inrCompact, invoiceOutstanding, invoiceStatus, monthLabel, updateInvoice, type RoyaltyInvoice,
} from "@/lib/franchise";
import { Field, StatusPill } from "./ui";
import { franchiseeName, locationName } from "./metrics";
import type { FranchiseCtx } from "./use-franchise-data";

export function InvoiceTable({ ctx, invoices, showFranchisee = true }: { ctx: FranchiseCtx; invoices: RoyaltyInvoice[]; showFranchisee?: boolean }) {
  const { data, today } = ctx;
  const [paying, setPaying] = useState<RoyaltyInvoice | null>(null);
  const [viewing, setViewing] = useState<RoyaltyInvoice | null>(null);

  async function patch(inv: RoyaltyInvoice, p: Partial<RoyaltyInvoice>, msg: string) {
    try { await updateInvoice(inv.id, p); toast.success(msg); ctx.reload(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Could not update invoice"); }
  }

  if (!invoices.length) {
    return <p className="text-xs text-muted-foreground text-center py-8">No invoices match. Generate statements for a month with reported sales.</p>;
  }

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full text-xs min-w-[860px]">
          <thead>
            <tr className="border-b text-muted-foreground">
              <th className="text-left font-medium px-3 py-2">Invoice</th>
              <th className="text-left font-medium px-2 py-2">Period</th>
              <th className="text-left font-medium px-2 py-2">Location{showFranchisee && " / partner"}</th>
              <th className="text-right font-medium px-2 py-2">Gross sales</th>
              <th className="text-right font-medium px-2 py-2">Royalty</th>
              <th className="text-right font-medium px-2 py-2">Ad fund</th>
              <th className="text-right font-medium px-2 py-2">Total (incl. GST)</th>
              <th className="text-left font-medium px-2 py-2">Due</th>
              <th className="text-left font-medium px-2 py-2">Status</th>
              <th className="px-2 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y">
            {invoices.map(inv => {
              const st = invoiceStatus(inv, today);
              const out = invoiceOutstanding(inv);
              return (
                <tr key={inv.id} className="hover:bg-muted/30">
                  <td className="px-3 py-2"><button className="font-medium hover:underline" onClick={() => setViewing(inv)}>{inv.invoice_number}</button></td>
                  <td className="px-2 py-2">{monthLabel(inv.period_month)}</td>
                  <td className="px-2 py-2 max-w-[220px]">
                    <p className="truncate">{locationName(data, inv.location_id)}</p>
                    {showFranchisee && <p className="text-[11px] text-muted-foreground truncate">{franchiseeName(data, inv.franchisee_id)}</p>}
                  </td>
                  <td className="px-2 py-2 text-right tabular-nums">{inrCompact(inv.gross_sales)}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{inr(inv.royalty_amount)}<span className="text-[11px] text-muted-foreground"> @{inv.royalty_pct}%</span></td>
                  <td className="px-2 py-2 text-right tabular-nums">{inr(inv.ad_fund_amount)}<span className="text-[11px] text-muted-foreground"> @{inv.ad_fund_pct}%</span></td>
                  <td className="px-2 py-2 text-right tabular-nums font-semibold">
                    {inr(inv.total_amount)}
                    {inv.paid_amount > 0 && out > 0 && <p className="text-[11px] font-normal text-amber-600 dark:text-amber-400">{inr(out)} due</p>}
                  </td>
                  <td className={cn("px-2 py-2", st === "overdue" && "text-red-600 dark:text-red-400")}>{fmtDate(inv.due_date)}</td>
                  <td className="px-2 py-2"><StatusPill status={st} /></td>
                  <td className="px-2 py-2 text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button aria-label="Invoice actions" className="size-6 rounded flex items-center justify-center text-muted-foreground hover:bg-muted"><MoreHorizontal className="size-4" /></button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem className="text-xs" onSelect={() => setViewing(inv)}>View statement</DropdownMenuItem>
                        {inv.status === "draft" && <DropdownMenuItem className="text-xs" onSelect={() => patch(inv, { status: "sent", issued_on: today }, "Marked as sent")}>Mark as sent</DropdownMenuItem>}
                        {["sent", "overdue", "draft"].includes(inv.status) && <DropdownMenuItem className="text-xs" onSelect={() => setPaying(inv)}>Record payment…</DropdownMenuItem>}
                        {["sent", "overdue"].includes(inv.status) && <DropdownMenuItem className="text-xs" onSelect={() => patch(inv, { status: "paid", paid_amount: inv.total_amount, paid_on: today }, "Marked paid in full")}>Mark paid in full</DropdownMenuItem>}
                        {inv.status === "sent" && st === "overdue" && <DropdownMenuItem className="text-xs" onSelect={() => patch(inv, { status: "overdue" }, "Flagged overdue")}>Flag as overdue</DropdownMenuItem>}
                        <DropdownMenuSeparator />
                        {inv.status !== "void" && inv.status !== "paid" && <DropdownMenuItem className="text-xs" onSelect={() => patch(inv, { status: "void" }, "Invoice voided")}>Void</DropdownMenuItem>}
                        {(inv.status === "draft" || inv.status === "void") && (
                          <DropdownMenuItem className="text-xs text-destructive" onSelect={async () => {
                            if (!confirm(`Delete ${inv.invoice_number}? This cannot be undone.`)) return;
                            try { await deleteInvoice(inv.id); ctx.reload(); } catch (e) { toast.error(e instanceof Error ? e.message : "Delete failed"); }
                          }}>Delete</DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <PaymentDialog ctx={ctx} invoice={paying} onClose={() => setPaying(null)} />
      <StatementDialog ctx={ctx} invoice={viewing} onClose={() => setViewing(null)} />
    </>
  );
}

function PaymentDialog({ ctx, invoice, onClose }: { ctx: FranchiseCtx; invoice: RoyaltyInvoice | null; onClose: () => void }) {
  return (
    <Dialog open={!!invoice} onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-sm">
        {invoice && <PaymentForm key={invoice.id} ctx={ctx} invoice={invoice} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function PaymentForm({ ctx, invoice, onClose }: { ctx: FranchiseCtx; invoice: RoyaltyInvoice; onClose: () => void }) {
  const remaining = Math.max(0, invoice.total_amount - invoice.paid_amount);
  const [amt, setAmt] = useState(String(remaining));
  const [date, setDate] = useState(ctx.today);
  const [saving, setSaving] = useState(false);
  async function save() {
    const a = Number(amt);
    if (!(a > 0)) { toast.error("Enter an amount"); return; }
    setSaving(true);
    const paid = Math.round((invoice.paid_amount + a) * 100) / 100;
    try {
      await updateInvoice(invoice.id, {
        paid_amount: paid, paid_on: date,
        status: paid >= invoice.total_amount - 0.5 ? "paid" : invoice.status === "draft" ? "sent" : invoice.status,
        issued_on: invoice.issued_on ?? ctx.today,
      });
      toast.success("Payment recorded"); ctx.reload(); onClose();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not record payment"); }
    setSaving(false);
  }
  return (
    <>
      <DialogHeader>
        <DialogTitle className="text-base">Record payment</DialogTitle>
        <DialogDescription className="text-xs">{invoice.invoice_number} · {inr(remaining)} outstanding</DialogDescription>
      </DialogHeader>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Amount (₹)"><Input type="number" min={0} className="h-9 text-sm" value={amt} onChange={e => setAmt(e.target.value)} /></Field>
        <Field label="Received on"><Input type="date" className="h-9 text-sm" value={date} onChange={e => setDate(e.target.value)} /></Field>
      </div>
      <DialogFooter>
        <Button variant="outline" size="sm" className="h-8 text-xs" onClick={onClose}>Cancel</Button>
        <Button size="sm" className="h-8 text-xs" onClick={save} disabled={saving}>Save</Button>
      </DialogFooter>
    </>
  );
}

function StatementDialog({ ctx, invoice: inv, onClose }: { ctx: FranchiseCtx; invoice: RoyaltyInvoice | null; onClose: () => void }) {
  const fr = inv ? ctx.data.franchisees.find(f => f.id === inv.franchisee_id) : undefined;
  return (
    <Dialog open={!!inv} onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-md">
        {inv && (
          <>
            <DialogHeader>
              <DialogTitle className="text-base flex items-center gap-2"><Receipt className="size-4" /> Royalty statement</DialogTitle>
              <DialogDescription className="text-xs">{inv.invoice_number} · {monthLabel(inv.period_month)}</DialogDescription>
            </DialogHeader>
            <div className="text-xs space-y-3">
              <div>
                <p className="font-semibold">{fr?.legal_name ?? "—"}</p>
                <p className="text-muted-foreground">{locationName(ctx.data, inv.location_id)}{fr?.gstin ? ` · GSTIN ${fr.gstin}` : ""}</p>
              </div>
              <table className="w-full">
                <tbody className="divide-y">
                  <tr><td className="py-1.5">Gross sales reported</td><td className="py-1.5 text-right tabular-nums">{inr(inv.gross_sales)}</td></tr>
                  <tr><td className="py-1.5">Royalty @ {inv.royalty_pct}%</td><td className="py-1.5 text-right tabular-nums">{inr(inv.royalty_amount)}</td></tr>
                  <tr><td className="py-1.5">Marketing / ad fund @ {inv.ad_fund_pct}%</td><td className="py-1.5 text-right tabular-nums">{inr(inv.ad_fund_amount)}</td></tr>
                  <tr><td className="py-1.5">GST @ {inv.gst_pct}%</td><td className="py-1.5 text-right tabular-nums">{inr(inv.gst_amount)}</td></tr>
                  <tr className="font-semibold"><td className="py-1.5">Total payable</td><td className="py-1.5 text-right tabular-nums">{inr(inv.total_amount)}</td></tr>
                  <tr><td className="py-1.5">Paid{inv.paid_on ? ` (${fmtDate(inv.paid_on)})` : ""}</td><td className="py-1.5 text-right tabular-nums">{inr(inv.paid_amount)}</td></tr>
                </tbody>
              </table>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Issued {fmtDate(inv.issued_on)} · due {fmtDate(inv.due_date)}</span>
                <StatusPill status={invoiceStatus(inv, ctx.today)} />
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
