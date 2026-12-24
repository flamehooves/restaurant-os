"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { portionsFromStock, type PortionIngredient } from "@/lib/portions";
import { cn } from "@/lib/utils";
import { ArrowUpDown, Check, UtensilsCrossed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type SortKey = "most_sold" | "least_sold" | "most_remaining" | "least_remaining" | "name";
type Period = "today" | "7d" | "30d";

const SORTS: { key: SortKey; label: string }[] = [
  { key: "most_sold",       label: "Most sold" },
  { key: "least_sold",      label: "Least sold" },
  { key: "least_remaining", label: "Fewest left to make" },
  { key: "most_remaining",  label: "Most left to make" },
  { key: "name",            label: "Name (A–Z)" },
];

const PERIODS: { key: Period; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "7d",    label: "7 days" },
  { key: "30d",   label: "30 days" },
];

interface Row {
  id: string;
  name: string;
  sold: number;
  /** null = no recipe linked, so we can't compute from stock */
  canMake: number | null;
  limitedBy: string | null;
}

function periodStart(p: Period): Date {
  const d = new Date(); d.setHours(0, 0, 0, 0);
  if (p === "7d") d.setDate(d.getDate() - 6);
  if (p === "30d") d.setDate(d.getDate() - 29);
  return d;
}

export function SellableItemsCard({ orgId, outletId }: { orgId: string | null; outletId: string | null }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [sort, setSort] = useState<SortKey>("least_remaining");
  const [period, setPeriod] = useState<Period>("today");
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    if (!orgId || !outletId) return;
    const sb = createClient();
    let cancelled = false;

    async function load() {

    const [{ data: menu }, { data: recipes }, { data: sales }] = await Promise.all([
      sb.from("menu_items").select("id, name").eq("organization_id", orgId),
      sb.from("recipes")
        .select("menu_item_id, recipe_ingredients(quantity_per_portion, unit, ingredients(name, current_stock, unit, outlet_id))")
        .eq("organization_id", orgId)
        .eq("is_active", true)
        .not("menu_item_id", "is", null),
      sb.from("order_items")
        .select("*, orders!inner(outlet_id, status, created_at)")
        .eq("orders.outlet_id", outletId)
        .not("orders.status", "in", "(draft,cancelled)")
        .gte("orders.created_at", periodStart(period).toISOString()),
    ]);

    if (cancelled) return;
    const soldBy = new Map<string, number>();
    for (const s of sales ?? []) {
      if (!s.menu_item_id || s.status === "void") continue;
      soldBy.set(s.menu_item_id, (soldBy.get(s.menu_item_id) ?? 0) + Number(s.quantity ?? 0));
    }

    const stockBy = new Map<string, { portions: number; limitedBy: string | null }>();
    for (const r of (recipes ?? []) as unknown as {
      menu_item_id: string;
      recipe_ingredients: (PortionIngredient & { ingredients: (PortionIngredient["ingredients"] & { outlet_id: string }) | null })[];
    }[]) {
      // Only count this outlet's stock
      const ri = r.recipe_ingredients.filter(x => !x.ingredients || x.ingredients.outlet_id === outletId);
      if (!ri.length) continue;
      stockBy.set(r.menu_item_id, portionsFromStock(ri));
    }

    setRows((menu ?? []).map(m => ({
      id: m.id,
      name: m.name,
      sold: soldBy.get(m.id) ?? 0,
      canMake: stockBy.get(m.id)?.portions ?? null,
      limitedBy: stockBy.get(m.id)?.limitedBy ?? null,
    })));
    setLoading(false);
    }

    load();
    // New sales or stock edits → refresh
    const channel = sb.channel("dashboard-sellable")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders", filter: `outlet_id=eq.${outletId}` }, load)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "ingredients", filter: `outlet_id=eq.${outletId}` }, load)
      .subscribe();
    return () => { cancelled = true; sb.removeChannel(channel); };
  }, [orgId, outletId, period]);

  const sorted = useMemo(() => {
    const list = [...rows];
    // Items without a recipe sink to the bottom for stock-based sorts
    const stock = (r: Row, dir: 1 | -1) => r.canMake === null ? Infinity : dir * r.canMake;
    list.sort((a, b) => {
      switch (sort) {
        case "most_sold":       return b.sold - a.sold || a.name.localeCompare(b.name);
        case "least_sold":      return a.sold - b.sold || a.name.localeCompare(b.name);
        case "least_remaining": return stock(a, 1) - stock(b, 1) || a.name.localeCompare(b.name);
        case "most_remaining":  return stock(a, -1) - stock(b, -1) || a.name.localeCompare(b.name);
        default:                return a.name.localeCompare(b.name);
      }
    });
    return list;
  }, [rows, sort]);

  const withRecipe = rows.filter(r => r.canMake !== null);
  const outCount = withRecipe.filter(r => r.canMake === 0).length;
  const lowCount = withRecipe.filter(r => r.canMake !== null && r.canMake > 0 && r.canMake <= 5).length;
  const visible = showAll ? sorted : sorted.slice(0, 5);
  const periodLabel = PERIODS.find(p => p.key === period)?.label;

  return (
    <div className="border rounded-xl bg-card overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-4 py-3 border-b">
        <div className="flex items-center gap-2 min-w-0">
          <UtensilsCrossed className="size-3.5 text-muted-foreground shrink-0" />
          <div className="min-w-0">
            <h3 className="text-sm font-semibold leading-tight">Items Left to Sell</h3>
            {!loading && withRecipe.length > 0 && (
              <p className="text-[12px] text-muted-foreground">
                <span className="text-red-600 dark:text-red-400">{outCount} out</span>
                {" · "}
                <span className="text-amber-600 dark:text-amber-400">{lowCount} low</span>
                {" · sold "}{periodLabel?.toLowerCase()}
              </p>
            )}
          </div>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="size-7 p-0 shrink-0" aria-label="Sort and filter items">
              <ArrowUpDown className="size-3.5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuLabel className="text-xs">Sort by</DropdownMenuLabel>
            {SORTS.map(s => (
              <DropdownMenuItem key={s.key} className="text-xs" onSelect={() => setSort(s.key)}>
                <Check className={cn("size-3 mr-2", sort === s.key ? "opacity-100" : "opacity-0")} />
                {s.label}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="text-xs">Sold in</DropdownMenuLabel>
            {PERIODS.map(p => (
              <DropdownMenuItem key={p.key} className="text-xs" onSelect={() => setPeriod(p.key)}>
                <Check className={cn("size-3 mr-2", period === p.key ? "opacity-100" : "opacity-0")} />
                {p.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="flex justify-end gap-3 px-4 pt-2 pb-1 text-[11px] uppercase tracking-wider text-muted-foreground">
        <span className="w-8 text-right">Sold</span>
        <span className="w-10 text-right">Left</span>
      </div>

      <div className={cn("divide-y", showAll && "max-h-64 overflow-y-auto", !loading && "handoff-in")}>
        {loading ? (
          Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="flex items-center gap-3 px-4 py-2">
              <Skeleton className="h-3.5 flex-1" style={{ maxWidth: `${60 + ((i * 17) % 35)}%` }} />
              <Skeleton className="h-3.5 w-6" />
              <Skeleton className="h-3.5 w-8" />
            </div>
          ))
        ) : visible.length === 0 ? (
          <div className="py-6 text-center text-xs text-muted-foreground">No menu items yet.</div>
        ) : visible.map(r => (
          <div key={r.id} className="flex items-center gap-3 px-4 py-1.5">
            <p
              className="text-xs truncate flex-1 min-w-0"
              title={r.limitedBy && r.canMake !== null && r.canMake <= 5 ? `Limited by ${r.limitedBy}` : undefined}
            >
              {r.name}
            </p>
            <span className="text-xs tabular-nums text-muted-foreground w-8 text-right">{r.sold}</span>
            <span className="w-10 text-right">
              {r.canMake === null ? (
                <span className="text-[12px] text-muted-foreground/60" title="No recipe linked">—</span>
              ) : (
                <span className={cn(
                  "text-xs font-semibold tabular-nums",
                  r.canMake === 0 ? "text-red-600 dark:text-red-400" :
                  r.canMake <= 5 ? "text-amber-600 dark:text-amber-400" :
                  "text-emerald-600 dark:text-emerald-400"
                )}>
                  {r.canMake === 0 ? "Out" : r.canMake}
                </span>
              )}
            </span>
          </div>
        ))}
      </div>

      {!loading && sorted.length > 5 && (
        <button
          onClick={() => setShowAll(v => !v)}
          className="w-full border-t px-4 py-2 text-[13px] text-muted-foreground hover:text-foreground transition-colors"
        >
          {showAll ? "Show less" : `Show all ${sorted.length}`}
        </button>
      )}
    </div>
  );
}
