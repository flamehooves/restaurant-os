"use client";

// Tea Shop edition: one simple page for stock (milk, tea powder, batter…) and
// per-item recipes ("1 Masala Chai = 120 ml milk + 4 g tea powder + 8 g sugar").
// A recipe can also be entered as a batch ("10 L milk + 200 g sugar makes 40 cups");
// the per-cup amounts are worked out and saved, so stock deduction is unchanged.
// Stock goes down automatically on every counter sale (migration 017).

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, Loader2, Minus, Pencil, Plus, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useOrg } from "@/contexts/org-context";
import { createClient } from "@/lib/supabase/client";
import { Topbar } from "@/components/layout/topbar";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { portionsFromStock, toBaseUnit } from "@/lib/portions";
import { limitMessage } from "@/lib/plans";

type Unit = "litres" | "ml" | "kg" | "g" | "pieces" | "packets";
const STOCK_UNITS: Unit[] = ["litres", "kg", "g", "ml", "pieces", "packets"];

interface Ingredient { id: string; name: string; unit: Unit; current_stock: number; min_stock: number; cost_per_unit: number; }
interface RecipeRow { ingredient_id: string; quantity_per_portion: number; unit: string; }
interface MenuRow { id: string; name: string; price: number; recipeId: string | null; rows: RecipeRow[]; }

/** Starter stock items for a tea stall — one tap to add */
const PRESETS: { name: string; unit: Unit; min: number }[] = [
  { name: "Milk", unit: "litres", min: 5 },
  { name: "Tea powder", unit: "kg", min: 0.5 },
  { name: "Coffee powder", unit: "kg", min: 0.25 },
  { name: "Sugar", unit: "kg", min: 1 },
  { name: "Dosa batter", unit: "kg", min: 2 },
  { name: "Ginger", unit: "kg", min: 0.2 },
  { name: "Cardamom", unit: "g", min: 50 },
  { name: "Paper cups", unit: "pieces", min: 100 },
];

/** Units a recipe may use for an ingredient stocked in `u` */
function recipeUnits(u: string): string[] {
  if (u === "litres" || u === "ml") return ["ml", "litres"];
  if (u === "kg" || u === "g") return ["g", "kg"];
  return [u];
}
const fmt = (n: number) => Number(n.toFixed(3)).toString();

type Amount = { qty: number; unit: string };
/** Amount per serving from a batch amount: litres/kg become ml/g so small numbers stay readable */
function perServing(batch: Amount, servings: number): Amount {
  if (!(servings > 0) || !(batch.qty > 0)) return { qty: 0, unit: batch.unit };
  const unit = batch.unit === "litres" ? "ml" : batch.unit === "kg" ? "g" : batch.unit;
  const qty = (unit === batch.unit ? batch.qty : toBaseUnit(batch.qty, batch.unit)) / servings;
  return { qty: Number(qty.toFixed(3)), unit };
}
/** Quick add amounts per stock unit */
const quickAdds = (u: string) => u === "litres" || u === "kg" ? [1, 5] : u === "g" || u === "ml" ? [100, 500] : [10, 50];

export default function StockPage() {
  const { orgId, outletId, businessType } = useOrg();
  const [tab, setTab] = useState<"stock" | "recipes">("stock");
  const [ings, setIngs] = useState<Ingredient[]>([]);
  const [menu, setMenu] = useState<MenuRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [editIng, setEditIng] = useState<Partial<Ingredient> | null>(null);
  const [editRecipe, setEditRecipe] = useState<MenuRow | null>(null);

  const load = useCallback(async () => {
    const sb = createClient();
    const [{ data: i }, { data: m }, { data: r }] = await Promise.all([
      sb.from("ingredients").select("*").eq("outlet_id", outletId).order("name"),
      sb.from("menu_items").select("id, name, price").eq("organization_id", orgId).order("item_code"),
      sb.from("recipes").select("id, menu_item_id, recipe_ingredients(ingredient_id, quantity_per_portion, unit)").eq("organization_id", orgId),
    ]);
    const recipes = (r ?? []) as { id: string; menu_item_id: string | null; recipe_ingredients: RecipeRow[] }[];
    return {
      ings: ((i ?? []) as Record<string, unknown>[]).map(x => ({
        id: x.id as string, name: x.name as string, unit: x.unit as Unit,
        current_stock: Number(x.current_stock ?? 0), min_stock: Number(x.min_stock ?? 0), cost_per_unit: Number(x.cost_per_unit ?? 0),
      })),
      menu: ((m ?? []) as { id: string; name: string; price: number }[]).map(x => {
        const rec = recipes.find(rr => rr.menu_item_id === x.id);
        return { id: x.id, name: x.name, price: Number(x.price), recipeId: rec?.id ?? null, rows: rec?.recipe_ingredients ?? [] };
      }),
    };
  }, [orgId, outletId]);

  const refresh = useCallback(async () => {
    const d = await load();
    setIngs(d.ings); setMenu(d.menu); setLoading(false);
  }, [load]);

  useEffect(() => {
    if (!orgId || !outletId) return;
    let cancelled = false;
    load().then(d => { if (!cancelled) { setIngs(d.ings); setMenu(d.menu); setLoading(false); } });
    // Stock changes on every sale — keep this screen live
    const sb = createClient();
    const ch = sb.channel(`stock-${outletId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "ingredients", filter: `outlet_id=eq.${outletId}` },
        () => load().then(d => { if (!cancelled) setIngs(d.ings); }))
      .subscribe();
    return () => { cancelled = true; sb.removeChannel(ch); };
  }, [orgId, outletId, load]);

  const low = ings.filter(i => i.min_stock > 0 && i.current_stock <= i.min_stock);
  const ingById = useMemo(() => new Map(ings.map(i => [i.id, i])), [ings]);

  async function adjust(i: Ingredient, delta: number) {
    const next = Math.max(0, i.current_stock + delta);
    setIngs(prev => prev.map(x => x.id === i.id ? { ...x, current_stock: next } : x));
    const { error } = await createClient().from("ingredients").update({ current_stock: next, updated_at: new Date().toISOString() }).eq("id", i.id);
    if (error) { toast.error(error.message); void refresh(); }
  }

  async function addPreset(p: typeof PRESETS[number]) {
    const msg = limitMessage(businessType, "ingredients", ings.length);
    if (msg) { toast.error(msg); return; }
    const { error } = await createClient().from("ingredients").insert({
      outlet_id: outletId, organization_id: orgId, name: p.name, unit: p.unit, min_stock: p.min, current_stock: 0, category: "other",
    });
    if (error) toast.error(error.message); else { toast.success(`${p.name} added — set today's stock`); void refresh(); }
  }

  const missingPresets = PRESETS.filter(p => !ings.some(i => i.name.toLowerCase() === p.name.toLowerCase()));

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <Topbar title="Stock & Recipes" subtitle="Stock goes down automatically with every sale" />
      <div className="px-3 sm:px-6 pt-3 shrink-0 flex items-center gap-3">
        <SegmentedControl
          ariaLabel="Section"
          value={tab}
          onChange={setTab}
          options={[
            { value: "stock", label: "Stock", badge: low.length ? <span className="ml-1 min-w-4 h-4 px-1 rounded-full bg-red-500 text-white text-[11px] font-bold inline-flex items-center justify-center">{low.length}</span> : undefined },
            { value: "recipes", label: "Recipes" },
          ]}
        />
        {tab === "stock" && (
          <Button size="sm" className="ml-auto h-9 gap-1.5" onClick={() => {
            const msg = limitMessage(businessType, "ingredients", ings.length);
            if (msg) toast.error(msg); else setEditIng({ unit: "kg", current_stock: 0, min_stock: 0, cost_per_unit: 0 });
          }}>
            <Plus className="size-4" /> Add item
          </Button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-4">
        {loading ? (
          <div className="py-16 flex justify-center"><Loader2 className="size-5 animate-spin text-muted-foreground" /></div>
        ) : tab === "stock" ? (
          <div className="space-y-4 max-w-4xl">
            {low.length > 0 && (
              <div className="flex gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-400">
                <AlertTriangle className="size-4 shrink-0 mt-0.5" />
                <span><b>Running low:</b> {low.map(i => `${i.name} (${fmt(i.current_stock)} ${i.unit})`).join(", ")}</span>
              </div>
            )}

            {ings.length === 0 && (
              <p className="text-sm text-muted-foreground">Add what you buy every day — tap a suggestion below.</p>
            )}

            <div className="grid sm:grid-cols-2 gap-3">
              {ings.map(i => {
                const isLow = i.min_stock > 0 && i.current_stock <= i.min_stock;
                return (
                  <div key={i.id} className={cn("rounded-2xl border bg-card p-4", isLow && "border-red-300 dark:border-red-900")}>
                    <div className="flex items-start gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold truncate">{i.name}</p>
                        <p className={cn("text-2xl font-bold tabular-nums leading-tight", isLow && "text-red-600 dark:text-red-400")}>
                          {fmt(i.current_stock)} <span className="text-sm font-medium text-muted-foreground">{i.unit}</span>
                        </p>
                        {i.min_stock > 0 && <p className="text-xs text-muted-foreground">Reorder below {fmt(i.min_stock)} {i.unit}</p>}
                      </div>
                      <button onClick={() => setEditIng(i)} className="size-8 inline-flex items-center justify-center rounded-md text-muted-foreground hover:bg-muted" aria-label={`Edit ${i.name}`}>
                        <Pencil className="size-4" />
                      </button>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {quickAdds(i.unit).map(a => (
                        <Button key={a} variant="outline" size="sm" className="h-9 gap-1" onClick={() => adjust(i, a)}>
                          <Plus className="size-3.5" />{a} {i.unit === "litres" ? "L" : i.unit}
                        </Button>
                      ))}
                      <Button variant="ghost" size="sm" className="h-9 gap-1 text-muted-foreground" onClick={() => adjust(i, -quickAdds(i.unit)[0])}>
                        <Minus className="size-3.5" />{quickAdds(i.unit)[0]}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>

            {missingPresets.length > 0 && (
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-2">Quick add</p>
                <div className="flex flex-wrap gap-2">
                  {missingPresets.map(p => (
                    <button key={p.name} onClick={() => addPreset(p)}
                      className="press-squash h-9 px-3 rounded-full border text-sm hover:bg-muted inline-flex items-center gap-1.5">
                      <Plus className="size-3.5" />{p.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-2 max-w-4xl">
            {ings.length === 0 && (
              <p className="text-sm text-muted-foreground mb-2">Add stock items first, then say what each menu item uses.</p>
            )}
            {menu.map(m => {
              const rows = m.rows.filter(r => ingById.has(r.ingredient_id));
              const { portions, limitedBy } = portionsFromStock(rows.map(r => ({
                quantity_per_portion: Number(r.quantity_per_portion), unit: r.unit,
                ingredients: ingById.get(r.ingredient_id) ?? null,
              })));
              return (
                <button key={m.id} onClick={() => setEditRecipe(m)} disabled={!ings.length}
                  className="w-full text-left rounded-2xl border bg-card p-4 flex items-center gap-3 hover:border-foreground/30 disabled:opacity-60">
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold">{m.name}</p>
                    <p className="text-sm text-muted-foreground truncate">
                      {rows.length
                        ? rows.map(r => `${fmt(Number(r.quantity_per_portion))} ${r.unit} ${ingById.get(r.ingredient_id)?.name}`).join(" · ")
                        : "No recipe yet — tap to add"}
                    </p>
                  </div>
                  {rows.length > 0 && (
                    <div className="text-right shrink-0">
                      <p className={cn("text-xl font-bold tabular-nums leading-tight", portions < 10 && "text-red-600 dark:text-red-400")}>{portions}</p>
                      <p className="text-[12px] text-muted-foreground">can make{portions < 10 && limitedBy ? ` · ${limitedBy}` : ""}</p>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <IngredientDialog
        value={editIng}
        onClose={() => setEditIng(null)}
        onSaved={() => { setEditIng(null); void refresh(); }}
        orgId={orgId}
        outletId={outletId}
      />
      <RecipeDialog
        item={editRecipe}
        ingredients={ings}
        orgId={orgId}
        onClose={() => setEditRecipe(null)}
        onSaved={() => { setEditRecipe(null); void refresh(); }}
      />
    </div>
  );
}

// ─── Add / edit a stock item ──────────────────────────────────────────────────

function IngredientDialog({ value, onClose, onSaved, orgId, outletId }: {
  value: Partial<Ingredient> | null; onClose: () => void; onSaved: () => void; orgId: string; outletId: string;
}) {
  const [form, setForm] = useState<Partial<Ingredient>>({});
  const [formFor, setFormFor] = useState<Partial<Ingredient> | null>(null);
  const [busy, setBusy] = useState(false);
  if (value !== formFor) { setFormFor(value); setForm(value ?? {}); }
  if (!value) return null;
  const isNew = !value.id;

  async function save() {
    if (!form.name?.trim()) { toast.error("Give it a name"); return; }
    setBusy(true);
    const sb = createClient();
    const payload = {
      name: form.name.trim(), unit: form.unit ?? "kg",
      current_stock: Number(form.current_stock ?? 0), min_stock: Number(form.min_stock ?? 0),
      cost_per_unit: Number(form.cost_per_unit ?? 0), updated_at: new Date().toISOString(),
    };
    const { error } = isNew
      ? await sb.from("ingredients").insert({ ...payload, outlet_id: outletId, organization_id: orgId, category: "other" })
      : await sb.from("ingredients").update(payload).eq("id", value!.id!);
    setBusy(false);
    if (error) toast.error(error.message); else { toast.success(isNew ? "Added" : "Saved"); onSaved(); }
  }

  async function remove() {
    if (!value?.id || !confirm(`Delete ${value.name}? Recipes using it will lose this ingredient.`)) return;
    const { error } = await createClient().from("ingredients").delete().eq("id", value.id);
    if (error) toast.error(error.message); else onSaved();
  }

  return (
    <Dialog open onOpenChange={o => { if (!o) onClose(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isNew ? "Add stock item" : `Edit ${value.name}`}</DialogTitle>
          <DialogDescription>What you buy and use, e.g. milk in litres or tea powder in kg.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="space-y-1.5">
            <Label className="text-xs">Name</Label>
            <Input value={form.name ?? ""} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Milk" className="h-10" autoFocus />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Measured in</Label>
              <select value={form.unit ?? "kg"} onChange={e => setForm(f => ({ ...f, unit: e.target.value as Unit }))}
                className="w-full h-10 rounded-md border bg-background px-3 text-sm">
                {STOCK_UNITS.map(u => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">In stock now</Label>
              <Input type="number" min={0} step="any" value={form.current_stock ?? ""} onChange={e => setForm(f => ({ ...f, current_stock: Number(e.target.value) }))} className="h-10" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Warn me below</Label>
              <Input type="number" min={0} step="any" value={form.min_stock ?? ""} onChange={e => setForm(f => ({ ...f, min_stock: Number(e.target.value) }))} className="h-10" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Cost per {form.unit ?? "kg"} (₹)</Label>
              <Input type="number" min={0} step="any" value={form.cost_per_unit ?? ""} onChange={e => setForm(f => ({ ...f, cost_per_unit: Number(e.target.value) }))} className="h-10" />
            </div>
          </div>
        </div>
        <DialogFooter>
          {!isNew && (
            <Button variant="ghost" className="text-red-600 sm:mr-auto gap-1.5" onClick={remove}><Trash2 className="size-4" />Delete</Button>
          )}
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={busy}>{busy ? <Loader2 className="size-4 animate-spin" /> : "Save"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── What one menu item uses ──────────────────────────────────────────────────

function RecipeDialog({ item, ingredients, orgId, onClose, onSaved }: {
  item: MenuRow | null; ingredients: Ingredient[]; orgId: string; onClose: () => void; onSaved: () => void;
}) {
  const [rows, setRows] = useState<RecipeRow[]>([]);
  const [rowsFor, setRowsFor] = useState<MenuRow | null>(null);
  const [busy, setBusy] = useState(false);
  // "batch": rows hold what goes into one batch, and `servings` is how many it makes
  const [mode, setMode] = useState<"serving" | "batch">("serving");
  const [servings, setServings] = useState(0);
  if (item !== rowsFor) {
    setRowsFor(item);
    setRows(item?.rows.map(r => ({ ...r, quantity_per_portion: Number(r.quantity_per_portion) })) ?? []);
    setMode("serving");
    setServings(0);
  }
  if (!item) return null;

  /** The rows as they will be saved: per serving */
  const perRows: RecipeRow[] = mode === "serving" ? rows : rows.map(r => {
    const a = perServing({ qty: r.quantity_per_portion, unit: r.unit }, servings);
    return { ...r, quantity_per_portion: a.qty, unit: a.unit };
  });

  function switchMode(next: "serving" | "batch") {
    if (next === mode) return;
    if (next === "batch") {
      // Keep any amounts already typed: they become a batch of `servings` (if known)
      const n = servings > 0 ? servings : 0;
      setRows(rs => rs.map(r => n ? { ...r, quantity_per_portion: Number((r.quantity_per_portion * n).toFixed(3)) } : { ...r, quantity_per_portion: 0 }));
    } else {
      setRows(perRows);
    }
    setMode(next);
  }

  const byId = new Map(ingredients.map(i => [i.id, i]));
  const unused = ingredients.filter(i => !rows.some(r => r.ingredient_id === i.id));
  const cost = perRows.reduce((s, r) => {
    const ing = byId.get(r.ingredient_id);
    if (!ing) return s;
    return s + (toBaseUnit(r.quantity_per_portion, r.unit) / toBaseUnit(1, ing.unit)) * ing.cost_per_unit;
  }, 0);

  async function save() {
    if (mode === "batch" && !(servings > 0)) { toast.error("Enter how many the batch makes"); return; }
    setBusy(true);
    const sb = createClient();
    let recipeId = item!.recipeId;
    if (!recipeId) {
      const { data, error } = await sb.from("recipes").insert({
        organization_id: orgId, menu_item_id: item!.id, name: item!.name, serving_size: "1", is_active: true,
      }).select("id").single();
      if (error || !data) { setBusy(false); toast.error(error?.message ?? "Couldn't save"); return; }
      recipeId = data.id as string;
    }
    await sb.from("recipe_ingredients").delete().eq("recipe_id", recipeId);
    const clean = perRows.filter(r => r.ingredient_id && r.quantity_per_portion > 0);
    if (clean.length) {
      const { error } = await sb.from("recipe_ingredients").insert(clean.map(r => ({ ...r, recipe_id: recipeId })));
      if (error) { setBusy(false); toast.error(error.message); return; }
    }
    setBusy(false);
    toast.success(`${item!.name} recipe saved`);
    onSaved();
  }

  return (
    <Dialog open onOpenChange={o => { if (!o) onClose(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{mode === "serving" ? `1 ${item.name} uses…` : `A batch of ${item.name} uses…`}</DialogTitle>
          <DialogDescription>
            {mode === "serving"
              ? "Each sale takes these amounts out of stock."
              : "Enter what goes into one batch and how many it makes. We work out the amount per serving."}
          </DialogDescription>
        </DialogHeader>
        <SegmentedControl
          value={mode}
          onChange={switchMode}
          ariaLabel="How to enter the recipe"
          options={[{ value: "serving", label: "Per serving" }, { value: "batch", label: "By batch" }]}
        />
        <div className="space-y-2">
          {rows.map((r, idx) => {
            const ing = byId.get(r.ingredient_id);
            return (
              <div key={r.ingredient_id + idx} className="flex items-center gap-2">
                <span className="flex-1 min-w-0 truncate text-sm font-medium">{ing?.name ?? "—"}</span>
                <Input type="number" min={0} step="any" value={r.quantity_per_portion || ""} aria-label={`Amount of ${ing?.name}`}
                  onChange={e => setRows(rs => rs.map((x, j) => j === idx ? { ...x, quantity_per_portion: Number(e.target.value) } : x))}
                  className="h-10 w-24" />
                <select value={r.unit} aria-label="Unit"
                  onChange={e => setRows(rs => rs.map((x, j) => j === idx ? { ...x, unit: e.target.value } : x))}
                  className="h-10 rounded-md border bg-background px-2 text-sm">
                  {recipeUnits(ing?.unit ?? r.unit).map(u => <option key={u} value={u}>{u}</option>)}
                </select>
                <button onClick={() => setRows(rs => rs.filter((_, j) => j !== idx))}
                  className="size-9 shrink-0 inline-flex items-center justify-center rounded-md text-muted-foreground hover:bg-muted" aria-label={`Remove ${ing?.name}`}>
                  <X className="size-4" />
                </button>
              </div>
            );
          })}
          {unused.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {unused.map(i => (
                <button key={i.id} onClick={() => setRows(rs => [...rs, { ingredient_id: i.id, quantity_per_portion: 0, unit: recipeUnits(i.unit)[0] }])}
                  className="press-squash h-8 px-3 rounded-full border text-xs hover:bg-muted inline-flex items-center gap-1">
                  <Plus className="size-3" />{i.name}
                </button>
              ))}
            </div>
          )}
          {mode === "batch" && (
            <div className="rounded-xl border bg-muted/40 p-3 space-y-2.5">
              <div className="flex items-center gap-2">
                <Label htmlFor="batch-servings" className="flex-1 text-sm font-medium">This batch makes</Label>
                <Input id="batch-servings" type="number" min={1} step={1} inputMode="numeric" value={servings || ""}
                  onChange={e => setServings(Math.max(0, Math.floor(Number(e.target.value))))}
                  className="h-10 w-24" placeholder="40" />
                <span className="text-sm text-muted-foreground w-[52px]">cups</span>
              </div>
              {servings > 0 && perRows.some(r => r.quantity_per_portion > 0) ? (
                <p className="text-sm">
                  <span className="text-muted-foreground">Each cup uses </span>
                  {perRows.filter(r => r.quantity_per_portion > 0).map(r => `${fmt(r.quantity_per_portion)} ${r.unit} ${byId.get(r.ingredient_id)?.name ?? ""}`).join(" · ")}
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">For example 10 litres milk and 200 g sugar make 40 cups, so each cup uses 250 ml milk and 5 g sugar.</p>
              )}
            </div>
          )}
          {cost > 0 && (
            <p className="text-xs text-muted-foreground pt-1">
              Ingredient cost ≈ ₹{cost.toFixed(2)} · sells for ₹{item.price} · margin ≈ ₹{(item.price - cost).toFixed(2)}
            </p>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={busy}>{busy ? <Loader2 className="size-4 animate-spin" /> : "Save recipe"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
