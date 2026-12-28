"use client";

// Dashboard revenue: today (big), this month and this year. The year is the calendar
// year or the financial year (April to March), chosen by the owner and saved on the
// organisation (migration 019). Paid bills only, refunds taken off.

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { CalendarRange, Check, Settings2 } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { useRole } from "@/hooks/use-role";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface Totals { today: number; today_orders: number; month: number; month_orders: number; year: number; year_orders: number }

const LOCAL_KEY = "restos.fyStartMonth";
const YEAR_OPTIONS = [
  { month: 1, label: "Calendar year", hint: "January to December" },
  { month: 4, label: "Financial year", hint: "April to March" },
] as const;

const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");

/** Start of the year that contains `d`, for a year starting in `startMonth` (1-12) */
export function yearStart(d: Date, startMonth: number) {
  const m0 = startMonth - 1;
  const y = d.getMonth() >= m0 ? d.getFullYear() : d.getFullYear() - 1;
  return new Date(y, m0, 1);
}

export function yearLabel(d: Date, startMonth: number) {
  const s = yearStart(d, startMonth);
  if (startMonth === 1) return String(s.getFullYear());
  return `FY ${s.getFullYear()}-${String((s.getFullYear() + 1) % 100).padStart(2, "0")}`;
}

/** Before migration 019: add up paid bills in the browser, 1000 rows a page */
async function totalsInBrowser(outletId: string, today: Date, month: Date, year: Date): Promise<Totals> {
  const sb = createClient();
  const from = new Date(Math.min(today.getTime(), month.getTime(), year.getTime())).toISOString();
  const t: Totals = { today: 0, today_orders: 0, month: 0, month_orders: 0, year: 0, year_orders: 0 };
  for (let page = 0; page < 50; page++) {
    const { data } = await sb.from("orders").select("total, created_at, payment_status, status")
      .eq("outlet_id", outletId).gte("created_at", from).not("status", "in", "(draft,cancelled)")
      .eq("payment_status", "paid").order("created_at").range(page * 1000, page * 1000 + 999);
    for (const o of data ?? []) {
      const at = new Date(o.created_at as string).getTime(); const v = Number(o.total ?? 0);
      if (at >= year.getTime()) { t.year += v; t.year_orders++; }
      if (at >= month.getTime()) { t.month += v; t.month_orders++; }
      if (at >= today.getTime()) { t.today += v; t.today_orders++; }
    }
    if (!data || data.length < 1000) break;
  }
  return t;
}

export function RevenueCard({ orgId, outletId, className }: { orgId: string; outletId: string; className?: string }) {
  const { role } = useRole();
  const canSet = role === "owner" || role === "manager";
  const [fyStart, setFyStart] = useState<number | null>(null);
  const [savedOnOrg, setSavedOnOrg] = useState(true);
  const [totals, setTotals] = useState<Totals | null>(null);

  // Which year: the organisation's setting, or this browser's before migration 019
  useEffect(() => {
    if (!orgId) return;
    let live = true;
    createClient().from("organizations").select("fy_start_month").eq("id", orgId).single().then(({ data, error }) => {
      if (!live) return;
      if (error) {
        setSavedOnOrg(false);
        setFyStart(Number(localStorage.getItem(LOCAL_KEY)) || 1);
      } else setFyStart(Number((data as { fy_start_month?: number }).fy_start_month) || 1);
    });
    return () => { live = false; };
  }, [orgId]);

  const load = useCallback(async () => {
    if (!outletId || fyStart === null) return;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const month = new Date(now.getFullYear(), now.getMonth(), 1);
    const year = yearStart(now, fyStart);
    const { data, error } = await createClient().rpc("revenue_totals", {
      p_outlet_id: outletId, p_today: today.toISOString(), p_month: month.toISOString(), p_year: year.toISOString(),
    });
    const raw = error ? await totalsInBrowser(outletId, today, month, year) : (data as Totals);
    setTotals({
      today: Number(raw.today), today_orders: Number(raw.today_orders),
      month: Number(raw.month), month_orders: Number(raw.month_orders),
      year: Number(raw.year), year_orders: Number(raw.year_orders),
    });
  }, [outletId, fyStart]);

  useEffect(() => {
    let live = true;
    const run = () => { if (live) void load(); };
    run();
    const t = setInterval(run, 60_000);
    window.addEventListener("focus", run);
    return () => { live = false; clearInterval(t); window.removeEventListener("focus", run); };
  }, [load]);

  async function chooseYear(month: number) {
    setFyStart(month);
    localStorage.setItem(LOCAL_KEY, String(month));
    if (!savedOnOrg) { toast.message("Saved on this device. Run migration 019 to save it for everyone."); return; }
    const { error } = await createClient().from("organizations").update({ fy_start_month: month }).eq("id", orgId);
    if (error) toast.error(error.message);
  }

  const now = new Date();
  const orders = (n: number) => `${n} paid bill${n === 1 ? "" : "s"}`;

  return (
    <section className={cn("rounded-xl border bg-card p-4 flex flex-col", className)} aria-label="Revenue">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">Revenue</h3>
        {canSet && fyStart !== null && (
          <DropdownMenu>
            <DropdownMenuTrigger className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs text-muted-foreground hover:text-foreground hover:bg-muted"
              aria-label="Choose calendar or financial year">
              <Settings2 className="size-3.5" /> {fyStart === 1 ? "Calendar year" : "Financial year"}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="text-xs">Count &quot;this year&quot; as</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {YEAR_OPTIONS.map(o => (
                <DropdownMenuItem key={o.month} onClick={() => chooseYear(o.month)} className="flex items-start gap-2">
                  <Check className={cn("size-4 mt-0.5", fyStart === o.month ? "opacity-100" : "opacity-0")} />
                  <span>
                    <span className="block text-sm">{o.label}</span>
                    <span className="block text-xs text-muted-foreground">{o.hint}</span>
                  </span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {totals === null ? (
        <div className="mt-3 space-y-3" aria-busy="true">
          <Skeleton className="h-9 w-32" /><Skeleton className="h-3.5 w-24" />
          <div className="grid grid-cols-2 gap-3 pt-3"><Skeleton className="h-12" /><Skeleton className="h-12" /></div>
        </div>
      ) : (
        <div className="handoff-in flex-1 flex flex-col">
          <div className="mt-2">
            <p className="text-xs text-muted-foreground">Today</p>
            <p className="text-3xl font-bold tracking-tight tabular-nums text-emerald-600 dark:text-emerald-400">{inr(totals.today)}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{orders(totals.today_orders)}</p>
          </div>
          <div className="mt-auto pt-4 grid grid-cols-2 divide-x border-t">
            <div className="pt-3 pr-3">
              <p className="text-xs text-muted-foreground">This month <span className="text-muted-foreground/70">({format(now, "MMMM")})</span></p>
              <p className="text-lg font-semibold tabular-nums mt-0.5">{inr(totals.month)}</p>
              <p className="text-[12px] text-muted-foreground">{orders(totals.month_orders)}</p>
            </div>
            <div className="pt-3 pl-3">
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                <CalendarRange className="size-3" /> {fyStart !== null ? yearLabel(now, fyStart) : "This year"}
              </p>
              <p className="text-lg font-semibold tabular-nums mt-0.5">{inr(totals.year)}</p>
              <p className="text-[12px] text-muted-foreground">{orders(totals.year_orders)}</p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
