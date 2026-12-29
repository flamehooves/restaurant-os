"use client";

import { useState, useEffect, useMemo } from "react";
import { Topbar } from "@/components/layout/topbar";
import { useOrg } from "@/contexts/org-context";
import { useRole } from "@/hooks/use-role";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import {
  ChefHat, Plus, Search, Pencil, Trash2, X, Check,
  Loader2, BookOpen, AlertTriangle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";

// ─── Types ───────────────────────────────────────────────────────────────────

interface Ingredient {
  id: string;
  name: string;
  unit: string;
  current_stock: number;
}

interface RecipeIngredient {
  id: string;
  recipe_id: string;
  ingredient_id: string;
  quantity_per_portion: number;
  unit: string;
  notes: string | null;
  ingredients: Ingredient | null;
}

interface MenuItem {
  id: string;
  name: string;
  item_code: number;
}

interface StaffMember {
  id: string;
  name: string;
  role: string;
}

interface RecipeStaffAccess {
  staff_id: string;
}

interface Recipe {
  id: string;
  organization_id: string;
  menu_item_id: string | null;
  name: string;
  description: string | null;
  instructions: string | null;
  serving_size: string | null;
  target_portions: number | null;
  visibility: "admin" | "all" | "specific";
  is_active: boolean;
  created_by: string | null;
  created_at: string;
  recipe_ingredients: RecipeIngredient[];
  menu_items: MenuItem | null;
  recipe_staff_access: RecipeStaffAccess[];
}

// Draft for editing — ingredient rows in the editor
interface IngredientRow {
  id: string; // local UUID for keying
  ingredient_id: string;
  quantity_per_portion: number | string;
  unit: string;
  notes: string;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

// Convert a stock quantity to its base unit (kg→g, litres→ml, rest unchanged)
function toBaseUnit(amount: number, unit: string): number {
  if (unit === "kg") return amount * 1000;
  if (unit === "litres") return amount * 1000;
  return amount;
}

// How many portions can this recipe make given current ingredient stock?
function calcPortions(recipe: Recipe): number {
  if (!recipe.recipe_ingredients?.length) return 0;
  const vals = recipe.recipe_ingredients.map((ri) => {
    const rawStock = ri.ingredients?.current_stock ?? 0;
    const stockUnit = ri.ingredients?.unit ?? ri.unit;
    const stock = toBaseUnit(rawStock, stockUnit);
    const qty = toBaseUnit(Number(ri.quantity_per_portion), ri.unit);
    return qty > 0 ? stock / qty : Infinity;
  });
  const min = Math.min(...vals);
  return isFinite(min) ? Math.floor(min) : 0;
}

function visibilityLabel(v: Recipe["visibility"]) {
  if (v === "admin") return "Admin Only";
  if (v === "all") return "All Staff";
  return "Selected Staff";
}

function visibilityClass(v: Recipe["visibility"]) {
  if (v === "admin") return "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400 border-transparent";
  if (v === "all") return "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 border-transparent";
  return "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 border-transparent";
}

function limitingIngredient(recipe: Recipe): string | null {
  if (!recipe.recipe_ingredients?.length) return null;
  let minPortions = Infinity;
  let limiter: string | null = null;
  for (const ri of recipe.recipe_ingredients) {
    const rawStock = ri.ingredients?.current_stock ?? 0;
    const stockUnit = ri.ingredients?.unit ?? ri.unit;
    const stock = toBaseUnit(rawStock, stockUnit);
    const qty = toBaseUnit(Number(ri.quantity_per_portion), ri.unit);
    if (qty <= 0) continue;
    const p = stock / qty;
    if (p < minPortions) {
      minPortions = p;
      limiter = ri.ingredients?.name ?? ri.ingredient_id;
    }
  }
  return limiter;
}

function newLocalId() {
  return Math.random().toString(36).slice(2);
}

// ─── Tiny Textarea ────────────────────────────────────────────────────────────

function Textarea({
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    />
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function RecipesPage() {
  const { orgId, staffId } = useOrg();
  const { role } = useRole();

  const canManage = role === "owner" || role === "manager";
  const isChef = role === "chef";

  // ── Data ──
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [allIngredients, setAllIngredients] = useState<Ingredient[]>([]);
  const [allStaff, setAllStaff] = useState<StaffMember[]>([]);
  const [allMenuItems, setAllMenuItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);

  // ── UI state ──
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<"all" | "active" | "archived">("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);

  // ── Edit form ──
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editInstructions, setEditInstructions] = useState("");
  const [editServingSize, setEditServingSize] = useState("");
  const [editTargetPortions, setEditTargetPortions] = useState<string>("");
  const [editMenuItemId, setEditMenuItemId] = useState<string>("none");
  const [editIsActive, setEditIsActive] = useState(true);
  const [editIngredients, setEditIngredients] = useState<IngredientRow[]>([]);
  const [editVisibility, setEditVisibility] = useState<Recipe["visibility"]>("admin");
  const [editStaffAccess, setEditStaffAccess] = useState<string[]>([]);

  // ── Fetch data ──
  async function loadData() {
    const sb = createClient();
    setLoading(true);
    try {
      const [recipesRes, ingredientsRes, staffRes, menuRes] = await Promise.all([
        sb
          .from("recipes")
          .select(
            `*, recipe_ingredients(*, ingredients(*)), menu_items(id, name, item_code), recipe_staff_access(staff_id)`
          )
          .eq("organization_id", orgId)
          .order("created_at", { ascending: false }),
        sb
          .from("ingredients")
          .select("id, name, unit, current_stock")
          .eq("organization_id", orgId),
        sb
          .from("staff")
          .select("id, name, role")
          .eq("organization_id", orgId),
        sb
          .from("menu_items")
          .select("id, name, item_code")
          .eq("organization_id", orgId),
      ]);

      if (recipesRes.error) throw recipesRes.error;
      if (ingredientsRes.error) throw ingredientsRes.error;
      if (staffRes.error) throw staffRes.error;
      if (menuRes.error) throw menuRes.error;

      setRecipes((recipesRes.data ?? []) as Recipe[]);
      setAllIngredients(ingredientsRes.data ?? []);
      setAllStaff(staffRes.data ?? []);
      setAllMenuItems(menuRes.data ?? []);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load recipes");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (orgId) loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId]);

  // ── Filtered list ──
  const filtered = useMemo(() => {
    let list = recipes;

    // Chef visibility filter
    if (isChef) {
      list = list.filter(
        (r) =>
          r.visibility === "all" ||
          r.recipe_staff_access.some((a) => a.staff_id === staffId)
      );
    }

    if (filterStatus === "active") list = list.filter((r) => r.is_active);
    if (filterStatus === "archived") list = list.filter((r) => !r.is_active);

    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          r.menu_items?.name.toLowerCase().includes(q)
      );
    }
    return list;
  }, [recipes, search, filterStatus, isChef, staffId]);

  const selectedRecipe = useMemo(
    () => recipes.find((r) => r.id === selectedId) ?? null,
    [recipes, selectedId]
  );

  // ── Start new recipe ──
  function startNew() {
    setIsNew(true);
    setSelectedId(null);
    setEditMode(true);
    setEditName("");
    setEditDescription("");
    setEditInstructions("");
    setEditServingSize("");
    setEditTargetPortions("");
    setEditMenuItemId("none");
    setEditIsActive(true);
    setEditIngredients([]);
    setEditVisibility("admin");
    setEditStaffAccess([]);
  }

  // ── Start editing existing ──
  function startEdit(recipe: Recipe) {
    setIsNew(false);
    setEditMode(true);
    setEditName(recipe.name);
    setEditDescription(recipe.description ?? "");
    setEditInstructions(recipe.instructions ?? "");
    setEditServingSize(recipe.serving_size ?? "");
    setEditTargetPortions(recipe.target_portions != null ? String(recipe.target_portions) : "");
    setEditMenuItemId(recipe.menu_item_id ?? "none");
    setEditIsActive(recipe.is_active);
    setEditIngredients(
      recipe.recipe_ingredients.map((ri) => ({
        id: newLocalId(),
        ingredient_id: ri.ingredient_id,
        quantity_per_portion: ri.quantity_per_portion,
        unit: ri.unit,
        notes: ri.notes ?? "",
      }))
    );
    setEditVisibility(recipe.visibility);
    setEditStaffAccess(recipe.recipe_staff_access.map((a) => a.staff_id));
  }

  // ── Cancel edit ──
  function cancelEdit() {
    setEditMode(false);
    setIsNew(false);
  }

  // ── Save ──
  async function handleSave() {
    if (!editName.trim()) {
      toast.error("Recipe name is required");
      return;
    }
    setSaving(true);
    try {
      const sb = createClient();
      const recipePayload = {
        organization_id: orgId,
        name: editName.trim(),
        description: editDescription.trim() || null,
        instructions: editInstructions.trim() || null,
        serving_size: editServingSize.trim() || null,
        target_portions: editTargetPortions ? parseInt(editTargetPortions, 10) : null,
        menu_item_id: editMenuItemId !== "none" ? editMenuItemId : null,
        is_active: editIsActive,
        visibility: editVisibility,
        created_by: staffId,
      };

      let recipeId: string;

      if (isNew) {
        const { data, error } = await sb
          .from("recipes")
          .insert(recipePayload)
          .select("id")
          .single();
        if (error) throw error;
        recipeId = data.id;
      } else {
        if (!selectedId) throw new Error("No recipe selected");
        recipeId = selectedId;
        const { error } = await sb
          .from("recipes")
          .update(recipePayload)
          .eq("id", recipeId);
        if (error) throw error;
      }

      // Upsert ingredients: delete old, insert new
      await sb.from("recipe_ingredients").delete().eq("recipe_id", recipeId);
      const validRows = editIngredients.filter(
        (r) => r.ingredient_id && Number(r.quantity_per_portion) > 0
      );
      if (validRows.length > 0) {
        const { error } = await sb.from("recipe_ingredients").insert(
          validRows.map((r) => ({
            recipe_id: recipeId,
            ingredient_id: r.ingredient_id,
            quantity_per_portion: Number(r.quantity_per_portion),
            unit: r.unit,
            notes: r.notes || null,
          }))
        );
        if (error) throw error;
      }

      // Visibility: delete old access, insert new if specific
      await sb.from("recipe_staff_access").delete().eq("recipe_id", recipeId);
      if (editVisibility === "specific" && editStaffAccess.length > 0) {
        const { error } = await sb.from("recipe_staff_access").insert(
          editStaffAccess.map((sid) => ({ recipe_id: recipeId, staff_id: sid }))
        );
        if (error) throw error;
      }

      toast.success(isNew ? "Recipe created" : "Recipe saved");
      setEditMode(false);
      setIsNew(false);
      await loadData();
      setSelectedId(recipeId);
    } catch (err) {
      console.error(err);
      toast.error("Failed to save recipe");
    } finally {
      setSaving(false);
    }
  }

  // ── Delete ──
  async function handleDelete(id: string) {
    if (!confirm("Delete this recipe? This cannot be undone.")) return;
    const sb = createClient();
    try {
      await sb.from("recipe_staff_access").delete().eq("recipe_id", id);
      await sb.from("recipe_ingredients").delete().eq("recipe_id", id);
      const { error } = await sb.from("recipes").delete().eq("id", id);
      if (error) throw error;
      toast.success("Recipe deleted");
      setSelectedId(null);
      await loadData();
    } catch {
      toast.error("Failed to delete recipe");
    }
  }

  // ── Save visibility only ──
  async function handleSaveVisibility() {
    if (!selectedRecipe) return;
    setSaving(true);
    try {
      const sb = createClient();
      const { error } = await sb
        .from("recipes")
        .update({ visibility: selectedRecipe.visibility })
        .eq("id", selectedRecipe.id);
      if (error) throw error;

      await sb.from("recipe_staff_access").delete().eq("recipe_id", selectedRecipe.id);
      if (selectedRecipe.visibility === "specific" && editStaffAccess.length > 0) {
        const { error: e2 } = await sb.from("recipe_staff_access").insert(
          editStaffAccess.map((sid) => ({ recipe_id: selectedRecipe.id, staff_id: sid }))
        );
        if (e2) throw e2;
      }
      toast.success("Visibility saved");
      await loadData();
    } catch {
      toast.error("Failed to save visibility");
    } finally {
      setSaving(false);
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Access control
  // ─────────────────────────────────────────────────────────────────────────

  if (!canManage && !isChef) {
    return (
      <div className="flex flex-col h-full overflow-hidden">
        <Topbar title="Recipes" subtitle="Recipe management" />
        <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
          <div className="size-16 rounded-2xl bg-destructive/10 flex items-center justify-center mb-5">
            <AlertTriangle className="size-7 text-destructive" />
          </div>
          <h2 className="text-base font-semibold mb-2">Access Denied</h2>
          <p className="text-sm text-muted-foreground max-w-sm">
            You do not have permission to view recipes. Please contact your manager.
          </p>
        </div>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Render
  // ─────────────────────────────────────────────────────────────────────────

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <Topbar title="Recipes" subtitle="Recipe management">
        {canManage && (
          <Button
            size="sm"
            className="h-8 gap-1.5 text-xs"
            onClick={startNew}
          >
            <Plus className="size-3" /> New Recipe
          </Button>
        )}
      </Topbar>

      <div className="flex flex-1 overflow-hidden">
        {/* ── Left Panel ── */}
        <div className="w-72 shrink-0 flex flex-col border-r overflow-hidden">
          {/* Search */}
          <div className="p-3 border-b space-y-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
              <Input
                className="h-8 pl-8 text-xs"
                placeholder="Search recipes…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            {/* Filter tabs */}
            <div className="flex gap-1">
              {(["all", "active", "archived"] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setFilterStatus(f)}
                  aria-pressed={filterStatus === f}
                  className={cn(
                    "flex-1 text-[12px] font-medium rounded py-1 capitalize transition-colors",
                    filterStatus === f
                      ? "bg-foreground text-background"
                      : "bg-muted text-muted-foreground hover:bg-muted/80"
                  )}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {/* Recipe list */}
          <div className="flex-1 overflow-y-auto">
            {loading ? (
              <div className="flex items-center justify-center h-32">
                <Loader2 className="size-5 animate-spin text-muted-foreground" />
              </div>
            ) : filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-48 text-center p-4">
                <BookOpen className="size-8 text-muted-foreground/40 mb-2" />
                <p className="text-xs text-muted-foreground">No recipes found</p>
              </div>
            ) : (
              filtered.map((recipe) => {
                const portions = calcPortions(recipe);
                return (
                  <button
                    key={recipe.id}
                    onClick={() => {
                      setSelectedId(recipe.id);
                      setEditMode(false);
                      setIsNew(false);
                      // Pre-populate visibility state for view panel
                      setEditVisibility(recipe.visibility);
                      setEditStaffAccess(
                        recipe.recipe_staff_access.map((a) => a.staff_id)
                      );
                    }}
                    className={cn(
                      "w-full text-left px-3 py-3 border-b hover:bg-muted/40 transition-colors",
                      selectedId === recipe.id && "bg-muted"
                    )}
                  >
                    <div className="flex items-start justify-between gap-1 mb-1">
                      <span className="text-xs font-medium leading-tight flex-1">
                        {recipe.name}
                      </span>
                      <Badge
                        className={cn(
                          "text-[12px] px-1.5 py-0 shrink-0",
                          visibilityClass(recipe.visibility)
                        )}
                      >
                        {visibilityLabel(recipe.visibility)}
                      </Badge>
                    </div>
                    {recipe.menu_items && (
                      <p className="text-[12px] text-muted-foreground mb-1">
                        {recipe.menu_items.name}
                      </p>
                    )}
                    <div className="flex items-center gap-2 flex-wrap">
                      {recipe.target_portions != null && recipe.target_portions > 0 && (
                        <span className="text-[12px] bg-muted rounded px-1.5 py-0.5 text-muted-foreground">
                          Target: {recipe.target_portions}/day
                        </span>
                      )}
                      <span
                        className={cn(
                          "text-[12px] rounded px-1.5 py-0.5 font-medium",
                          portions === 0
                            ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
                            : portions < 5
                            ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
                            : "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400"
                        )}
                      >
                        {portions} portions possible
                      </span>
                      {!recipe.is_active && (
                        <span className="text-[12px] bg-muted rounded px-1.5 py-0.5 text-muted-foreground">
                          Archived
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* ── Right Panel ── */}
        <div className="flex-1 overflow-y-auto">
          {/* New recipe editor */}
          {isNew && editMode && (
            <RecipeEditor
              isNew
              allIngredients={allIngredients}
              allMenuItems={allMenuItems}
              allStaff={allStaff}
              editName={editName}
              setEditName={setEditName}
              editDescription={editDescription}
              setEditDescription={setEditDescription}
              editInstructions={editInstructions}
              setEditInstructions={setEditInstructions}
              editServingSize={editServingSize}
              setEditServingSize={setEditServingSize}
              editTargetPortions={editTargetPortions}
              setEditTargetPortions={setEditTargetPortions}
              editMenuItemId={editMenuItemId}
              setEditMenuItemId={setEditMenuItemId}
              editIsActive={editIsActive}
              setEditIsActive={setEditIsActive}
              editIngredients={editIngredients}
              setEditIngredients={setEditIngredients}
              editVisibility={editVisibility}
              setEditVisibility={setEditVisibility}
              editStaffAccess={editStaffAccess}
              setEditStaffAccess={setEditStaffAccess}
              saving={saving}
              onSave={handleSave}
              onCancel={cancelEdit}
            />
          )}

          {/* Selected recipe */}
          {!isNew && selectedRecipe && (
            <>
              {editMode ? (
                <RecipeEditor
                  isNew={false}
                  allIngredients={allIngredients}
                  allMenuItems={allMenuItems}
                  allStaff={allStaff}
                  editName={editName}
                  setEditName={setEditName}
                  editDescription={editDescription}
                  setEditDescription={setEditDescription}
                  editInstructions={editInstructions}
                  setEditInstructions={setEditInstructions}
                  editServingSize={editServingSize}
                  setEditServingSize={setEditServingSize}
                  editTargetPortions={editTargetPortions}
                  setEditTargetPortions={setEditTargetPortions}
                  editMenuItemId={editMenuItemId}
                  setEditMenuItemId={setEditMenuItemId}
                  editIsActive={editIsActive}
                  setEditIsActive={setEditIsActive}
                  editIngredients={editIngredients}
                  setEditIngredients={setEditIngredients}
                  editVisibility={editVisibility}
                  setEditVisibility={setEditVisibility}
                  editStaffAccess={editStaffAccess}
                  setEditStaffAccess={setEditStaffAccess}
                  saving={saving}
                  onSave={handleSave}
                  onCancel={cancelEdit}
                />
              ) : (
                <RecipeDetail
                  recipe={selectedRecipe}
                  canManage={canManage}
                  allStaff={allStaff}
                  editVisibility={editVisibility}
                  setEditVisibility={setEditVisibility}
                  editStaffAccess={editStaffAccess}
                  setEditStaffAccess={setEditStaffAccess}
                  saving={saving}
                  onEdit={() => startEdit(selectedRecipe)}
                  onDelete={() => handleDelete(selectedRecipe.id)}
                  onSaveVisibility={handleSaveVisibility}
                />
              )}
            </>
          )}

          {/* Empty state */}
          {!isNew && !selectedRecipe && (
            <div className="flex flex-col items-center justify-center h-full text-center p-8">
              <div className="size-16 rounded-2xl bg-muted flex items-center justify-center mb-5">
                <ChefHat className="size-7 text-muted-foreground" />
              </div>
              <h2 className="text-base font-semibold mb-2">Select a recipe</h2>
              <p className="text-sm text-muted-foreground max-w-sm">
                Pick a recipe from the list to view details, or create a new one.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Recipe Detail Panel ──────────────────────────────────────────────────────

interface RecipeDetailProps {
  recipe: Recipe;
  canManage: boolean;
  allStaff: StaffMember[];
  editVisibility: Recipe["visibility"];
  setEditVisibility: (v: Recipe["visibility"]) => void;
  editStaffAccess: string[];
  setEditStaffAccess: (ids: string[]) => void;
  saving: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onSaveVisibility: () => void;
}

function RecipeDetail({
  recipe,
  canManage,
  allStaff,
  editVisibility,
  setEditVisibility,
  editStaffAccess,
  setEditStaffAccess,
  saving,
  onEdit,
  onDelete,
  onSaveVisibility,
}: RecipeDetailProps) {
  const portions = calcPortions(recipe);
  const limiter = limitingIngredient(recipe);
  const target = recipe.target_portions ?? 0;

  const portionsColor =
    portions === 0
      ? "bg-red-50 border-red-200 text-red-800 dark:bg-red-900/20 dark:border-red-800 dark:text-red-300"
      : portions < 5
      ? "bg-amber-50 border-amber-200 text-amber-800 dark:bg-amber-900/20 dark:border-amber-800 dark:text-amber-300"
      : "bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-900/20 dark:border-emerald-800 dark:text-emerald-300";

  function toggleStaff(id: string) {
    if (editStaffAccess.includes(id)) {
      setEditStaffAccess(editStaffAccess.filter((s) => s !== id));
    } else {
      setEditStaffAccess([...editStaffAccess, id]);
    }
  }

  return (
    <div className="p-6 max-w-3xl">
      {/* Header */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h2 className="text-lg font-semibold">{recipe.name}</h2>
            {!recipe.is_active && (
              <Badge variant="secondary" className="text-xs">Archived</Badge>
            )}
          </div>
          {recipe.menu_items && (
            <p className="text-sm text-muted-foreground">
              Linked to: {recipe.menu_items.name}{" "}
              <span className="text-xs opacity-70">
                #{recipe.menu_items.item_code}
              </span>
            </p>
          )}
        </div>
        {canManage && (
          <div className="flex gap-2">
            <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs" onClick={onEdit}>
              <Pencil className="size-3" /> Edit
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-8 gap-1.5 text-xs text-destructive hover:text-destructive"
              onClick={onDelete}
            >
              <Trash2 className="size-3" /> Delete
            </Button>
          </div>
        )}
      </div>

      {/* Description */}
      {recipe.description && (
        <p className="text-sm text-muted-foreground mb-4">{recipe.description}</p>
      )}

      {/* Meta row */}
      <div className="flex flex-wrap gap-2 mb-6">
        <Badge className={cn("text-xs", visibilityClass(recipe.visibility))}>
          {visibilityLabel(recipe.visibility)}
        </Badge>
        {recipe.serving_size && (
          <Badge variant="outline" className="text-xs">
            Serving: {recipe.serving_size}
          </Badge>
        )}
        {recipe.target_portions != null && recipe.target_portions > 0 && (
          <Badge variant="outline" className="text-xs">
            Target: {recipe.target_portions}/day
          </Badge>
        )}
      </div>

      {/* Instructions */}
      {recipe.instructions && (
        <div className="mb-6">
          <h3 className="text-sm font-semibold mb-2">Instructions</h3>
          <pre className="text-sm text-muted-foreground whitespace-pre-wrap font-sans bg-muted rounded-lg p-4 leading-relaxed">
            {recipe.instructions}
          </pre>
        </div>
      )}

      {/* Ingredients table */}
      {recipe.recipe_ingredients.length > 0 && (
        <div className="mb-6">
          <h3 className="text-sm font-semibold mb-2">Ingredients</h3>
          <div className="rounded-lg border overflow-hidden">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-muted/50 border-b">
                  <th className="text-left px-3 py-2 font-medium">Ingredient</th>
                  <th className="text-right px-3 py-2 font-medium">Qty/portion</th>
                  <th className="text-left px-3 py-2 font-medium">Unit</th>
                  <th className="text-right px-3 py-2 font-medium">In stock</th>
                  <th className="text-right px-3 py-2 font-medium">Portions</th>
                </tr>
              </thead>
              <tbody>
                {recipe.recipe_ingredients.map((ri) => {
                  const rawStock = ri.ingredients?.current_stock ?? 0;
                  const stockUnit = ri.ingredients?.unit ?? ri.unit;
                  const stock = toBaseUnit(rawStock, stockUnit);
                  const qty = toBaseUnit(Number(ri.quantity_per_portion), ri.unit);
                  const riPortions = qty > 0 ? Math.floor(stock / qty) : 0;
                  const isLimiter = ri.ingredients?.name === limiter;
                  return (
                    <tr
                      key={ri.id}
                      className={cn(
                        "border-b last:border-0",
                        isLimiter && "bg-amber-50/60 dark:bg-amber-900/10"
                      )}
                    >
                      <td className="px-3 py-2 flex items-center gap-1.5">
                        {isLimiter && (
                          <AlertTriangle className="size-3 text-amber-500 shrink-0" />
                        )}
                        {ri.ingredients?.name ?? "Unknown"}
                      </td>
                      <td className="px-3 py-2 text-right">{Number(ri.quantity_per_portion)}</td>
                      <td className="px-3 py-2">{ri.unit}</td>
                      <td className="px-3 py-2 text-right">
                        {/* Show stock in its own unit — `stock` is converted to g/ml for the maths only */}
                        {rawStock} {stockUnit}
                      </td>
                      <td className="px-3 py-2 text-right font-medium">
                        {riPortions}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {limiter && (
            <p className="text-xs text-amber-600 dark:text-amber-400 mt-1.5 flex items-center gap-1">
              <AlertTriangle className="size-3" /> Limiting ingredient: {limiter}
            </p>
          )}
        </div>
      )}

      {/* Portions summary */}
      <div className={cn("rounded-lg border p-4 mb-6", portionsColor)}>
        <p className="text-sm font-medium">
          Based on current stock, you can make{" "}
          <strong>{portions}</strong> portion{portions !== 1 ? "s" : ""}
        </p>
        {target > 0 && (
          <div className="mt-2">
            <div className="flex justify-between text-xs mb-1">
              <span>Progress toward daily target</span>
              <span>
                {portions}/{target}
              </span>
            </div>
            <div className="h-1.5 bg-black/10 rounded-full overflow-hidden">
              <div
                className="h-full bg-current rounded-full transition-all"
                style={{ width: `${Math.min(100, (portions / target) * 100)}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Visibility settings */}
      {canManage && (
        <div className="border rounded-lg p-4">
          <h3 className="text-sm font-semibold mb-3">Visibility Settings</h3>
          <div className="space-y-2 mb-4">
            {(
              [
                { value: "admin", label: "Admin only" },
                { value: "all", label: "All staff" },
                { value: "specific", label: "Specific staff" },
              ] as const
            ).map((opt) => (
              <label key={opt.value} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="visibility"
                  value={opt.value}
                  checked={editVisibility === opt.value}
                  onChange={() => setEditVisibility(opt.value)}
                  className="accent-foreground"
                />
                <span className="text-sm">{opt.label}</span>
              </label>
            ))}
          </div>

          {editVisibility === "specific" && (
            <div className="mb-4 space-y-1.5">
              <p className="text-xs text-muted-foreground font-medium mb-2">
                Select staff with access:
              </p>
              {allStaff
                .filter((s) => s.role === "chef" || s.role === "manager")
                .map((s) => (
                  <label key={s.id} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editStaffAccess.includes(s.id)}
                      onChange={() => toggleStaff(s.id)}
                      className="accent-foreground"
                    />
                    <span className="text-sm">{s.name}</span>
                    <span className="text-xs text-muted-foreground capitalize">
                      ({s.role})
                    </span>
                  </label>
                ))}
            </div>
          )}

          <Button
            size="sm"
            className="h-8 text-xs"
            onClick={onSaveVisibility}
            disabled={saving}
          >
            {saving ? <Loader2 className="size-3 animate-spin mr-1" /> : null}
            Save Visibility
          </Button>
        </div>
      )}
    </div>
  );
}

// ─── Recipe Editor ────────────────────────────────────────────────────────────

interface RecipeEditorProps {
  isNew: boolean;
  allIngredients: Ingredient[];
  allMenuItems: MenuItem[];
  allStaff: StaffMember[];
  editName: string;
  setEditName: (v: string) => void;
  editDescription: string;
  setEditDescription: (v: string) => void;
  editInstructions: string;
  setEditInstructions: (v: string) => void;
  editServingSize: string;
  setEditServingSize: (v: string) => void;
  editTargetPortions: string;
  setEditTargetPortions: (v: string) => void;
  editMenuItemId: string;
  setEditMenuItemId: (v: string) => void;
  editIsActive: boolean;
  setEditIsActive: (v: boolean) => void;
  editIngredients: IngredientRow[];
  setEditIngredients: (rows: IngredientRow[]) => void;
  editVisibility: Recipe["visibility"];
  setEditVisibility: (v: Recipe["visibility"]) => void;
  editStaffAccess: string[];
  setEditStaffAccess: (ids: string[]) => void;
  saving: boolean;
  onSave: () => void;
  onCancel: () => void;
}

function RecipeEditor({
  isNew,
  allIngredients,
  allMenuItems,
  allStaff,
  editName,
  setEditName,
  editDescription,
  setEditDescription,
  editInstructions,
  setEditInstructions,
  editServingSize,
  setEditServingSize,
  editTargetPortions,
  setEditTargetPortions,
  editMenuItemId,
  setEditMenuItemId,
  editIsActive,
  setEditIsActive,
  editIngredients,
  setEditIngredients,
  editVisibility,
  setEditVisibility,
  editStaffAccess,
  setEditStaffAccess,
  saving,
  onSave,
  onCancel,
}: RecipeEditorProps) {
  function addRow() {
    setEditIngredients([
      ...editIngredients,
      {
        id: Math.random().toString(36).slice(2),
        ingredient_id: "",
        quantity_per_portion: "",
        unit: "",
        notes: "",
      },
    ]);
  }

  function removeRow(localId: string) {
    setEditIngredients(editIngredients.filter((r) => r.id !== localId));
  }

  function updateRow(localId: string, field: keyof IngredientRow, value: string | number) {
    setEditIngredients(
      editIngredients.map((r) => {
        if (r.id !== localId) return r;
        if (field === "ingredient_id") {
          const ing = allIngredients.find((i) => i.id === value);
          return { ...r, ingredient_id: String(value), unit: ing?.unit ?? r.unit };
        }
        return { ...r, [field]: value };
      })
    );
  }

  function toggleStaff(id: string) {
    if (editStaffAccess.includes(id)) {
      setEditStaffAccess(editStaffAccess.filter((s) => s !== id));
    } else {
      setEditStaffAccess([...editStaffAccess, id]);
    }
  }

  return (
    <div className="p-6 max-w-3xl">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-lg font-semibold">
          {isNew ? "New Recipe" : "Edit Recipe"}
        </h2>
        <button onClick={onCancel} aria-label="Close" className="text-muted-foreground hover:text-foreground">
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>

      <div className="space-y-5">
        {/* Name */}
        <div>
          <Label className="text-xs mb-1 block">Recipe Name *</Label>
          <Input
            className="h-8 text-sm"
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            placeholder="e.g. Classic Butter Chicken"
          />
        </div>

        {/* Description */}
        <div>
          <Label className="text-xs mb-1 block">Description</Label>
          <Textarea
            className="text-sm"
            value={editDescription}
            onChange={(e) => setEditDescription(e.target.value)}
            placeholder="Short description…"
            rows={2}
          />
        </div>

        {/* Ingredients */}
        <div>
          <div className="flex items-baseline justify-between mb-2">
            <Label className="text-xs">Ingredients</Label>
            <span className="text-[11px] text-muted-foreground">Used for stock and &ldquo;can make&rdquo;</span>
          </div>
          {editIngredients.length > 0 ? (
            <div className="rounded-lg border overflow-hidden">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-muted/50 border-b">
                    <th className="text-left px-2 py-2 font-medium">Ingredient</th>
                    <th className="text-left px-2 py-2 font-medium">Qty/portion</th>
                    <th className="text-left px-2 py-2 font-medium">Unit</th>
                    <th className="w-8" />
                  </tr>
                </thead>
                <tbody>
                  {editIngredients.map((row) => (
                    <tr key={row.id} className="border-b last:border-0">
                      <td className="px-2 py-1.5">
                        <Select
                          value={row.ingredient_id || "none"}
                          onValueChange={(v) =>
                            updateRow(row.id, "ingredient_id", v === "none" ? "" : v)
                          }
                        >
                          <SelectTrigger className="h-7 text-xs w-full">
                            <SelectValue placeholder="Select…" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">Select ingredient…</SelectItem>
                            {allIngredients.map((ing) => (
                              <SelectItem key={ing.id} value={ing.id}>
                                {ing.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </td>
                      <td className="px-2 py-1.5">
                        <Input
                          className="h-7 text-xs w-20"
                          type="number"
                          min={0}
                          step="any"
                          value={row.quantity_per_portion}
                          onChange={(e) =>
                            updateRow(row.id, "quantity_per_portion", e.target.value)
                          }
                          placeholder="0"
                        />
                      </td>
                      <td className="px-2 py-1.5">
                        <Input
                          className="h-7 text-xs w-20"
                          value={row.unit}
                          onChange={(e) => updateRow(row.id, "unit", e.target.value)}
                          placeholder="g / ml"
                        />
                      </td>
                      <td className="px-2 py-1.5">
                        <button
                          onClick={() => removeRow(row.id)}
                          aria-label={`Remove ${allIngredients.find((i) => i.id === row.ingredient_id)?.name ?? "ingredient"} row`}
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <X className="size-3.5" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
          {/* Right under the list, so the next one is always one tap away */}
          <button
            type="button"
            onClick={addRow}
            className="press-squash mt-2 w-full h-10 rounded-lg border border-dashed text-sm font-medium text-muted-foreground hover:text-foreground hover:border-foreground/40 hover:bg-muted/40 inline-flex items-center justify-center gap-1.5 transition-colors"
          >
            <Plus className="size-4" />
            {editIngredients.length ? "Add another ingredient" : "Add ingredient"}
          </button>
          {allIngredients.length === 0 && (
            <p className="mt-2 text-xs text-muted-foreground">No stock items yet. Add them in Inventory first, then pick them here.</p>
          )}
        </div>

        {/* Instructions */}
        <div>
          <Label className="text-xs mb-1 block">Instructions</Label>
          <Textarea
            className="text-sm font-mono"
            value={editInstructions}
            onChange={(e) => setEditInstructions(e.target.value)}
            placeholder="Step-by-step method. Put ingredients in the list above so stock can use them."
            rows={5}
          />
        </div>

        {/* Row: serving size + target portions */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label className="text-xs mb-1 block">Serving Size</Label>
            <Input
              className="h-8 text-sm"
              value={editServingSize}
              onChange={(e) => setEditServingSize(e.target.value)}
              placeholder="e.g. 1 plate"
            />
          </div>
          <div>
            <Label className="text-xs mb-1 block">Target Portions / day</Label>
            <Input
              className="h-8 text-sm"
              type="number"
              min={0}
              value={editTargetPortions}
              onChange={(e) => setEditTargetPortions(e.target.value)}
              placeholder="e.g. 20"
            />
          </div>
        </div>

        {/* Linked menu item */}
        <div>
          <Label className="text-xs mb-1 block">Linked Menu Item</Label>
          <Select value={editMenuItemId} onValueChange={setEditMenuItemId}>
            <SelectTrigger className="h-8 text-sm">
              <SelectValue placeholder="None" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">None</SelectItem>
              {allMenuItems.map((m) => (
                <SelectItem key={m.id} value={m.id}>
                  {m.name} #{m.item_code}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Active toggle */}
        <div className="flex items-center gap-3">
          <input
            type="checkbox"
            id="is-active"
            checked={editIsActive}
            onChange={(e) => setEditIsActive(e.target.checked)}
            className="accent-foreground"
          />
          <Label htmlFor="is-active" className="text-sm cursor-pointer">
            Recipe is active (uncheck to archive)
          </Label>
        </div>

        {/* Visibility */}
        <div>
          <Label className="text-xs mb-2 block">Visibility</Label>
          <div className="space-y-2">
            {(
              [
                { value: "admin", label: "Admin only" },
                { value: "all", label: "All staff" },
                { value: "specific", label: "Specific staff" },
              ] as const
            ).map((opt) => (
              <label key={opt.value} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="edit-visibility"
                  value={opt.value}
                  checked={editVisibility === opt.value}
                  onChange={() => setEditVisibility(opt.value)}
                  className="accent-foreground"
                />
                <span className="text-sm">{opt.label}</span>
              </label>
            ))}
          </div>
          {editVisibility === "specific" && (
            <div className="mt-3 space-y-1.5 pl-1">
              <p className="text-xs text-muted-foreground font-medium mb-2">
                Select staff with access:
              </p>
              {allStaff
                .filter((s) => s.role === "chef" || s.role === "manager")
                .map((s) => (
                  <label key={s.id} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editStaffAccess.includes(s.id)}
                      onChange={() => toggleStaff(s.id)}
                      className="accent-foreground"
                    />
                    <span className="text-sm">{s.name}</span>
                    <span className="text-xs text-muted-foreground capitalize">
                      ({s.role})
                    </span>
                  </label>
                ))}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex gap-2 pt-2 border-t">
          <Button
            size="sm"
            className="h-8 gap-1.5 text-xs"
            onClick={onSave}
            disabled={saving}
          >
            {saving ? (
              <Loader2 className="size-3 animate-spin" />
            ) : (
              <Check className="size-3" />
            )}
            {isNew ? "Create Recipe" : "Save Changes"}
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-8 text-xs"
            onClick={onCancel}
            disabled={saving}
          >
            Cancel
          </Button>
        </div>
      </div>
    </div>
  );
}
