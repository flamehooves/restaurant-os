"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import Image from "next/image";
import { Topbar } from "@/components/layout/topbar";
import { useOrg } from "@/contexts/org-context";
import {
  getMenuCategories, createMenuCategory,
  getMenuItems, createMenuItem, updateMenuItem, deleteMenuItem, toggleMenuItemAvailability,
} from "@/lib/crud";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { SearchExpand } from "@/components/ui/search-expand";
import {
  Search, Plus, X, Pencil, Trash2, Check, BookOpen,
  Upload, Link2, ImageIcon, Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { limitMessage } from "@/lib/plans";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";

interface Category { id: string; name: string; sort_order: number; }
interface Item {
  id: string; category_id: string; item_code: number; name: string;
  description: string | null; price: number; image_url: string | null;
  is_available: boolean; is_popular: boolean;
  station?: string | null;
}

const BLANK = {
  category_id: "", item_code: 0, name: "", description: "",
  price: 0, image_url: "", is_available: true, is_popular: false, station: "",
};

/** Suggested prep stations (migration 016) — free text, these are just shortcuts */
const STATION_SUGGESTIONS = ["Tea", "Coffee", "Dosa", "Juice", "Grill", "Tandoor", "Wok", "Bar", "Desserts"];

const UNSPLASH_KEY = process.env.NEXT_PUBLIC_UNSPLASH_ACCESS_KEY ?? "";

// ─── Image Picker ────────────────────────────────────────────────────────────

type ImageTab = "upload" | "unsplash" | "url";

/** Unsplash API guidelines: hotlink the image, credit the photographer, ping download_location when used */
interface UnsplashPhoto { id: string; thumb: string; small: string; alt: string; author: string; authorUrl: string; downloadLocation: string; }
const UTM = "utm_source=restos&utm_medium=referral";

function ImagePicker({
  orgId,
  itemName,
  value,
  onChange,
}: {
  orgId: string;
  itemName: string;
  value: string;
  onChange: (url: string) => void;
}) {
  const [tab, setTab] = useState<ImageTab>("upload");
  const [uploading, setUploading]       = useState(false);
  const [unsplashQuery, setUnsplashQuery] = useState(itemName);
  const [unsplashResults, setUnsplashResults] = useState<UnsplashPhoto[]>([]);
  const [searching, setSearching]       = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // Auto-search when item name is set
  useEffect(() => { setUnsplashQuery(itemName); }, [itemName]);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) { toast.error("Please select an image"); return; }
    if (file.size > 5 * 1024 * 1024) { toast.error("Image must be under 5 MB"); return; }
    setUploading(true);
    try {
      const sb = createClient();
      const ext = file.name.split(".").pop() ?? "jpg";
      const path = `${orgId}/${Date.now()}.${ext}`;
      const { error } = await sb.storage.from("menu-images").upload(path, file, { upsert: true });
      if (error) throw error;
      const { data: { publicUrl } } = sb.storage.from("menu-images").getPublicUrl(path);
      onChange(publicUrl);
      toast.success("Image uploaded");
    } catch {
      toast.error("Upload failed — make sure a 'menu-images' storage bucket exists in Supabase");
    }
    setUploading(false);
  }

  async function searchUnsplash() {
    if (!UNSPLASH_KEY) { toast.error("Add NEXT_PUBLIC_UNSPLASH_ACCESS_KEY to .env.local"); return; }
    if (!unsplashQuery.trim()) return;
    setSearching(true);
    try {
      const res = await fetch(
        `https://api.unsplash.com/search/photos?query=${encodeURIComponent(unsplashQuery)}&per_page=9&orientation=squarish&client_id=${UNSPLASH_KEY}`
      );
      const json = await res.json();
      setUnsplashResults((json.results ?? []).map((p: Record<string, unknown>) => ({
        id: p.id as string,
        thumb: (p.urls as Record<string, string>).thumb,
        small: (p.urls as Record<string, string>).small,
        alt: (p.alt_description as string) ?? "",
        author: ((p.user as Record<string, unknown>)?.name as string) ?? "Unknown",
        authorUrl: `${((p.user as Record<string, Record<string, string>>)?.links?.html) ?? "https://unsplash.com"}?${UTM}`,
        downloadLocation: ((p.links as Record<string, string>)?.download_location) ?? "",
      })));
    } catch {
      toast.error("Unsplash search failed");
    }
    setSearching(false);
  }

  return (
    <div className="space-y-2">
      <Label className="text-xs">Photo</Label>

      {/* Preview */}
      {value && (
        <div className="relative h-28 rounded-lg overflow-hidden border group">
          <Image src={value} alt="Selected item photo" fill className="object-cover" unoptimized />
          <button
            onClick={() => onChange("")}
            aria-label="Remove photo"
            className="absolute top-1 right-1 size-5 rounded-full bg-black/60 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
          >
            <X className="size-3" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 border rounded-lg p-0.5 bg-muted/40">
        {([
          { key: "upload",   icon: Upload,    label: "Upload" },
          { key: "unsplash", icon: ImageIcon, label: "Unsplash" },
          { key: "url",      icon: Link2,     label: "URL" },
        ] as const).map(t => (
          <button key={t.key} onClick={() => setTab(t.key)} aria-pressed={tab === t.key}
            className={cn("flex-1 flex items-center justify-center gap-1 py-1 rounded-md text-[13px] font-medium transition-colors",
              tab === t.key ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"
            )}>
            <t.icon className="size-3" />{t.label}
          </button>
        ))}
      </div>

      {/* Upload tab */}
      {tab === "upload" && (
        <button
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          className="w-full border-2 border-dashed rounded-lg p-4 text-center hover:border-foreground/40 transition-colors text-muted-foreground hover:text-foreground"
        >
          {uploading
            ? <><Loader2 className="size-4 inline animate-spin mr-1.5" />Uploading…</>
            : <><Upload className="size-4 inline mr-1.5" />Click to upload from computer</>
          }
          <input ref={fileRef} type="file" accept="image/*" className="sr-only" onChange={handleUpload} />
        </button>
      )}

      {/* Unsplash tab */}
      {tab === "unsplash" && (
        <div className="space-y-2">
          <div className="flex gap-1.5">
            <Input
              value={unsplashQuery}
              onChange={e => setUnsplashQuery(e.target.value)}
              onKeyDown={e => e.key === "Enter" && searchUnsplash()}
              placeholder="Search food photos…"
              className="h-7 text-xs flex-1"
            />
            <Button size="sm" className="h-7 text-xs px-3" onClick={searchUnsplash} disabled={searching} aria-label="Search Unsplash">
              {searching ? <Loader2 className="size-3 animate-spin" aria-hidden="true" /> : <Search className="size-3" aria-hidden="true" />}
            </Button>
          </div>
          {unsplashResults.length > 0 ? (
            <div className="grid grid-cols-3 gap-1">
              {unsplashResults.map(photo => (
                <button
                  key={photo.id}
                  onClick={() => {
                    onChange(photo.small);
                    // Required by the Unsplash API guidelines when a photo is used
                    if (photo.downloadLocation) void fetch(`${photo.downloadLocation}&client_id=${UNSPLASH_KEY}`).catch(() => {});
                  }}
                  aria-label={`Use photo by ${photo.author}${photo.alt ? `: ${photo.alt}` : ""}`}
                  title={`Photo by ${photo.author} on Unsplash`}
                  aria-pressed={value === photo.small}
                  className={cn("relative aspect-square rounded-md overflow-hidden hover:opacity-80 transition-opacity border",
                    value === photo.small && "ring-2 ring-foreground"
                  )}
                >
                  <Image src={photo.thumb} alt="" fill className="object-cover" unoptimized />
                </button>
              ))}
              <p className="col-span-3 text-[11px] text-muted-foreground leading-snug">
                Photos by {unsplashResults.slice(0, 3).map((ph, i) => (
                  <span key={ph.id}>{i > 0 && ", "}<a href={ph.authorUrl} target="_blank" rel="noreferrer" className="underline">{ph.author}</a></span>
                ))}{unsplashResults.length > 3 ? " and others" : ""} on <a href={`https://unsplash.com/?${UTM}`} target="_blank" rel="noreferrer" className="underline">Unsplash</a>. Hover a photo to see its photographer.
              </p>
            </div>
          ) : (
            <p className="text-[13px] text-muted-foreground text-center py-3">
              {UNSPLASH_KEY ? "Search for food photos above" : "Add NEXT_PUBLIC_UNSPLASH_ACCESS_KEY to .env.local to enable"}
            </p>
          )}
        </div>
      )}

      {/* URL tab */}
      {tab === "url" && (
        <Input
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder="https://example.com/image.jpg"
          className="h-9 text-sm"
        />
      )}
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function MenuPage() {
  const { orgId, businessType } = useOrg();
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems]           = useState<Item[]>([]);
  const [loading, setLoading]       = useState(true);
  const [search, setSearch]         = useState("");
  const [activeCat, setActiveCat]   = useState("all");
  const [showPanel, setShowPanel]   = useState(false);
  const [editing, setEditing]       = useState<Item | null>(null);
  const [form, setForm]             = useState(BLANK);
  const [saving, setSaving]         = useState(false);
  const [addCatName, setAddCatName] = useState("");
  const [showAddCat, setShowAddCat] = useState(false);

  async function load() {
    const [cats, its] = await Promise.all([getMenuCategories(orgId), getMenuItems(orgId)]);
    setCategories(cats as Category[]);
    setItems(its as Item[]);
    setLoading(false);
  }

  useEffect(() => { load(); }, [orgId]);

  const filtered = useMemo(() => items.filter(item => {
    const q = search.toLowerCase();
    const matchSearch = item.name.toLowerCase().includes(q) || (item.description ?? "").toLowerCase().includes(q);
    const matchCat = activeCat === "all" || item.category_id === activeCat;
    return matchSearch && matchCat;
  }), [items, search, activeCat]);

  const grouped = useMemo(() => {
    const g: Record<string, Item[]> = {};
    filtered.forEach(i => { (g[i.category_id] ??= []).push(i); });
    return g;
  }, [filtered]);

  function openAdd() {
    setEditing(null);
    setForm({ ...BLANK, category_id: activeCat !== "all" ? activeCat : (categories[0]?.id ?? "") });
    setShowPanel(true);
  }

  function openEdit(item: Item) {
    setEditing(item);
    setForm({
      category_id: item.category_id,
      item_code:   item.item_code,
      name:        item.name,
      description: item.description ?? "",
      price:       item.price,
      image_url:   item.image_url ?? "",
      is_available: item.is_available,
      is_popular:  item.is_popular,
      station:     item.station ?? "",
    });
    setShowPanel(true);
  }

  async function saveItem() {
    const over = !editing && limitMessage(businessType, "menuItems", items.length);
    if (over) { toast.error(over); return; }
    if (!form.name.trim() || Number(form.price) <= 0) {
      toast.error("Name and price are required");
      return;
    }
    setSaving(true);
    if (editing) {
      const { station, ...rest } = form;
      // Only send `station` when it is used, so menus keep working before migration 016 is run
      const err = await updateMenuItem(editing.id, {
        ...rest, price: Number(form.price),
        ...(station.trim() || editing.station ? { station: station.trim() || null } : {}),
      });
      if (err) toast.error("Update failed: " + err.message);
      else toast.success("Item updated");
    } else {
      const { station, ...rest } = form;
      const { error } = await createMenuItem(orgId, {
        ...rest,
        ...(station.trim() ? { station: station.trim() } : {}),
        item_code: form.item_code || (items.length + 101),
        price: Number(form.price),
      });
      if (error) toast.error("Failed to add: " + error.message);
      else toast.success(`${form.name} added to menu`);
    }
    setSaving(false);
    setShowPanel(false);
    await load();
  }

  async function handleToggle(id: string, current: boolean) {
    setItems(prev => prev.map(i => i.id === id ? { ...i, is_available: !current } : i));
    const err = await toggleMenuItemAvailability(id, !current);
    if (err) { toast.error("Update failed"); load(); }
  }

  async function handleDelete(item: Item) {
    if (!confirm(`Delete "${item.name}"? This cannot be undone.`)) return;
    const err = await deleteMenuItem(item.id);
    if (err) toast.error("Delete failed");
    else { toast.success("Item deleted"); load(); }
  }

  async function addCategory() {
    if (!addCatName.trim()) return;
    const { error } = await createMenuCategory(orgId, addCatName.trim(), categories.length + 1);
    if (error) toast.error("Failed: " + error.message);
    else { toast.success("Category added"); setAddCatName(""); setShowAddCat(false); await load(); }
  }

  const displayCats = activeCat === "all" ? categories : categories.filter(c => c.id === activeCat);

  function f<K extends keyof typeof BLANK>(key: K) {
    return (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setForm(p => ({ ...p, [key]: e.target.value }));
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <Topbar title="Menu" subtitle={loading ? "Loading…" : `${items.length} items · ${categories.length} categories`} />

      <div className="flex h-full overflow-hidden">
        {/* Category sidebar */}
        <div className="w-52 shrink-0 border-r flex flex-col bg-muted/20 overflow-y-auto">
          <div className="p-3 border-b">
            {showAddCat ? (
              <div className="flex items-center gap-1">
                <Input
                  autoFocus value={addCatName}
                  onChange={e => setAddCatName(e.target.value)}
                  onKeyDown={e => { if (e.key === "Enter") addCategory(); if (e.key === "Escape") setShowAddCat(false); }}
                  placeholder="Category name"
                  className="h-7 text-xs flex-1"
                />
                <button onClick={addCategory} aria-label="Save category" className="p-1 text-emerald-600 hover:text-emerald-700"><Check className="size-3.5" aria-hidden="true" /></button>
                <button onClick={() => setShowAddCat(false)} aria-label="Cancel adding category" className="p-1 text-muted-foreground hover:text-foreground"><X className="size-3.5" aria-hidden="true" /></button>
              </div>
            ) : (
              <Button size="sm" variant="outline" className="w-full h-8 gap-1.5 text-xs" onClick={() => setShowAddCat(true)}>
                <Plus className="size-3" /> Add Category
              </Button>
            )}
          </div>
          <nav className="p-2 space-y-0.5">
            <button
              onClick={() => setActiveCat("all")}
              aria-pressed={activeCat === "all"}
              className={cn("w-full flex items-center justify-between px-3 py-2 rounded-md text-xs font-medium transition-colors",
                activeCat === "all" ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted")}
            >
              <span>All Items</span>
              <span className={cn("text-[12px] tabular-nums", activeCat === "all" ? "text-background/70" : "")}>{items.length}</span>
            </button>
            {categories.map(cat => (
              <button
                key={cat.id}
                onClick={() => setActiveCat(cat.id)}
                aria-pressed={activeCat === cat.id}
                className={cn("w-full flex items-center justify-between px-3 py-2 rounded-md text-xs font-medium transition-colors",
                  activeCat === cat.id ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted")}
              >
                <span className="truncate">{cat.name}</span>
                <span className={cn("text-[12px] tabular-nums shrink-0 ml-1", activeCat === cat.id ? "text-background/70" : "")}>
                  {items.filter(i => i.category_id === cat.id).length}
                </span>
              </button>
            ))}
          </nav>
        </div>

        {/* Main content */}
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="flex items-center gap-2 px-5 py-3 border-b bg-background shrink-0">
            <SearchExpand value={search} onChange={setSearch} placeholder="Search items…" collapsedWidth="12rem" expandedWidth="24rem" />
            <div className="ml-auto">
              <Button size="sm" className="h-8 gap-1.5 text-xs" onClick={openAdd}>
                <Plus className="size-3" /> Add Item
              </Button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-6">
            {loading ? (
              <div className="flex items-center justify-center py-20 text-xs text-muted-foreground">Loading menu…</div>
            ) : items.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-24 text-center">
                <div className="size-14 rounded-2xl bg-muted flex items-center justify-center mb-4">
                  <BookOpen className="size-6 text-muted-foreground" />
                </div>
                <p className="text-sm font-medium mb-1">Your menu is empty</p>
                <p className="text-xs text-muted-foreground mb-4 max-w-xs">
                  Add categories first, then add your dishes. QR ordering uses this menu.
                </p>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs" onClick={() => setShowAddCat(true)}>
                    <Plus className="size-3" /> Add Category
                  </Button>
                  <Button size="sm" className="h-8 gap-1.5 text-xs" onClick={openAdd} disabled={categories.length === 0}>
                    <Plus className="size-3" /> Add Item
                  </Button>
                </div>
              </div>
            ) : (
              displayCats.map(cat => {
                const catItems = grouped[cat.id] ?? [];
                if (catItems.length === 0) return null;
                return (
                  <div key={cat.id}>
                    <div className="flex items-center gap-2 mb-3">
                      <h3 className="text-sm font-semibold">{cat.name}</h3>
                      <span className="text-xs text-muted-foreground">{catItems.length} items</span>
                    </div>
                    <div className="border rounded-xl bg-card overflow-hidden">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b bg-muted/30">
                            <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Item</th>
                            <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground">Price</th>
                            <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground">Available</th>
                            <th className="w-20 px-3 py-2.5" />
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {catItems.map(item => (
                            <tr key={item.id} className={cn("hover:bg-muted/20 transition-colors", !item.is_available && "opacity-50")}>
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-3">
                                  {item.image_url ? (
                                    <div className="size-9 rounded-md overflow-hidden shrink-0">
                                      <Image src={item.image_url} alt="" width={36} height={36} className="object-cover w-full h-full" unoptimized />
                                    </div>
                                  ) : (
                                    <div className="size-9 rounded-md bg-muted flex items-center justify-center text-lg shrink-0">🍽️</div>
                                  )}
                                  <div>
                                    <div className="text-xs font-medium flex items-center gap-1.5">
                                      {item.name}
                                      {item.is_popular && (
                                        <span className="text-[11px] bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 px-1.5 py-px rounded-full font-semibold whitespace-nowrap">Popular</span>
                                      )}
                                      {item.station && (
                                        <span className="text-[11px] bg-muted text-muted-foreground px-1.5 py-px rounded-full font-semibold whitespace-nowrap">{item.station}</span>
                                      )}
                                    </div>
                                    <div className="text-[12px] text-muted-foreground line-clamp-1 max-w-56">{item.description}</div>
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-3 text-right text-xs font-semibold tabular-nums">
                                ₹{Number(item.price).toFixed(2)}
                              </td>
                              <td className="px-4 py-3 text-right">
                                <Switch checked={item.is_available} onCheckedChange={() => handleToggle(item.id, item.is_available)} aria-label={`${item.name} available`} className="scale-75" />
                              </td>
                              <td className="px-3 py-3">
                                <div className="flex items-center gap-1 justify-end">
                                  <button onClick={() => openEdit(item)} aria-label={`Edit ${item.name}`} className="p-1 rounded hover:bg-muted transition-colors text-muted-foreground hover:text-foreground">
                                    <Pencil className="size-3.5" aria-hidden="true" />
                                  </button>
                                  <button onClick={() => handleDelete(item)} aria-label={`Delete ${item.name}`} className="p-1 rounded hover:bg-destructive/10 transition-colors text-muted-foreground hover:text-destructive">
                                    <Trash2 className="size-3.5" aria-hidden="true" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Add / Edit panel */}
        {showPanel && (
          <>
            <div className="fixed inset-0 z-40 bg-black/20" onClick={() => setShowPanel(false)} />
            <div className="fixed right-0 top-0 h-full w-80 z-50 bg-background border-l flex flex-col shadow-xl">
              <div className="flex items-center justify-between px-4 py-3 border-b shrink-0">
                <h3 className="text-sm font-semibold">{editing ? "Edit Item" : "New Menu Item"}</h3>
                <button onClick={() => setShowPanel(false)} aria-label="Close" className="text-muted-foreground hover:text-foreground">
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">Category *</Label>
                  <select value={form.category_id} onChange={f("category_id")}
                    className="w-full text-sm bg-muted rounded-lg px-3 py-2 border-0 outline-none focus:ring-1 focus:ring-ring">
                    {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Item Name *</Label>
                  <Input value={form.name} onChange={f("name")} placeholder="e.g. Butter Chicken" className="h-9 text-sm" autoFocus={!editing} />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Description</Label>
                  <textarea value={form.description} onChange={f("description")}
                    placeholder="Brief description of the dish…" rows={2}
                    className="w-full text-sm bg-muted rounded-lg px-3 py-2 border-0 outline-none focus:ring-1 focus:ring-ring resize-none" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Price (₹) *</Label>
                    <Input type="number" min={0} step={0.5} value={form.price || ""}
                      onChange={e => setForm(p => ({ ...p, price: Number(e.target.value) }))}
                      className="h-9 text-sm" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Item Code</Label>
                    <Input type="number" value={form.item_code || ""}
                      onChange={e => setForm(p => ({ ...p, item_code: Number(e.target.value) }))}
                      placeholder="Auto" className="h-9 text-sm" />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Prep station</Label>
                  <Input value={form.station} onChange={f("station")} list="station-suggestions"
                    placeholder="e.g. Tea, Dosa — leave empty if nothing to prepare" className="h-9 text-sm" />
                  <datalist id="station-suggestions">
                    {[...new Set([...items.map(i => i.station).filter(Boolean) as string[], ...STATION_SUGGESTIONS])].map(s => <option key={s} value={s} />)}
                  </datalist>
                  <p className="text-[12px] text-muted-foreground">Orders for this item appear on that station&apos;s screen (e.g. the tea master&apos;s phone).</p>
                </div>

                {/* Image Picker */}
                <ImagePicker
                  orgId={orgId}
                  itemName={form.name}
                  value={form.image_url}
                  onChange={url => setForm(p => ({ ...p, image_url: url }))}
                />

                <div className="flex items-center justify-between pt-1">
                  <Label className="text-xs cursor-pointer">Mark as Popular</Label>
                  <Switch checked={form.is_popular} onCheckedChange={v => setForm(p => ({ ...p, is_popular: v }))} className="scale-75" />
                </div>
                <div className="flex items-center justify-between">
                  <Label className="text-xs cursor-pointer">Available for order</Label>
                  <Switch checked={form.is_available} onCheckedChange={v => setForm(p => ({ ...p, is_available: v }))} className="scale-75" />
                </div>
              </div>
              <div className="p-4 border-t shrink-0 flex gap-2">
                <Button size="sm" className="flex-1 h-8 text-xs" onClick={saveItem} disabled={saving}>
                  {saving ? "Saving…" : editing ? "Save Changes" : "Add to Menu"}
                </Button>
                <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => setShowPanel(false)}>Cancel</Button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
