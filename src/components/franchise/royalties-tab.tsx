"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { FileText, Plus, Wallet, Receipt, AlertCircle, CheckCircle2, Table2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  generateRoyaltyInvoices, inrCompact, invoiceOutstanding, invoiceStatus, monthLabel, type InvoiceStatus,
} from "@/lib/franchise";
import { EmptyState, KpiTile, NativeSelect, Panel, Pills, SearchBox } from "./ui";
import { InvoiceTable } from "./invoice-table";
import { SalesReportDialog, type SalesDraft } from "./sales-report-dialog";
import { currentMonth, franchiseeName, lastMonth, locationName, monthsBack, salesFor } from "./metrics";
import type { FranchiseCtx } from "./use-franchise-data";

type StatusFilter = "all" | InvoiceStatus;

export function RoyaltiesTab({ ctx }: { ctx: FranchiseCtx }) {
  const { data, today } = ctx;
  const [genMonth, setGenMonth] = useState(() => lastMonth(today));
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [period, setPeriod] = useState("all");
  const [draft, setDraft] = useState<SalesDraft | null>(null);
  const months = useMemo(() => monthsBack(today, 6), [today]);
  const pastMonths = useMemo(() => monthsBack(today, 13).slice(0, 12).reverse(), [today]);

  const withStatus = useMemo(() => data.invoices.map(i => ({ i, st: invoiceStatus(i, today) })), [data.invoices, today]);
  const filtered = withStatus.filter(({ i, st }) => {
    const s = q.trim().toLowerCase();
    return (status === "all" || st === status) && (period === "all" || i.period_month === period) &&
      (!s || [i.invoice_number, locationName(data, i.location_id), franchiseeName(data, i.franchisee_id)].some(v => v.toLowerCase().includes(s)));
  }).map(x => x.i);

  const live = data.invoices.filter(i => i.status !== "void" && i.status !== "draft");
  const billed = live.reduce((a, i) => a + i.total_amount, 0);
  const collected = live.reduce((a, i) => a + Math.min(i.paid_amount, i.total_amount), 0);
  const outstanding = live.reduce((a, i) => a + invoiceOutstanding(i), 0);
  const overdue = withStatus.filter(x => x.st === "overdue");
  const overdueAmt = overdue.reduce((a, x) => a + invoiceOutstanding(x.i), 0);
  const drafts = data.invoices.filter(i => i.status === "draft").length;

  const eligible = data.locations.filter(l => salesFor(data, l.id, genMonth) && !data.invoices.some(i => i.location_id === l.id && i.period_month === genMonth));
  const reportable = data.locations.filter(l => l.status !== "planned");

  async function generate() {
    if (genMonth === currentMonth(today) && !confirm("This month isn't over yet — statements will use month-to-date sales. Continue?")) return;
    setBusy(true);
    try {
      const n = await generateRoyaltyInvoices(ctx.orgId, data, genMonth, today);
      if (n) toast.success(`${n} draft statement${n > 1 ? "s" : ""} created for ${monthLabel(genMonth)}`);
      else toast.info(`Nothing to generate for ${monthLabel(genMonth)} — every location with sales and an agreement is already invoiced`);
      ctx.reload();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not generate invoices"); }
    setBusy(false);
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiTile label="Billed (issued)" icon={Receipt} value={inrCompact(billed)} sub={`${live.length} invoices · ${drafts} drafts pending`} />
        <KpiTile label="Collected" icon={CheckCircle2} value={inrCompact(collected)} tone="good"
          sub={billed ? `${Math.round((collected / billed) * 100)}% collection rate` : "—"} />
        <KpiTile label="Outstanding" icon={Wallet} value={inrCompact(outstanding)} tone={outstanding ? "warn" : undefined} sub="Sent, not yet paid" />
        <KpiTile label="Overdue" icon={AlertCircle} value={inrCompact(overdueAmt)} tone={overdue.length ? "bad" : undefined} sub={`${overdue.length} invoice${overdue.length === 1 ? "" : "s"} past due`} />
      </div>

      <Panel title="Generate monthly royalty statements" icon={FileText}>
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">Billing month</p>
            <NativeSelect className="w-40" value={genMonth} onChange={setGenMonth} options={pastMonths.map(m => ({ key: m, label: monthLabel(m) }))} />
          </div>
          <Button size="sm" className="h-9 text-xs gap-1.5" disabled={busy} onClick={generate}>
            <Plus className="size-3.5" /> {busy ? "Generating…" : `Generate ${eligible.length ? `${eligible.length} ` : ""}draft${eligible.length === 1 ? "" : "s"}`}
          </Button>
          <p className="text-[12px] text-muted-foreground flex-1 min-w-[240px]">
            Royalty and ad fund = gross sales × the agreement’s %, plus 18% GST. Due on the 10th of the following month.
            Locations without sales for the month or without an agreement are skipped.
          </p>
        </div>
      </Panel>

      <Panel title="Sales reporting" icon={Table2}
        right={<Button variant="outline" size="sm" className="h-7 text-xs gap-1" disabled={!reportable.length}
          onClick={() => setDraft({ location_id: "", period_month: lastMonth(today) })}><Plus className="size-3" /> Report sales</Button>}>
        {reportable.length === 0 ? (
          <p className="text-xs text-muted-foreground py-4 text-center">Sales reporting starts once a location is in fit-out or open.</p>
        ) : (
          <div className="overflow-x-auto -mx-4">
            <table className="w-full text-xs min-w-[720px]">
              <thead>
                <tr className="border-b text-muted-foreground">
                  <th className="text-left font-medium px-4 py-2">Location</th>
                  {months.map(m => <th key={m} className="text-right font-medium px-2 py-2">{monthLabel(m)}{m === currentMonth(today) && " (MTD)"}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y">
                {reportable.map(l => (
                  <tr key={l.id}>
                    <td className="px-4 py-1.5">
                      <p className="font-medium truncate max-w-[220px]">{l.name}</p>
                      <p className="text-[11px] text-muted-foreground">{l.outlet_id ? "POS linked" : "Self-reported"}</p>
                    </td>
                    {months.map(m => {
                      const s = salesFor(data, l.id, m);
                      const editable = !s || s.source === "self_reported";
                      return (
                        <td key={m} className="px-1 py-1.5 text-right">
                          <button disabled={!editable} onClick={() => setDraft({ location_id: l.id, period_month: m })}
                            title={editable ? "Click to enter or edit" : "From POS orders"}
                            className={cn("w-full text-right tabular-nums rounded px-1.5 py-1",
                              editable && "hover:bg-muted", !s && "text-muted-foreground/60")}>
                            {s ? inrCompact(s.gross_sales) : "+ add"}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel title="Royalty invoices" icon={Receipt}>
        {data.invoices.length === 0 ? (
          <EmptyState icon={Receipt} title="No royalty invoices yet"
            text="Report or link monthly sales for each open location, make sure each franchisee has an agreement with royalty %, then generate draft statements above. Send them, record payments, and overdue ones surface on the Overview." />
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <SearchBox value={q} onChange={setQ} placeholder="Invoice no., location, partner…" className="w-full sm:w-64" />
              <Pills value={status} onChange={setStatus} options={[
                { key: "all", label: "All" }, { key: "draft", label: "Draft" }, { key: "sent", label: "Sent" },
                { key: "overdue", label: "Overdue", count: overdue.length }, { key: "paid", label: "Paid" }, { key: "void", label: "Void" },
              ]} />
              <NativeSelect className="w-auto h-8 text-xs ml-auto" value={period} onChange={setPeriod}
                options={[{ key: "all", label: "All periods" }, ...[...new Set(data.invoices.map(i => i.period_month))].sort().reverse().map(m => ({ key: m, label: monthLabel(m) }))]} />
            </div>
            <div className="-mx-4"><InvoiceTable ctx={ctx} invoices={filtered} /></div>
          </>
        )}
      </Panel>
      <SalesReportDialog ctx={ctx} draft={draft} onClose={() => setDraft(null)} />
    </div>
  );
}
