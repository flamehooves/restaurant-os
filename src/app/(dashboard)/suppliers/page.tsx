"use client";

import { useState, useEffect, useMemo } from "react";
import { Topbar } from "@/components/layout/topbar";
import { useOrg } from "@/contexts/org-context";
import {
  getSuppliers, createSupplier, updateSupplier, deleteSupplier,
  getIngredientsBySupplier,
  type Supplier, type SupplierPayload,
} from "@/lib/crud";
import { cn } from "@/lib/utils";
import {
  Truck, Plus, Search, Pencil, Trash2, X, Phone, Mail,
  MapPin, CreditCard, Package, ChevronRight, CheckCircle2,
  XCircle, Building2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

// ─── Constants ────────────────────────────────────────────────────────────────

const CATEGORIES = [
  { value: "produce",   label: "Produce",    color: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" },
  { value: "dairy",     label: "Dairy",      color: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400" },
  { value: "meat",      label: "Meat",       color: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400" },
  { value: "dry-goods", label: "Dry Goods",  color: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400" },
  { value: "beverages", label: "Beverages",  color: "bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-400" },
  { value: "spices",    label: "Spices",     color: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400" },
  { value: "packaging", label: "Packaging",  color: "bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-400" },
  { value: "general",   label: "General",    color: "bg-muted text-muted-foreground" },
];

const PAYMENT_TERMS = [
  { value: "cod",     label: "Cash on Delivery" },
  { value: "advance", label: "Advance Payment" },
  { value: "net_7",   label: "Net 7 days" },
  { value: "net_15",  label: "Net 15 days" },
  { value: "net_30",  label: "Net 30 days" },
  { value: "net_60",  label: "Net 60 days" },
];

const BLANK_FORM: SupplierPayload = {
  name: "",
  contact_person: "",
  phone: "",
  email: "",
  address: "",
  payment_terms: "net_30",
  category: "general",
  notes: "",
  is_active: true,
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getCatMeta(val: string) {
  return CATEGORIES.find(c => c.value === val) ?? CATEGORIES[CATEGORIES.length - 1];
}

function getPaymentLabel(val: string) {
  return PAYMENT_TERMS.find(p => p.value === val)?.label ?? val;
}

// ─── Supplier Form Panel ──────────────────────────────────────────────────────

function SupplierPanel({
  editing,
  onClose,
  onSave,
}: {
  editing: Supplier | null;
  onClose: () => void;
  onSave: (form: SupplierPayload) => Promise<void>;
}) {
  const [form, setForm] = useState<SupplierPayload>(
    editing
      ? {
          name: editing.name,
          contact_person: editing.contact_person ?? "",
          phone: editing.phone ?? "",
          email: editing.email ?? "",
          address: editing.address ?? "",
          payment_terms: editing.payment_terms,
          category: editing.category,
          notes: editing.notes ?? "",
          is_active: editing.is_active,
        }
      : BLANK_FORM
  );
  const [saving, setSaving] = useState(false);

  function set<K extends keyof SupplierPayload>(key: K, val: SupplierPayload[K]) {
    setForm(p => ({ ...p, [key]: val }));
  }

  async function handleSubmit() {
    if (!form.name.trim()) { toast.error("Supplier name is required"); return; }
    setSaving(true);
    await onSave({
      ...form,
      name: form.name.trim(),
      contact_person: (form.contact_person as string)?.trim() || null,
      phone: (form.phone as string)?.trim() || null,
      email: (form.email as string)?.trim() || null,
      address: (form.address as string)?.trim() || null,
      notes: (form.notes as string)?.trim() || null,
    });
    setSaving(false);
  }

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/20" onClick={onClose} />
      <div className="fixed right-0 top-0 h-full w-84 z-50 bg-background border-l flex flex-col shadow-xl" style={{ width: "340px" }}>
        <div className="flex items-center justify-between px-4 py-3 border-b shrink-0">
          <h3 className="text-sm font-semibold">{editing ? "Edit Supplier" : "Add Supplier"}</h3>
          <button onClick={onClose} aria-label="Close" className="text-muted-foreground hover:text-foreground">
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {/* Name */}
          <div className="space-y-1.5">
            <Label className="text-xs">Supplier Name *</Label>
            <Input
              value={form.name}
              onChange={e => set("name", e.target.value)}
              placeholder="e.g. Fresh Farms Ltd"
              className="h-9 text-sm"
              autoFocus={!editing}
            />
          </div>

          {/* Category */}
          <div className="space-y-1.5">
            <Label className="text-xs">Category</Label>
            <select
              value={form.category}
              onChange={e => set("category", e.target.value)}
              className="w-full text-sm bg-muted rounded-lg px-3 py-2 border-0 outline-none focus:ring-1 focus:ring-ring"
            >
              {CATEGORIES.map(c => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          </div>

          {/* Contact person */}
          <div className="space-y-1.5">
            <Label className="text-xs">Contact Person (optional)</Label>
            <Input
              value={form.contact_person as string}
              onChange={e => set("contact_person", e.target.value)}
              placeholder="e.g. Rajan Kumar"
              className="h-9 text-sm"
            />
          </div>

          {/* Phone */}
          <div className="space-y-1.5">
            <Label className="text-xs">Phone (optional)</Label>
            <Input
              value={form.phone as string}
              onChange={e => set("phone", e.target.value)}
              placeholder="+91 98765 43210"
              className="h-9 text-sm"
            />
          </div>

          {/* Email */}
          <div className="space-y-1.5">
            <Label className="text-xs">Email (optional)</Label>
            <Input
              type="email"
              value={form.email as string}
              onChange={e => set("email", e.target.value)}
              placeholder="orders@freshfarms.com"
              className="h-9 text-sm"
            />
          </div>

          {/* Address */}
          <div className="space-y-1.5">
            <Label className="text-xs">Address (optional)</Label>
            <textarea
              value={form.address as string}
              onChange={e => set("address", e.target.value)}
              placeholder="Street, City, State"
              rows={2}
              className="w-full text-sm bg-muted rounded-lg px-3 py-2 border-0 outline-none focus:ring-1 focus:ring-ring resize-none"
            />
          </div>

          {/* Payment terms */}
          <div className="space-y-1.5">
            <Label className="text-xs">Payment Terms</Label>
            <select
              value={form.payment_terms}
              onChange={e => set("payment_terms", e.target.value)}
              className="w-full text-sm bg-muted rounded-lg px-3 py-2 border-0 outline-none focus:ring-1 focus:ring-ring"
            >
              {PAYMENT_TERMS.map(p => (
                <option key={p.value} value={p.value}>{p.label}</option>
              ))}
            </select>
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <Label className="text-xs">Notes (optional)</Label>
            <textarea
              value={form.notes as string}
              onChange={e => set("notes", e.target.value)}
              placeholder="Delivery schedule, special terms…"
              rows={2}
              className="w-full text-sm bg-muted rounded-lg px-3 py-2 border-0 outline-none focus:ring-1 focus:ring-ring resize-none"
            />
          </div>

          {/* Active toggle */}
          <label className="flex items-center gap-2.5 cursor-pointer py-1">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={e => set("is_active", e.target.checked)}
              className="size-4 rounded"
            />
            <span className="text-sm">Supplier is active</span>
          </label>
        </div>

        <div className="p-4 border-t shrink-0 flex gap-2">
          <Button size="sm" className="flex-1 h-8 text-xs" onClick={handleSubmit} disabled={saving}>
            {saving ? "Saving…" : editing ? "Save Changes" : "Add Supplier"}
          </Button>
          <Button size="sm" variant="outline" className="h-8 text-xs" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </div>
    </>
  );
}

// ─── Ingredient row ────────────────────────────────────────────────────────────

interface LinkedIngredient {
  id: string; name: string; category: string; unit: string;
  current_stock: number; min_stock: number; cost_per_unit: number;
}

function stockStatus(current: number, min: number) {
  if (current <= 0) return "out";
  if (current <= min) return "low";
  return "ok";
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function SuppliersPage() {
  const { orgId } = useOrg();
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("active");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showPanel, setShowPanel] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [linkedIngredients, setLinkedIngredients] = useState<LinkedIngredient[]>([]);
  const [loadingIngredients, setLoadingIngredients] = useState(false);

  async function loadSuppliers() {
    const data = await getSuppliers(orgId);
    setSuppliers(data);
    setLoading(false);
  }

  useEffect(() => { loadSuppliers(); }, [orgId]);

  // Load ingredients when selection changes
  useEffect(() => {
    const selected = suppliers.find(s => s.id === selectedId);
    if (!selected) { setLinkedIngredients([]); return; }
    setLoadingIngredients(true);
    getIngredientsBySupplier(orgId, selected.name).then(data => {
      setLinkedIngredients(data as LinkedIngredient[]);
      setLoadingIngredients(false);
    });
  }, [selectedId, orgId, suppliers]);

  // ── Filtered list ──────────────────────────────────────────────────────────
  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return suppliers.filter(s => {
      if (statusFilter === "active" && !s.is_active) return false;
      if (statusFilter === "inactive" && s.is_active) return false;
      if (catFilter !== "all" && s.category !== catFilter) return false;
      if (q && !s.name.toLowerCase().includes(q) &&
          !(s.contact_person ?? "").toLowerCase().includes(q) &&
          !(s.email ?? "").toLowerCase().includes(q)) return false;
      return true;
    });
  }, [suppliers, search, catFilter, statusFilter]);

  const selected = suppliers.find(s => s.id === selectedId) ?? null;

  // ── Stats ──────────────────────────────────────────────────────────────────
  const activeCount = suppliers.filter(s => s.is_active).length;
  const categoriesUsed = new Set(suppliers.filter(s => s.is_active).map(s => s.category)).size;

  // ── CRUD ───────────────────────────────────────────────────────────────────
  async function saveSupplier(form: SupplierPayload) {
    if (editingSupplier) {
      const error = await updateSupplier(editingSupplier.id, form);
      if (error) { toast.error("Update failed: " + error.message); return; }
      toast.success("Supplier updated");
    } else {
      const { error } = await createSupplier(orgId, form);
      if (error) { toast.error("Failed to add: " + error.message); return; }
      toast.success(`${form.name} added`);
    }
    setShowPanel(false);
    setEditingSupplier(null);
    await loadSuppliers();
  }

  async function handleDelete(supplier: Supplier) {
    if (!confirm(`Delete "${supplier.name}"? This cannot be undone.`)) return;
    const error = await deleteSupplier(supplier.id);
    if (error) { toast.error("Delete failed: " + error.message); return; }
    toast.success("Supplier deleted");
    if (selectedId === supplier.id) setSelectedId(null);
    await loadSuppliers();
  }

  async function toggleActive(supplier: Supplier) {
    const error = await updateSupplier(supplier.id, { is_active: !supplier.is_active });
    if (error) { toast.error("Update failed"); return; }
    toast.success(supplier.is_active ? "Supplier deactivated" : "Supplier activated");
    await loadSuppliers();
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <Topbar title="Suppliers" subtitle="Vendor & purchase management">
        <Button
          size="sm"
          className="h-8 gap-1.5 text-xs"
          onClick={() => { setEditingSupplier(null); setShowPanel(true); }}
        >
          <Plus className="size-3" /> Add Supplier
        </Button>
      </Topbar>

      <div className="flex-1 overflow-hidden flex flex-col">
        {/* Stats bar */}
        <div className="grid grid-cols-3 gap-3 px-5 pt-4 pb-2 shrink-0">
          {[
            { label: "Active Suppliers", value: activeCount, icon: Truck, color: "text-emerald-600 dark:text-emerald-400" },
            { label: "Categories", value: categoriesUsed, icon: Package, color: "text-blue-600 dark:text-blue-400" },
            { label: "Inactive", value: suppliers.length - activeCount, icon: XCircle, color: "text-muted-foreground" },
          ].map(s => {
            const Icon = s.icon;
            return (
              <div key={s.label} className="border rounded-xl p-3 bg-card flex items-center gap-3">
                <div className="size-8 rounded-lg bg-muted flex items-center justify-center shrink-0">
                  <Icon className="size-4 text-muted-foreground" />
                </div>
                <div>
                  <div className={cn("text-xl font-bold", s.color)}>{s.value}</div>
                  <div className="text-[12px] text-muted-foreground">{s.label}</div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex-1 overflow-hidden flex gap-0 px-5 pb-5 pt-2">
          {/* Left: list */}
          <div className="w-72 flex flex-col gap-2 shrink-0 mr-4">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
              <Input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search suppliers…"
                className="pl-8 h-8 text-sm"
              />
            </div>

            {/* Status pills */}
            <div className="flex gap-1">
              {(["all", "active", "inactive"] as const).map(s => (
                <button
                  key={s}
                  onClick={() => setStatusFilter(s)}
                  aria-pressed={statusFilter === s}
                  className={cn(
                    "px-2.5 py-1 rounded-full text-xs font-medium capitalize transition-colors",
                    statusFilter === s
                      ? "bg-foreground text-background"
                      : "bg-muted text-muted-foreground hover:text-foreground"
                  )}
                >
                  {s}
                </button>
              ))}
            </div>

            {/* Category filter */}
            <div className="flex flex-wrap gap-1">
              <button
                onClick={() => setCatFilter("all")}
                className={cn(
                  "px-2 py-0.5 rounded-full text-[12px] font-medium transition-colors",
                  catFilter === "all" ? "bg-foreground text-background" : "bg-muted text-muted-foreground hover:text-foreground"
                )}
              >
                All
              </button>
              {CATEGORIES.map(c => (
                <button
                  key={c.value}
                  onClick={() => setCatFilter(c.value)}
                  className={cn(
                    "px-2 py-0.5 rounded-full text-[12px] font-medium transition-colors",
                    catFilter === c.value ? "bg-foreground text-background" : "bg-muted text-muted-foreground hover:text-foreground"
                  )}
                >
                  {c.label}
                </button>
              ))}
            </div>

            {/* Supplier list */}
            <div className="flex-1 overflow-y-auto space-y-1.5">
              {loading ? (
                <div className="py-12 text-center text-xs text-muted-foreground">Loading…</div>
              ) : filtered.length === 0 ? (
                <div className="py-12 text-center">
                  <Truck className="size-8 mx-auto mb-2 text-muted-foreground/30" />
                  <p className="text-xs text-muted-foreground">
                    {suppliers.length === 0 ? "No suppliers yet" : "No matches"}
                  </p>
                  {suppliers.length === 0 && (
                    <button
                      onClick={() => { setEditingSupplier(null); setShowPanel(true); }}
                      className="mt-2 text-xs text-foreground underline"
                    >
                      Add your first supplier
                    </button>
                  )}
                </div>
              ) : (
                filtered.map(sup => {
                  const catMeta = getCatMeta(sup.category);
                  const isSelected = selectedId === sup.id;
                  return (
                    <button
                      key={sup.id}
                      onClick={() => setSelectedId(isSelected ? null : sup.id)}
                      className={cn(
                        "w-full text-left border rounded-xl p-3 transition-colors",
                        isSelected ? "bg-muted/60 border-foreground/20" : "bg-card hover:bg-muted/30",
                        !sup.is_active && "opacity-60"
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <p className="text-xs font-semibold truncate">{sup.name}</p>
                            {!sup.is_active && (
                              <span className="text-[11px] bg-muted text-muted-foreground px-1.5 py-0.5 rounded shrink-0">
                                Inactive
                              </span>
                            )}
                          </div>
                          {sup.contact_person && (
                            <p className="text-[12px] text-muted-foreground truncate">{sup.contact_person}</p>
                          )}
                        </div>
                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <span className={cn("text-[11px] font-semibold px-1.5 py-0.5 rounded", catMeta.color)}>
                            {catMeta.label}
                          </span>
                          <ChevronRight className={cn("size-3 text-muted-foreground transition-transform", isSelected && "rotate-90")} />
                        </div>
                      </div>
                      {sup.phone && (
                        <p className="text-[12px] text-muted-foreground mt-1">{sup.phone}</p>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right: detail */}
          <div className="flex-1 overflow-hidden">
            {!selected ? (
              <div className="h-full flex flex-col items-center justify-center text-center border rounded-xl bg-card p-8">
                <div className="size-14 rounded-2xl bg-muted flex items-center justify-center mb-4">
                  <Building2 className="size-6 text-muted-foreground/50" />
                </div>
                <p className="text-sm font-medium text-muted-foreground">Select a supplier to view details</p>
                <p className="text-xs text-muted-foreground/60 mt-1">or add a new one using the button above</p>
              </div>
            ) : (
              <div className="h-full overflow-y-auto border rounded-xl bg-card">
                {/* Header */}
                <div className="flex items-start justify-between gap-4 px-5 py-4 border-b sticky top-0 bg-card z-10">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-sm font-bold">{selected.name}</h2>
                      <span className={cn("text-[11px] font-semibold px-1.5 py-0.5 rounded", getCatMeta(selected.category).color)}>
                        {getCatMeta(selected.category).label}
                      </span>
                      {selected.is_active
                        ? <span className="text-[11px] bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 px-1.5 py-0.5 rounded font-semibold">Active</span>
                        : <span className="text-[11px] bg-muted text-muted-foreground px-1.5 py-0.5 rounded font-semibold">Inactive</span>
                      }
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {getPaymentLabel(selected.payment_terms)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs gap-1"
                      onClick={() => toggleActive(selected)}
                    >
                      {selected.is_active
                        ? <><XCircle className="size-3" /> Deactivate</>
                        : <><CheckCircle2 className="size-3" /> Activate</>
                      }
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs gap-1"
                      onClick={() => { setEditingSupplier(selected); setShowPanel(true); }}
                    >
                      <Pencil className="size-3" /> Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs gap-1 text-destructive hover:bg-destructive/10"
                      onClick={() => handleDelete(selected)}
                      aria-label={`Delete ${selected.name}`}
                    >
                      <Trash2 className="size-3" aria-hidden="true" />
                    </Button>
                  </div>
                </div>

                <div className="p-5 space-y-5">
                  {/* Contact info */}
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-3">Contact</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {selected.contact_person && (
                        <div className="flex items-start gap-2.5">
                          <div className="size-7 rounded-lg bg-muted flex items-center justify-center shrink-0 mt-0.5">
                            <Building2 className="size-3.5 text-muted-foreground" />
                          </div>
                          <div>
                            <p className="text-[12px] text-muted-foreground">Contact Person</p>
                            <p className="text-xs font-medium">{selected.contact_person}</p>
                          </div>
                        </div>
                      )}
                      {selected.phone && (
                        <div className="flex items-start gap-2.5">
                          <div className="size-7 rounded-lg bg-muted flex items-center justify-center shrink-0 mt-0.5">
                            <Phone className="size-3.5 text-muted-foreground" />
                          </div>
                          <div>
                            <p className="text-[12px] text-muted-foreground">Phone</p>
                            <a href={`tel:${selected.phone}`} className="text-xs font-medium hover:underline">{selected.phone}</a>
                          </div>
                        </div>
                      )}
                      {selected.email && (
                        <div className="flex items-start gap-2.5">
                          <div className="size-7 rounded-lg bg-muted flex items-center justify-center shrink-0 mt-0.5">
                            <Mail className="size-3.5 text-muted-foreground" />
                          </div>
                          <div>
                            <p className="text-[12px] text-muted-foreground">Email</p>
                            <a href={`mailto:${selected.email}`} className="text-xs font-medium hover:underline">{selected.email}</a>
                          </div>
                        </div>
                      )}
                      {selected.address && (
                        <div className="flex items-start gap-2.5">
                          <div className="size-7 rounded-lg bg-muted flex items-center justify-center shrink-0 mt-0.5">
                            <MapPin className="size-3.5 text-muted-foreground" />
                          </div>
                          <div>
                            <p className="text-[12px] text-muted-foreground">Address</p>
                            <p className="text-xs font-medium whitespace-pre-line">{selected.address}</p>
                          </div>
                        </div>
                      )}
                      <div className="flex items-start gap-2.5">
                        <div className="size-7 rounded-lg bg-muted flex items-center justify-center shrink-0 mt-0.5">
                          <CreditCard className="size-3.5 text-muted-foreground" />
                        </div>
                        <div>
                          <p className="text-[12px] text-muted-foreground">Payment Terms</p>
                          <p className="text-xs font-medium">{getPaymentLabel(selected.payment_terms)}</p>
                        </div>
                      </div>
                    </div>

                    {selected.notes && (
                      <div className="mt-3 p-3 bg-muted/50 rounded-lg">
                        <p className="text-[12px] text-muted-foreground mb-1">Notes</p>
                        <p className="text-xs">{selected.notes}</p>
                      </div>
                    )}
                  </div>

                  {/* Linked ingredients */}
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-3">
                      Inventory items from this supplier
                    </h3>
                    {loadingIngredients ? (
                      <div className="py-6 text-center text-xs text-muted-foreground">Loading…</div>
                    ) : linkedIngredients.length === 0 ? (
                      <div className="py-6 text-center border rounded-lg">
                        <Package className="size-6 mx-auto mb-1.5 text-muted-foreground/30" />
                        <p className="text-xs text-muted-foreground">
                          No ingredients linked to this supplier yet.
                        </p>
                        <p className="text-[12px] text-muted-foreground/60 mt-0.5">
                          Set the supplier name on ingredients in Inventory to link them here.
                        </p>
                      </div>
                    ) : (
                      <div className="border rounded-lg overflow-hidden">
                        <table className="w-full text-xs">
                          <thead>
                            <tr className="bg-muted/50 border-b">
                              <th className="text-left px-3 py-2 font-medium">Ingredient</th>
                              <th className="text-left px-3 py-2 font-medium">Category</th>
                              <th className="text-right px-3 py-2 font-medium">In Stock</th>
                              <th className="text-right px-3 py-2 font-medium">Cost/Unit</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y">
                            {linkedIngredients.map(ing => {
                              const status = stockStatus(ing.current_stock, ing.min_stock);
                              return (
                                <tr key={ing.id} className="hover:bg-muted/20">
                                  <td className="px-3 py-2 font-medium">{ing.name}</td>
                                  <td className="px-3 py-2 text-muted-foreground capitalize">{ing.category.replace("-", " ")}</td>
                                  <td className={cn(
                                    "px-3 py-2 text-right font-semibold tabular-nums",
                                    status === "ok" && "text-emerald-600",
                                    status === "low" && "text-amber-500",
                                    status === "out" && "text-red-500"
                                  )}>
                                    {ing.current_stock} {ing.unit}
                                  </td>
                                  <td className="px-3 py-2 text-right text-muted-foreground tabular-nums">
                                    ₹{Number(ing.cost_per_unit).toFixed(2)}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {showPanel && (
        <SupplierPanel
          editing={editingSupplier}
          onClose={() => { setShowPanel(false); setEditingSupplier(null); }}
          onSave={saveSupplier}
        />
      )}
    </div>
  );
}
