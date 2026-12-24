"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { portionsFromStock, type PortionIngredient } from "@/lib/portions";
import { cn } from "@/lib/utils";
import { ArrowUpDown, Check, UtensilsCrossed, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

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
        .select("menu_item_id, quantity, orders!inner(outlet_id, status, created_at)")
        .eq("orders.outlet_id", outletId)
        .not("orders.status", "in", "(draft,cancelled)")
        .gte("orders.created_at", periodStart(period).toISOString()),
    ]);

    if (cancelled) return;
    const soldBy = new Map<string, number>();
    for (const s of sales ?? []) {
      if (!s.menu_item_id) continue;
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

  return (
    <div className="border rounded-xl bg-card overflow-hidden flex flex-col">
      <div className="flex items-center justify-between gap-3 px-5 py-4 border-b">
        <div className="flex items-center gap-2 min-w-0">
          <UtensilsCrossed className="size-4 text-muted-foreground shrink-0" />
          <h3 className="text-sm font-semibold truncate">Items Left to Sell</h3>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Info className="size-3.5 text-muted-foreground/60 shrink-0" />
              </TooltipTrigger>
              <TooltipContent className="max-w-64 text-xs">
                &quot;Can make&quot; is worked out from current ingredient stock and each dish&apos;s recipe.
                Dishes without a linked recipe show &quot;No recipe&quot;.
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <div className="flex rounded-md border p-0.5">
            {PERIODS.map(p => (
              <button
                key={p.key}
                onClick={() => setPeriod(p.key)}
                className={cn(
                  "px-2 h-6 text-[11px] rounded-sm transition-colors",
                  period === p.key ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="h-7 text-xs gap-1.5" aria-label="Sort items">
                <ArrowUpDown className="size-3" />
                {SORTS.find(s => s.key === sort)?.label}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuLabel className="text-xs">Sort by</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {SORTS.map(s => (
                <DropdownMenuItem key={s.key} className="text-xs" onSelect={() => setSort(s.key)}>
                  <Check className={cn("size-3 mr-2", sort === s.key ? "opacity-100" : "opacity-0")} />
                  {s.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {!loading && withRecipe.length > 0 && (
        <div className="flex gap-4 px-5 py-2.5 border-b bg-muted/30 text-[11px]">
          <span className="text-red-600 dark:text-red-400 font-medium">{outCount} can&apos;t be made</span>
          <span className="text-amber-600 dark:text-amber-400 font-medium">{lowCount} running low (≤5)</span>
          <span className="text-muted-foreground">{rows.length - withRecipe.length} without recipe</span>
        </div>
      )}

      <div className="grid grid-cols-[1fr_auto_auto] gap-x-6 px-5 py-2 text-[10px] uppercase tracking-wider text-muted-foreground border-b">
        <span>Item</span>
        <span className="text-right w-12">Sold</span>
        <span className="text-right w-20">Can make</span>
      </div>

      <div className="max-h-96 overflow-y-auto divide-y">
        {loading ? (
          <div className="py-10 text-center text-xs text-muted-foreground">Loading items…</div>
        ) : sorted.length === 0 ? (
          <div className="py-10 text-center text-xs text-muted-foreground">No menu items yet.</div>
        ) : sorted.map(r => (
          <div key={r.id} className="grid grid-cols-[1fr_auto_auto] gap-x-6 items-center px-5 py-2.5">
            <div className="min-w-0">
              <p className="text-xs font-medium truncate">{r.name}</p>
              {r.limitedBy && r.canMake !== null && r.canMake <= 5 && (
                <p className="text-[10px] text-muted-foreground truncate">Limited by {r.limitedBy}</p>
              )}
            </div>
            <span className="text-xs tabular-nums text-right w-12">{r.sold}</span>
            <span className="text-right w-20">
              {r.canMake === null ? (
                <Link href="/recipes" className="text-[10px] text-muted-foreground/70 hover:underline">No recipe</Link>
              ) : (
                <span className={cn(
                  "inline-block min-w-8 text-center text-xs font-semibold tabular-nums px-1.5 py-0.5 rounded-md",
                  r.canMake === 0 ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400" :
                  r.canMake <= 5 ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400" :
                  "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400"
                )}>
                  {r.canMake === 0 ? "Out" : r.canMake}
                </span>
              )}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
