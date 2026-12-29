"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { Topbar } from "@/components/layout/topbar";
import { useOrg } from "@/contexts/org-context";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import {
  Package,
  Plus,
  Search,
  Pencil,
  Trash2,
  ChevronDown,
  ChevronUp,
  Sparkles,
  AlertTriangle,
  X,
  TrendingDown,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { useTabPill } from "@/hooks/use-tab-pill";
import { VelocityBar } from "@/components/ui/velocity-bar";
import { SearchExpand } from "@/components/ui/search-expand";
import { Skeleton } from "@/components/ui/skeleton";
import { useSkeletonHandoff } from "@/components/ui/skeleton-handoff";
import { BatchList } from "@/components/inventory/batches";
import { DEFAULT_SHELF_LIFE, loadOpenBatches, type Batch } from "@/lib/batches";

// ─── Types ─────────────────────────────────────────────────────────────────────

type IngCategory =
  | "produce"
  | "dairy"
  | "meat"
  | "dry-goods"
  | "beverages"
  | "spices"
  | "other";

type IngUnit =
  | "kg"
  | "g"
  | "litres"
  | "ml"
  | "pieces"
  | "portions"
  | "packets";

interface Ingredient {
  id: string;
  outlet_id: string;
  organization_id: string;
  name: string;
  category: IngCategory;
  unit: IngUnit;
  current_stock: number;
  min_stock: number;
  cost_per_unit: number;
  supplier: string | null;
  notes: string | null;
  expiry_date: string | null;
  shelf_life_days?: number | null; // migration 018
  created_at: string;
  updated_at: string;
}

interface RecipeIngredientRow {
  id: string;
  recipe_id: string;
  ingredient_id: string;
  quantity_per_portion: number;
  unit: string;
  notes: string | null;
  ingredients: Ingredient | null;
}

interface RecipeWithIngredients {
  id: string;
  organization_id: string;
  menu_item_id: string | null;
  name: string;
  description: string | null;
  serving_size: string | null;
  target_portions: number | null;
  visibility: string | null;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
  recipe_ingredients: RecipeIngredientRow[];
  menu_items?: { name: string } | null;
}

// ─── Constants ──────────────────────────────────────────────────────────────────

const CATEGORIES: { value: IngCategory; label: string; color: string }[] = [
  { value: "produce",   label: "Produce",    color: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" },
  { value: "dairy",     label: "Dairy",      color: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400" },
  { value: "meat",      label: "Meat",       color: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400" },
  { value: "dry-goods", label: "Dry Goods",  color: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400" },
  { value: "beverages", label: "Beverages",  color: "bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-400" },
  { value: "spices",    label: "Spices",     color: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400" },
  { value: "other",     label: "Other",      color: "bg-muted text-muted-foreground" },
];

const UNITS: IngUnit[] = ["kg", "g", "litres", "ml", "pieces", "portions", "packets"];

const BLANK_FORM = {
  name: "",
  category: "produce" as IngCategory,
  unit: "kg" as IngUnit,
  current_stock: 0,
  min_stock: 0,
  cost_per_unit: 0,
  supplier: "",
  notes: "",
  expiry_date: "",
  shelf_life_days: "", // days, as typed; "" = not set
};

// ─── Helpers ────────────────────────────────────────────────────────────────────

function getCategoryMeta(cat: IngCategory) {
  return CATEGORIES.find((c) => c.value === cat) ?? CATEGORIES[CATEGORIES.length - 1];
}

function stockStatus(ing: Ingredient): "ok" | "low" | "out" {
  if (ing.current_stock <= 0) return "out";
  if (ing.current_stock <= ing.min_stock) return "low";
  return "ok";
}

function expiryStatus(expiry_date: string | null): "expired" | "critical" | "soon" | null {
  if (!expiry_date) return null;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const exp = new Date(expiry_date); exp.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil((exp.getTime() - today.getTime()) / 86400000);
  if (diffDays < 0) return "expired";
  if (diffDays <= 3) return "critical";
  if (diffDays <= 5) return "soon";
  return null;
}

/** Expired, or expiring within 5 days (what the badge and the Near expiry filter show) */
const isNearExpiry = (i: { expiry_date: string | null }) => expiryStatus(i.expiry_date) !== null;

function ExpiryBadge({ expiry_date }: { expiry_date: string | null }) {
  if (!expiry_date) return null;
  const status = expiryStatus(expiry_date);
  if (!status) return null;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const exp = new Date(expiry_date); exp.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil((exp.getTime() - today.getTime()) / 86400000);
  const label = status === "expired" ? "Expired" : `Exp. ${diffDays}d`;
  return (
    <span className={cn(
      "inline-block px-1.5 py-0.5 rounded text-[11px] font-semibold mt-0.5",
      status === "expired" && "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
      status === "critical" && "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
      status === "soon" && "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
    )}>
      {label}
    </span>
  );
}

function toBaseUnit(amount: number, unit: string): number {
  if (unit === "kg") return amount * 1000;
  if (unit === "litres") return amount * 1000;
  return amount;
}

function calcPortions(recipe: RecipeWithIngredients): number {
  if (!recipe.recipe_ingredients?.length) return 0;
  const ratios = recipe.recipe_ingredients.map((ri) => {
    const rawStock = ri.ingredients?.current_stock ?? 0;
    const stockUnit = ri.ingredients?.unit ?? ri.unit;
    const stock = toBaseUnit(rawStock, stockUnit);
    const qty = toBaseUnit(ri.quantity_per_portion, ri.unit);
    return qty > 0 ? stock / qty : Infinity;
  });
  return Math.floor(Math.min(...ratios));
}

function limitingIngredient(recipe: RecipeWithIngredients): RecipeIngredientRow | null {
  if (!recipe.recipe_ingredients?.length) return null;
  let min = Infinity;
  let limiting: RecipeIngredientRow | null = null;
  for (const ri of recipe.recipe_ingredients) {
    const rawStock = ri.ingredients?.current_stock ?? 0;
    const stockUnit = ri.ingredients?.unit ?? ri.unit;
    const stock = toBaseUnit(rawStock, stockUnit);
    const qty = toBaseUnit(ri.quantity_per_portion, ri.unit);
    const ratio = qty > 0 ? stock / qty : Infinity;
    if (ratio < min) { min = ratio; limiting = ri; }
  }
  return limiting;
}

// ─── Stock Popover ───────────────────────────────────────────────────────────────

function StockPopover({
  ingredient,
  onClose,
  onSave,
}: {
  ingredient: Ingredient;
  onClose: () => void;
  onSave: (newStock: number) => void;
}) {
  const [delta, setDelta] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  const newStock = ingredient.current_stock + (parseFloat(delta) || 0);

  async function handleSave() {
    const d = parseFloat(delta);
    if (isNaN(d)) { toast.error("Enter a valid number"); return; }
    setSaving(true);
    onSave(Math.max(0, newStock));
    setSaving(false);
    onClose();
  }

  return (
    <div
      className="absolute z-50 left-0 top-full mt-1 w-56 bg-background border rounded-xl shadow-lg p-3 space-y-2"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium">Adjust Stock</span>
        <button onClick={onClose} aria-label="Close" className="text-muted-foreground hover:text-foreground">
          <X className="size-3" aria-hidden="true" />
        </button>
      </div>
      <div className="text-[13px] text-muted-foreground">
        Current: {ingredient.current_stock} {ingredient.unit}
      </div>
      <Input
        ref={inputRef}
        type="number"
        placeholder="+5 or -2"
        value={delta}
        onChange={(e) => setDelta(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") handleSave(); if (e.key === "Escape") onClose(); }}
        className="h-8 text-sm"
      />
      {delta !== "" && !isNaN(parseFloat(delta)) && (
        <div className="text-[13px] text-muted-foreground">
          New stock: <span className="font-medium text-foreground">{Math.max(0, newStock)} {ingredient.unit}</span>
        </div>
      )}
      <div className="flex gap-1.5">
        <Button size="sm" className="flex-1 h-7 text-xs" onClick={handleSave} disabled={saving}>
          {saving ? <Loader2 className="size-3 animate-spin" /> : "Save"}
        </Button>
        <Button size="sm" variant="outline" className="h-7 text-xs" onClick={onClose}>Cancel</Button>
      </div>
    </div>
  );
}

// ─── Ingredient Form Panel ───────────────────────────────────────────────────────

function IngredientPanel({
  editing,
  batchesOn,
  onClose,
  onSave,
}: {
  editing: Ingredient | null;
  /** Migration 018 run: expiry comes from batches, the item has a shelf life instead */
  batchesOn: boolean;
  onClose: () => void;
  onSave: (form: typeof BLANK_FORM) => Promise<void>;
}) {
  const [form, setForm] = useState<typeof BLANK_FORM>(
    editing
      ? {
          name: editing.name,
          category: editing.category,
          unit: editing.unit,
          current_stock: editing.current_stock,
          min_stock: editing.min_stock,
          cost_per_unit: editing.cost_per_unit,
          supplier: editing.supplier ?? "",
          notes: editing.notes ?? "",
          expiry_date: editing.expiry_date ?? "",
          shelf_life_days: editing.shelf_life_days != null ? String(editing.shelf_life_days) : "",
        }
      : BLANK_FORM
  );
  const [saving, setSaving] = useState(false);

  function set<K extends keyof typeof BLANK_FORM>(key: K, val: (typeof BLANK_FORM)[K]) {
    setForm((p) => ({ ...p, [key]: val }));
  }

  async function handleSubmit() {
    if (!form.name.trim()) { toast.error("Name is required"); return; }
    setSaving(true);
    await onSave(form);
    setSaving(false);
  }

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/20" onClick={onClose} />
      <div className="fixed right-0 top-0 h-full w-80 z-50 bg-background border-l flex flex-col shadow-xl">
        <div className="flex items-center justify-between px-4 py-3 border-b shrink-0">
          <h3 className="text-sm font-semibold">{editing ? "Edit Ingredient" : "Add Ingredient"}</h3>
          <button onClick={onClose} aria-label="Close" className="text-muted-foreground hover:text-foreground">
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {/* Name */}
          <div className="space-y-1.5">
            <Label className="text-xs">Name *</Label>
            <Input
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="e.g. Tomatoes"
              className="h-9 text-sm"
              autoFocus={!editing}
            />
          </div>

          {/* Category */}
          <div className="space-y-1.5">
            <Label className="text-xs">Category</Label>
            <select
              value={form.category}
              onChange={(e) => set("category", e.target.value as IngCategory)}
              className="w-full text-sm bg-muted rounded-lg px-3 py-2 border-0 outline-none focus:ring-1 focus:ring-ring"
            >
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          </div>

          {/* Unit */}
          <div className="space-y-1.5">
            <Label className="text-xs">Unit</Label>
            <select
              value={form.unit}
              onChange={(e) => set("unit", e.target.value as IngUnit)}
              className="w-full text-sm bg-muted rounded-lg px-3 py-2 border-0 outline-none focus:ring-1 focus:ring-ring"
            >
              {UNITS.map((u) => (
                <option key={u} value={u}>{u}</option>
              ))}
            </select>
          </div>

          {/* Stock */}
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1.5">
              <Label className="text-xs">Current Stock</Label>
              <Input
                type="number"
                min={0}
                step={0.1}
                value={form.current_stock || ""}
                onChange={(e) => set("current_stock", parseFloat(e.target.value) || 0)}
                className="h-9 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Min Stock</Label>
              <Input
                type="number"
                min={0}
                step={0.1}
                value={form.min_stock || ""}
                onChange={(e) => set("min_stock", parseFloat(e.target.value) || 0)}
                className="h-9 text-sm"
              />
            </div>
          </div>

          {/* Cost */}
          <div className="space-y-1.5">
            <Label className="text-xs">Cost per Unit (₹)</Label>
            <Input
              type="number"
              min={0}
              step={0.01}
              value={form.cost_per_unit || ""}
              onChange={(e) => set("cost_per_unit", parseFloat(e.target.value) || 0)}
              className="h-9 text-sm"
            />
          </div>

          {/* Supplier */}
          <div className="space-y-1.5">
            <Label className="text-xs">Supplier (optional)</Label>
            <Input
              value={form.supplier}
              onChange={(e) => set("supplier", e.target.value)}
              placeholder="e.g. Fresh Farms Ltd"
              className="h-9 text-sm"
            />
          </div>

          {batchesOn ? (
            /* Shelf life: each delivery (batch) gets its expiry from this */
            <div className="space-y-1.5">
              <Label className="text-xs" htmlFor="shelf-life">Shelf life (days, optional)</Label>
              <Input
                id="shelf-life"
                type="number"
                min={0}
                step={1}
                inputMode="numeric"
                value={form.shelf_life_days}
                onChange={(e) => set("shelf_life_days", e.target.value)}
                placeholder={DEFAULT_SHELF_LIFE[form.category] != null ? `e.g. ${DEFAULT_SHELF_LIFE[form.category]}` : "e.g. 3"}
                className="h-9 text-sm"
              />
              <p className="text-[12px] text-muted-foreground">
                How long it keeps once received, e.g. meat 2, milk 3 in the fridge. Each new batch expires that many days after it arrives.
                {DEFAULT_SHELF_LIFE[form.category] != null && !form.shelf_life_days && (
                  <button type="button" className="ml-1 underline underline-offset-2 hover:text-foreground"
                    onClick={() => set("shelf_life_days", String(DEFAULT_SHELF_LIFE[form.category]))}>
                    Use {DEFAULT_SHELF_LIFE[form.category]}
                  </button>
                )}
              </p>
            </div>
          ) : (
            /* Expiry Date (before migration 018: one date per item) */
            <div className="space-y-1.5">
              <Label className="text-xs">Expiry Date (optional)</Label>
              <Input
                type="date"
                value={form.expiry_date}
                onChange={(e) => set("expiry_date", e.target.value)}
                className="h-9 text-sm"
              />
            </div>
          )}

          {/* Notes */}
          <div className="space-y-1.5">
            <Label className="text-xs">Notes (optional)</Label>
            <textarea
              value={form.notes}
              onChange={(e) => set("notes", e.target.value)}
              placeholder="Any additional notes…"
              rows={2}
              className="w-full text-sm bg-muted rounded-lg px-3 py-2 border-0 outline-none focus:ring-1 focus:ring-ring resize-none"
            />
          </div>
        </div>

        <div className="p-4 border-t shrink-0 flex gap-2">
          <Button size="sm" className="flex-1 h-8 text-xs" onClick={handleSubmit} disabled={saving}>
            {saving ? "Saving…" : editing ? "Save Changes" : "Add Ingredient"}
          </Button>
          <Button size="sm" variant="outline" className="h-8 text-xs" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </div>
    </>
  );
}

// ─── Portions Panel ──────────────────────────────────────────────────────────────

type PortionFilter = "all" | "out" | "below" | "ok";
type PortionSort = "fewest" | "most" | "name";

const PORTION_FILTERS: { key: PortionFilter; label: string }[] = [
  { key: "all",   label: "All" },
  { key: "out",   label: "Can't make" },
  { key: "below", label: "Below target" },
  { key: "ok",    label: "On target" },
];

function portionStatus(recipe: RecipeWithIngredients): Exclude<PortionFilter, "all"> {
  const portions = calcPortions(recipe);
  const target = recipe.target_portions ?? 0;
  if (portions === 0) return "out";
  if (target > 0 && portions < target) return "below";
  return "ok";
}

function PortionsPanel({ recipes: allRecipes }: { recipes: RecipeWithIngredients[] }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<PortionFilter>("all");
  const [sort, setSort] = useState<PortionSort>("fewest");
  const { listRef: filterListRef, pillRef: filterPillRef } = useTabPill<HTMLDivElement>();

  const counts = useMemo(() => {
    const c = { all: allRecipes.length, out: 0, below: 0, ok: 0 };
    for (const r of allRecipes) c[portionStatus(r)]++;
    return c;
  }, [allRecipes]);

  const recipes = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = allRecipes.filter((r) => {
      if (filter !== "all" && portionStatus(r) !== filter) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        (r.menu_items?.name ?? "").toLowerCase().includes(q) ||
        r.recipe_ingredients.some((ri) => (ri.ingredients?.name ?? "").toLowerCase().includes(q))
      );
    });
    return list.sort((a, b) =>
      sort === "name" ? a.name.localeCompare(b.name)
      : sort === "most" ? calcPortions(b) - calcPortions(a)
      : calcPortions(a) - calcPortions(b)
    );
  }, [allRecipes, query, filter, sort]);

  if (allRecipes.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-8 text-center">
        <div className="size-14 rounded-2xl bg-muted flex items-center justify-center mb-4">
          <Sparkles className="size-6 text-muted-foreground" />
        </div>
        <p className="text-sm font-medium mb-1">No recipes configured yet</p>
        <p className="text-xs text-muted-foreground max-w-xs">
          Add recipes in the Recipes page to see portion suggestions here.
        </p>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Search + filter toolbar */}
      <div className="px-4 pt-3 pb-2 space-y-2 border-b shrink-0">
        <div className="flex gap-2">
          <SearchExpand
            value={query}
            onChange={setQuery}
            placeholder="Search dish or ingredient…"
            collapsedWidth="14rem"
          />
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as PortionSort)}
            className="h-8 rounded-md border bg-background px-2 text-xs"
            aria-label="Sort recipes"
          >
            <option value="fewest">Fewest portions first</option>
            <option value="most">Most portions first</option>
            <option value="name">Name (A–Z)</option>
          </select>
        </div>
        <div ref={filterListRef} className="relative flex gap-1.5 flex-wrap">
          <span ref={filterPillRef} aria-hidden className="tab-pill bg-foreground [--pill-radius:9999px]" />
          {PORTION_FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              aria-pressed={filter === f.key}
              className={cn(
                "press-squash relative z-10 h-7 px-2.5 rounded-full text-[12px] border transition-colors duration-200",
                filter === f.key
                  ? "text-background border-transparent"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {f.label} <span className="opacity-60 tabular-nums">{counts[f.key]}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
      {recipes.length === 0 && (
        <div className="py-12 text-center text-xs text-muted-foreground">
          No recipes match{query ? ` "${query}"` : ""}.
        </div>
      )}
      {recipes.map((recipe) => {
        const portions = calcPortions(recipe);
        const target = recipe.target_portions ?? 0;
        const limiting = limitingIngredient(recipe);
        const pct = target > 0 ? Math.min(100, (portions / target) * 100) : 0;

        let portionColor = "text-emerald-600";
        let barColor = "bg-emerald-500";
        if (portions === 0) { portionColor = "text-red-500"; barColor = "bg-red-500"; }
        else if (target > 0 && portions < target) { portionColor = "text-amber-500"; barColor = "bg-amber-500"; }

        const limitingShortfall =
          target > 0 && limiting?.ingredients
            ? Math.max(0, (target - portions) * toBaseUnit(limiting.quantity_per_portion, limiting.unit))
            : 0;
        const limitingShortfallUnit = limiting?.unit === "kg" ? "g" : limiting?.unit === "litres" ? "ml" : limiting?.unit ?? "";

        return (
          <div key={recipe.id} className="border rounded-xl p-4 space-y-3 bg-card">
            {/* Header */}
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-sm font-semibold">{recipe.name}</p>
                {recipe.menu_items?.name && recipe.menu_items.name !== recipe.name && (
                  <p className="text-[13px] text-muted-foreground">{recipe.menu_items.name}</p>
                )}
              </div>
              <div className={cn("text-xl font-bold tabular-nums", portionColor)}>
                {portions}
              </div>
            </div>
            <div className={cn("text-xs font-medium", portionColor)}>
              {portions} portion{portions !== 1 ? "s" : ""} possible
              {target > 0 && <span className="text-muted-foreground font-normal"> / {target} target</span>}
            </div>

            {/* Progress bar */}
            {target > 0 && (
              <VelocityBar value={pct} fillClassName={barColor} ariaLabel={`${recipe.name} portions vs target`} />
            )}

            {/* Limiting ingredient */}
            {limiting?.ingredients && (
              <div className="text-[13px] space-y-1">
                <div className="flex items-center gap-1 text-muted-foreground">
                  <TrendingDown className="size-3 shrink-0" />
                  <span>Bottleneck: <span className="font-medium text-foreground">{limiting.ingredients.name}</span></span>
                </div>
                {target > 0 && limitingShortfall > 0 && (
                  <div className="text-amber-600 dark:text-amber-400">
                    Need {limitingShortfall.toFixed(1)} more {limitingShortfallUnit} of {limiting.ingredients.name} to reach target
                  </div>
                )}
              </div>
            )}

            {/* Ingredient breakdown */}
            {recipe.recipe_ingredients.length > 0 && (
              <div className="space-y-1 pt-1 border-t">
                {recipe.recipe_ingredients.map((ri) => {
                  const ing = ri.ingredients;
                  if (!ing) return null;
                  const possible = ri.quantity_per_portion > 0
                    ? Math.floor(toBaseUnit(ing.current_stock, ing.unit) / toBaseUnit(ri.quantity_per_portion, ri.unit))
                    : Infinity;
                  return (
                    <div key={ri.id} className="flex items-center justify-between text-[13px]">
                      <span className="text-muted-foreground">
                        {ri.quantity_per_portion}{ri.unit} {ing.name}
                      </span>
                      <span className="tabular-nums text-muted-foreground">
                        stock: {ing.current_stock}{ing.unit} → <span className="text-foreground font-medium">{isFinite(possible) ? possible : "∞"} portions</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
      </div>
    </div>
  );
}

// ─── Main Page ───────────────────────────────────────────────────────────────────

export default function InventoryPage() {
  const { orgId, outletId, staffId, staffName } = useOrg();
  const sb = createClient();

  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [recipes, setRecipes] = useState<RecipeWithIngredients[]>([]);
  // Open stock batches; null until migration 018 is run
  const [batches, setBatches] = useState<Batch[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<IngCategory | "all" | "expiring">("all");
  const [showPanel, setShowPanel] = useState(false);
  const [editingIng, setEditingIng] = useState<Ingredient | null>(null);
  const [stockPopover, setStockPopover] = useState<string | null>(null); // ingredient id
  const [selectedIng, setSelectedIng] = useState<string | null>(null); // for row detail
  const [sortField, setSortField] = useState<"name" | "stock" | "cost">("name");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const { listRef: catListRef, pillRef: catPillRef } = useTabPill<HTMLDivElement>();
  const listPhase = useSkeletonHandoff(loading);

  // ── Data loading ─────────────────────────────────────────────────────────────

  async function loadData() {
    setLoading(true);
    const [ingsResult, recipesResult, openBatches] = await Promise.all([
      sb.from("ingredients").select("*").eq("outlet_id", outletId).order("name"),
      sb
        .from("recipes")
        .select(`*, recipe_ingredients(*, ingredients(*)), menu_items(name)`)
        .eq("organization_id", orgId)
        .eq("is_active", true),
      loadOpenBatches(sb, outletId),
    ]);
    setBatches(openBatches);

    if (ingsResult.error) toast.error("Failed to load ingredients");
    else setIngredients((ingsResult.data as Ingredient[]) ?? []);

    if (!recipesResult.error) {
      setRecipes((recipesResult.data as RecipeWithIngredients[]) ?? []);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId, outletId]);

  // ── Stats ─────────────────────────────────────────────────────────────────────

  const stats = useMemo(() => {
    const lowStockCount = ingredients.filter(
      (i) => i.current_stock <= i.min_stock
    ).length;
    const totalValue = ingredients.reduce(
      (acc, i) => acc + i.current_stock * i.cost_per_unit,
      0
    );
    const nearExpiryCount = ingredients.filter(isNearExpiry).length;
    return { total: ingredients.length, lowStockCount, totalValue, nearExpiryCount };
  }, [ingredients]);

  // ── Filtered + sorted list ────────────────────────────────────────────────────

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return ingredients
      .filter((i) => {
        const matchSearch =
          i.name.toLowerCase().includes(q) ||
          (i.supplier ?? "").toLowerCase().includes(q);
        const matchCat =
          activeCategory === "all" ||
          (activeCategory === "expiring" ? isNearExpiry(i) : i.category === activeCategory);
        return matchSearch && matchCat;
      })
      .sort((a, b) => {
        // Near expiry: soonest first
        if (activeCategory === "expiring") return (a.expiry_date ?? "").localeCompare(b.expiry_date ?? "");
        let val = 0;
        if (sortField === "name") val = a.name.localeCompare(b.name);
        else if (sortField === "stock") val = a.current_stock - b.current_stock;
        else if (sortField === "cost") val = a.cost_per_unit - b.cost_per_unit;
        return sortDir === "asc" ? val : -val;
      });
  }, [ingredients, search, activeCategory, sortField, sortDir]);

  // ── Recipe usage for selected ingredient ─────────────────────────────────────

  const selectedIngredient = ingredients.find((i) => i.id === selectedIng) ?? null;

  const selectedIngRecipes = useMemo(() => {
    if (!selectedIng) return [];
    return recipes.filter((r) =>
      r.recipe_ingredients.some((ri) => ri.ingredient_id === selectedIng)
    );
  }, [selectedIng, recipes]);

  // ── CRUD ──────────────────────────────────────────────────────────────────────

  /** With batches, expiry_date is kept by the database (earliest open batch); the item stores a shelf life */
  function batchFields(form: typeof BLANK_FORM) {
    if (batches === null) return { expiry_date: form.expiry_date || null };
    const days = form.shelf_life_days === "" ? null : Math.max(0, Math.round(Number(form.shelf_life_days)));
    return { shelf_life_days: Number.isFinite(days) ? days : null };
  }

  async function saveIngredient(form: typeof BLANK_FORM) {
    if (editingIng) {
      const { error } = await sb
        .from("ingredients")
        .update({
          name: form.name,
          category: form.category,
          unit: form.unit,
          current_stock: form.current_stock,
          min_stock: form.min_stock,
          cost_per_unit: form.cost_per_unit,
          supplier: form.supplier || null,
          notes: form.notes || null,
          ...batchFields(form),
          updated_at: new Date().toISOString(),
        })
        .eq("id", editingIng.id);
      if (error) { toast.error("Update failed: " + error.message); return; }
      toast.success("Ingredient updated");
    } else {
      const { error } = await sb.from("ingredients").insert({
        outlet_id: outletId,
        organization_id: orgId,
        name: form.name,
        category: form.category,
        unit: form.unit,
        current_stock: form.current_stock,
        min_stock: form.min_stock,
        cost_per_unit: form.cost_per_unit,
        supplier: form.supplier || null,
        notes: form.notes || null,
        ...batchFields(form),
      });
      if (error) { toast.error("Failed to add: " + error.message); return; }
      toast.success(`${form.name} added`);
    }
    setShowPanel(false);
    setEditingIng(null);
    await loadData();
  }

  async function deleteIngredient(ing: Ingredient) {
    if (!confirm(`Delete "${ing.name}"? This cannot be undone.`)) return;
    const { error } = await sb.from("ingredients").delete().eq("id", ing.id);
    if (error) toast.error("Delete failed");
    else { toast.success("Ingredient deleted"); await loadData(); }
  }

  async function updateStock(id: string, newStock: number) {
    const { error } = await sb
      .from("ingredients")
      .update({ current_stock: newStock, updated_at: new Date().toISOString() })
      .eq("id", id);
    if (error) toast.error("Stock update failed");
    else {
      toast.success("Stock updated");
      setIngredients((prev) =>
        prev.map((i) => (i.id === id ? { ...i, current_stock: newStock } : i))
      );
    }
  }

  function toggleSort(field: "name" | "stock" | "cost") {
    if (sortField === field) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortField(field); setSortDir("asc"); }
  }

  function SortIcon({ field }: { field: "name" | "stock" | "cost" }) {
    if (sortField !== field) return null;
    return sortDir === "asc" ? <ChevronUp className="size-3" /> : <ChevronDown className="size-3" />;
  }

  // ── Render ────────────────────────────────────────────────────────────────────

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <Topbar
        title="Inventory"
        subtitle={
          loading
            ? "Loading…"
            : `${stats.total} ingredients · ${stats.lowStockCount} low stock · ${stats.nearExpiryCount} near expiry`
        }
      >
        <Button
          size="sm"
          className="h-8 gap-1.5 text-xs"
          onClick={() => { setEditingIng(null); setShowPanel(true); }}
        >
          <Plus className="size-3" /> Add Ingredient
        </Button>
      </Topbar>

      <div className="flex flex-1 overflow-hidden">
        {/* ── Left panel (40%) ─────────────────────────────────────────────────── */}
        <div className="w-[40%] min-w-0 flex flex-col border-r overflow-hidden">
          {/* Stats row */}
          <div className="grid grid-cols-4 divide-x border-b shrink-0">
            {[
              { label: "Total", value: stats.total, icon: Package, color: "" },
              {
                label: "Low Stock",
                value: stats.lowStockCount,
                icon: AlertTriangle,
                color: stats.lowStockCount > 0 ? "text-amber-500" : "text-muted-foreground",
              },
              {
                label: "Value",
                value: `₹${stats.totalValue.toFixed(0)}`,
                icon: null,
                color: "",
              },
            ].map((s) => (
              <div key={s.label} className="p-3 text-center">
                <div className={cn("text-base font-bold tabular-nums", s.color)}>
                  {s.value}
                </div>
                <div className="text-[12px] text-muted-foreground mt-0.5">{s.label}</div>
              </div>
            ))}
            <button
              onClick={() => setActiveCategory(activeCategory === "expiring" ? "all" : "expiring")}
              aria-pressed={activeCategory === "expiring"}
              className={cn("p-3 text-center hover:bg-muted/60 transition-colors", activeCategory === "expiring" && "bg-muted")}
            >
              <div className={cn("text-base font-bold tabular-nums", stats.nearExpiryCount > 0 ? "text-red-600 dark:text-red-400" : "text-muted-foreground")}>
                {stats.nearExpiryCount}
              </div>
              <div className="text-[12px] text-muted-foreground mt-0.5">Near expiry</div>
            </button>
          </div>

          {/* Category filter tabs */}
          <div ref={catListRef} className="relative flex items-center gap-1 px-3 py-2 border-b overflow-x-auto shrink-0 scrollbar-none">
            <span ref={catPillRef} aria-hidden className="tab-pill bg-foreground [--pill-radius:9999px]" />
            <button
              onClick={() => setActiveCategory("all")}
              aria-pressed={activeCategory === "all"}
              className={cn(
                "press-squash relative z-10 shrink-0 px-2.5 py-1 rounded-full text-[13px] font-medium transition-colors duration-200",
                activeCategory === "all"
                  ? "text-background"
                  : "text-muted-foreground hover:bg-muted"
              )}
            >
              All
            </button>
            <button
              onClick={() => setActiveCategory("expiring")}
              aria-pressed={activeCategory === "expiring"}
              className={cn(
                "press-squash relative z-10 shrink-0 px-2.5 py-1 rounded-full text-[13px] font-medium transition-colors duration-200 inline-flex items-center gap-1.5",
                activeCategory === "expiring"
                  ? "text-background"
                  : "text-red-600 dark:text-red-400 hover:bg-muted"
              )}
            >
              Near expiry
              {stats.nearExpiryCount > 0 && (
                <span className={cn("min-w-4 h-4 px-1 rounded-full text-[10px] leading-4 tabular-nums", activeCategory === "expiring" ? "bg-background/20" : "bg-red-100 dark:bg-red-900/40")}>
                  {stats.nearExpiryCount}
                </span>
              )}
            </button>
            {CATEGORIES.map((cat) => (
              <button
                key={cat.value}
                onClick={() => setActiveCategory(cat.value)}
                aria-pressed={activeCategory === cat.value}
                className={cn(
                  "press-squash relative z-10 shrink-0 px-2.5 py-1 rounded-full text-[13px] font-medium transition-colors duration-200",
                  activeCategory === cat.value
                    ? "text-background"
                    : "text-muted-foreground hover:bg-muted"
                )}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Search */}
          <div className="px-3 py-2 border-b shrink-0">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
              <Input
                placeholder="Search ingredients…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 h-8 text-sm"
              />
            </div>
          </div>

          {/* Table */}
          <div className="flex-1 overflow-y-auto">
            {listPhase !== "content" ? (
              <div className="divide-y" aria-busy="true">
                {listPhase === "skeleton" && Array.from({ length: 9 }, (_, i) => (
                  <div key={i} className="flex items-center gap-3 px-4 py-3">
                    <Skeleton className="h-4 flex-1" style={{ maxWidth: `${45 + ((i * 23) % 40)}%` }} />
                    <Skeleton className="h-5 w-16 rounded-full" />
                    <Skeleton className="h-4 w-14" />
                    <Skeleton className="h-4 w-12 hidden lg:block" />
                  </div>
                ))}
              </div>
            ) : filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center px-6">
                <Package className="size-8 text-muted-foreground mb-3" />
                <p className="text-sm font-medium mb-1">
                  {ingredients.length === 0 ? "No ingredients yet" : activeCategory === "expiring" ? "Nothing near expiry" : "No results found"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {ingredients.length === 0
                    ? "Click \"Add Ingredient\" to get started"
                    : activeCategory === "expiring"
                      ? "Nothing is expired or expiring in the next 5 days. Set an expiry date when you edit an item."
                      : "Try a different search or category"}
                </p>
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-background z-10">
                  <tr className="border-b">
                    <th
                      className="text-left px-3 py-2 text-[13px] font-medium text-muted-foreground cursor-pointer hover:text-foreground"
                      onClick={() => toggleSort("name")}
                    >
                      <span className="inline-flex items-center gap-0.5">
                        Name <SortIcon field="name" />
                      </span>
                    </th>
                    <th className="text-left px-2 py-2 text-[13px] font-medium text-muted-foreground">
                      Cat.
                    </th>
                    <th
                      className="text-right px-2 py-2 text-[13px] font-medium text-muted-foreground cursor-pointer hover:text-foreground"
                      onClick={() => toggleSort("stock")}
                    >
                      <span className="inline-flex items-center gap-0.5 justify-end">
                        Stock <SortIcon field="stock" />
                      </span>
                    </th>
                    <th
                      className="text-right px-2 py-2 text-[13px] font-medium text-muted-foreground cursor-pointer hover:text-foreground hidden lg:table-cell"
                      onClick={() => toggleSort("cost")}
                    >
                      <span className="inline-flex items-center gap-0.5 justify-end">
                        Cost <SortIcon field="cost" />
                      </span>
                    </th>
                    <th className="w-16 px-2 py-2" />
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filtered.map((ing) => {
                    const status = stockStatus(ing);
                    const catMeta = getCategoryMeta(ing.category);
                    const isSelected = selectedIng === ing.id;
                    return (
                      <tr
                        key={ing.id}
                        onClick={() => setSelectedIng(isSelected ? null : ing.id)}
                        className={cn(
                          "hover:bg-muted/30 transition-colors cursor-pointer",
                          isSelected && "bg-muted/40"
                        )}
                      >
                        {/* Name */}
                        <td className="px-3 py-2.5">
                          <div className="text-xs font-medium leading-tight">{ing.name}</div>
                          {ing.supplier && (
                            <div className="text-[12px] text-muted-foreground">{ing.supplier}</div>
                          )}
                          <ExpiryBadge expiry_date={ing.expiry_date} />
                        </td>

                        {/* Category badge */}
                        <td className="px-2 py-2.5">
                          <span
                            className={cn(
                              "inline-block px-1.5 py-0.5 rounded-md text-[11px] font-semibold whitespace-nowrap",
                              catMeta.color
                            )}
                          >
                            {catMeta.label}
                          </span>
                        </td>

                        {/* Stock */}
                        <td className="px-2 py-2.5 text-right">
                          <div className="relative inline-block">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setStockPopover(stockPopover === ing.id ? null : ing.id);
                              }}
                              aria-expanded={stockPopover === ing.id}
                              aria-haspopup="dialog"
                              className={cn(
                                "text-xs font-semibold tabular-nums px-1.5 py-0.5 rounded hover:bg-muted transition-colors",
                                status === "ok" && "text-emerald-600",
                                status === "low" && "text-amber-500",
                                status === "out" && "text-red-500"
                              )}
                            >
                              {ing.current_stock}
                              <span className="text-[11px] font-normal text-muted-foreground ml-0.5">
                                /{ing.min_stock}{ing.unit}
                              </span>
                            </button>
                            {stockPopover === ing.id && (
                              <StockPopover
                                ingredient={ing}
                                onClose={() => setStockPopover(null)}
                                onSave={(newStock) => updateStock(ing.id, newStock)}
                              />
                            )}
                          </div>
                        </td>

                        {/* Cost */}
                        <td className="px-2 py-2.5 text-right text-[13px] tabular-nums text-muted-foreground hidden lg:table-cell">
                          ₹{ing.cost_per_unit.toFixed(2)}
                        </td>

                        {/* Actions */}
                        <td className="px-2 py-2.5">
                          <div className="flex items-center gap-0.5 justify-end">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingIng(ing);
                                setShowPanel(true);
                              }}
                              aria-label={`Edit ${ing.name}`}
                              className="p-1 rounded hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
                            >
                              <Pencil className="size-3" aria-hidden="true" />
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteIngredient(ing);
                              }}
                              aria-label={`Delete ${ing.name}`}
                              className="p-1 rounded hover:bg-destructive/10 transition-colors text-muted-foreground hover:text-destructive"
                            >
                              <Trash2 className="size-3" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {/* Selected ingredient recipe usage */}
          {selectedIng && (
            <div className="border-t shrink-0 max-h-[45%] overflow-y-auto bg-muted/20 p-3 space-y-4">
              {batches !== null && selectedIngredient && (
                <BatchList
                  ingredient={selectedIngredient}
                  batches={batches.filter((b) => b.ingredient_id === selectedIng)}
                  staff={{ id: staffId ?? null, name: staffName ?? "" }}
                  onChanged={() => void loadData()}
                />
              )}
              <div>
              <div className="flex items-center justify-between mb-2">
                <p className="text-[13px] font-semibold">
                  Used in {selectedIngRecipes.length} recipe{selectedIngRecipes.length !== 1 ? "s" : ""}
                </p>
                <button
                  onClick={() => setSelectedIng(null)}
                  aria-label="Close recipe usage"
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3" aria-hidden="true" />
                </button>
              </div>
              {selectedIngRecipes.length === 0 ? (
                <p className="text-[13px] text-muted-foreground">Not used in any active recipe.</p>
              ) : (
                <div className="space-y-1">
                  {selectedIngRecipes.map((r) => {
                    const ri = r.recipe_ingredients.find(
                      (x) => x.ingredient_id === selectedIng
                    );
                    return (
                      <div key={r.id} className="flex items-center justify-between text-[13px]">
                        <span className="font-medium">{r.name}</span>
                        {ri && (
                          <span className="text-muted-foreground">
                            {ri.quantity_per_portion}{ri.unit} / portion
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
              </div>
            </div>
          )}
        </div>

        {/* ── Right panel (60%) ─────────────────────────────────────────────────── */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Panel header */}
          <div className="flex items-center gap-2 px-5 py-3 border-b shrink-0">
            <Sparkles className="size-4 text-violet-500" />
            <div>
              <h2 className="text-sm font-semibold">Portions Possible from Current Stock</h2>
              <p className="text-[13px] text-muted-foreground">
                {loading
                  ? "Loading recipes…"
                  : `${recipes.length} active recipe${recipes.length !== 1 ? "s" : ""}`}
              </p>
            </div>
          </div>

          {listPhase !== "content" ? (
            <div className="flex-1 p-4 space-y-3" aria-busy="true">
              {listPhase === "skeleton" && Array.from({ length: 3 }, (_, i) => (
                <div key={i} className="border rounded-xl p-4 space-y-3 bg-card">
                  <div className="flex justify-between"><Skeleton className="h-4 w-36" /><Skeleton className="h-6 w-10" /></div>
                  <Skeleton className="h-3.5 w-44" />
                  <Skeleton className="h-1.5 w-full" />
                  <div className="space-y-2 pt-2"><Skeleton className="h-3 w-full" /><Skeleton className="h-3 w-5/6" /><Skeleton className="h-3 w-4/6" /></div>
                </div>
              ))}
            </div>
          ) : (
            <div className="handoff-in flex-1 flex flex-col overflow-hidden"><PortionsPanel recipes={recipes} /></div>
          )}
        </div>
      </div>

      {/* ── Add / Edit panel ───────────────────────────────────────────────────── */}
      {showPanel && (
        <IngredientPanel
          editing={editingIng}
          batchesOn={batches !== null}
          onClose={() => { setShowPanel(false); setEditingIng(null); }}
          onSave={saveIngredient}
        />
      )}
    </div>
  );
}
