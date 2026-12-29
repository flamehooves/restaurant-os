"use client";

import Image from "next/image";
import { Search, Star, Plus, Minus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { NoteButton } from "@/components/pos/item-note";
import type { CartItem, CategoryRow, MenuItemRow, TableHeader } from "./types";

export function MenuView({ info, categories, items, cart, search, onSearch, category, onCategory, onAdd, onQty, onNote }: {
  info: TableHeader; categories: CategoryRow[]; items: MenuItemRow[]; cart: CartItem[];
  search: string; onSearch: (s: string) => void; category: string; onCategory: (c: string) => void;
  onAdd: (m: MenuItemRow) => void; onQty: (id: string, d: number) => void; onNote: (id: string) => void;
}) {
  const q = search.trim().toLowerCase();
  const shown = items.filter(i => (!q || i.name.toLowerCase().includes(q) || String(i.item_code).includes(q))
    && (category === "all" || i.category_id === category));
  const popular = !q && category === "all" ? items.filter(i => i.is_popular).slice(0, 8) : [];
  const usedCats = categories.filter(c => items.some(i => i.category_id === c.id));
  const sections = category === "all" && !q
    ? usedCats.map(c => ({ cat: c, list: shown.filter(i => i.category_id === c.id) })).filter(s => s.list.length)
    : [{ cat: null as CategoryRow | null, list: shown }];
  const qty = (id: string) => cart.filter(c => c.menuItemId === id).reduce((n, c) => n + c.quantity, 0);
  const noteOf = (id: string) => cart.find(c => c.menuItemId === id)?.notes;

  return (
    <>
      <header className="bg-white px-4 pt-5 pb-4">
        <div className="flex items-center gap-3">
          {info.logo
            ? <Image src={info.logo} alt="" width={44} height={44} className="size-11 rounded-2xl object-cover ring-1 ring-black/5" unoptimized />
            : <span aria-hidden className="size-11 rounded-2xl bg-emerald-700 text-white flex items-center justify-center text-lg font-bold">{info.name.slice(0, 1).toUpperCase()}</span>}
          <div className="min-w-0 flex-1">
            <h1 className="text-[19px] font-bold leading-tight truncate">{info.name}</h1>
            <p className="text-[13px] text-neutral-500 truncate">{info.outlet ? `${info.outlet} · ` : ""}Dine-in</p>
          </div>
          <span className="shrink-0 rounded-full bg-emerald-50 text-emerald-800 text-[13px] font-semibold px-3 py-1.5">Table {info.table}</span>
        </div>
        <label className="mt-4 flex items-center gap-2.5 h-12 rounded-2xl bg-neutral-100 px-4 focus-within:ring-2 focus-within:ring-emerald-600">
          <Search className="size-[18px] text-neutral-500 shrink-0" aria-hidden />
          <span className="sr-only">Search the menu</span>
          <input value={search} onChange={e => onSearch(e.target.value)} placeholder="Search dishes or item code"
            className="flex-1 bg-transparent text-[15px] outline-none placeholder:text-neutral-500" />
          {search && <button type="button" onClick={() => onSearch("")} aria-label="Clear search" className="p-1 -mr-1 rounded-full text-neutral-500"><X className="size-4" aria-hidden /></button>}
        </label>
      </header>

      <nav aria-label="Menu categories" className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-neutral-100">
        <div className="flex gap-2 overflow-x-auto px-4 py-3 [scrollbar-width:none]">
          {[{ id: "all", name: "All" }, ...usedCats].map(c => (
            <button key={c.id} type="button" onClick={() => onCategory(c.id)} aria-pressed={category === c.id}
              className={cn("shrink-0 h-9 px-4 rounded-full text-[14px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600",
                category === c.id ? "bg-neutral-900 text-white" : "bg-neutral-100 text-neutral-700")}>
              {c.name}
            </button>
          ))}
        </div>
      </nav>

      {popular.length > 0 && (
        <section aria-labelledby="popular-h" className="bg-white mt-2 pt-5 pb-6">
          <h2 id="popular-h" className="px-4 text-[17px] font-bold">Most ordered here</h2>
          <div className="mt-3 flex gap-3 overflow-x-auto px-4 scroll-px-4 snap-x [scrollbar-width:none]">
            {popular.map(i => {
              const n = qty(i.id);
              return (
                <div key={i.id} className="snap-start shrink-0 w-[148px]">
                  <div className="relative aspect-square rounded-2xl overflow-hidden bg-neutral-100">
                    {i.image_url && <Image src={i.image_url} alt="" fill sizes="148px" className="object-cover" unoptimized />}
                    <div className="absolute bottom-2 right-2">
                      <AddControl compact name={i.name} n={n} onAdd={() => onAdd(i)} onQty={d => onQty(i.id, d)} />
                    </div>
                  </div>
                  <p className="mt-2 text-[14px] font-semibold leading-snug line-clamp-2">{i.name}</p>
                  <p className="text-[14px] text-neutral-600">₹{i.price}</p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <div className="bg-white mt-2 pb-6">
        {shown.length === 0 && (
          <p className="px-4 py-16 text-center text-neutral-500">{q ? `Nothing matches "${search}".` : "Nothing on the menu right now."}</p>
        )}
        {sections.map(({ cat, list }) => (
          <section key={cat?.id ?? "list"} aria-labelledby={cat ? `cat-${cat.id}` : undefined} className="px-4">
            {cat && <h2 id={`cat-${cat.id}`} className="pt-6 pb-1 text-[17px] font-bold">{cat.name} <span className="font-normal text-neutral-400">({list.length})</span></h2>}
            {list.map(i => {
              const n = qty(i.id);
              return (
                <article key={i.id} className="flex gap-4 py-5 border-b border-dashed border-neutral-200 last:border-0">
                  <div className="flex-1 min-w-0">
                    {i.is_popular && <p className="flex items-center gap-1 text-[12px] font-semibold text-amber-700"><Star className="size-3.5 fill-current" aria-hidden />Bestseller</p>}
                    <h3 className="mt-0.5 text-[16px] font-semibold leading-snug">{i.name}</h3>
                    <p className="mt-0.5 text-[15px] font-medium">₹{i.price}</p>
                    {i.description && <p className="mt-1.5 text-[13px] leading-relaxed text-neutral-500 line-clamp-2">{i.description}</p>}
                    {n > 0 && <NoteButton note={noteOf(i.id)} onClick={() => onNote(i.id)} className="mt-2" />}
                  </div>
                  <div className="relative w-[118px] shrink-0 pb-3">
                    <div className="h-[112px] rounded-2xl overflow-hidden bg-neutral-100">
                      {i.image_url
                        ? <Image src={i.image_url} alt="" width={118} height={112} className="size-full object-cover" unoptimized />
                        : <div aria-hidden className="size-full flex items-center justify-center text-3xl font-bold text-neutral-300">{i.name.slice(0, 1)}</div>}
                    </div>
                    <div className="absolute bottom-0 left-1/2 -translate-x-1/2">
                      <AddControl name={i.name} n={n} onAdd={() => onAdd(i)} onQty={d => onQty(i.id, d)} />
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        ))}
      </div>
    </>
  );
}

function AddControl({ name, n, onAdd, onQty, compact }: { name: string; n: number; onAdd: () => void; onQty: (d: number) => void; compact?: boolean }) {
  const base = "bg-white text-emerald-700 font-bold shadow-[0_4px_14px_-4px_rgba(0,0,0,0.25)] ring-1 ring-black/10 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600";
  if (n === 0) {
    return compact
      ? <button type="button" onClick={onAdd} aria-label={`Add ${name}`} className={cn(base, "size-9 flex items-center justify-center")}><Plus className="size-4" aria-hidden /></button>
      : <button type="button" onClick={onAdd} aria-label={`Add ${name}`} className={cn(base, "h-9 w-[92px] text-[14px] tracking-wide")}>ADD</button>;
  }
  return (
    <div className={cn(base, "h-9 flex items-center", compact ? "w-[84px]" : "w-[92px]")}>
      <button type="button" onClick={() => onQty(-1)} aria-label={`One less ${name}`} className="h-full flex-1 flex items-center justify-center"><Minus className="size-4" aria-hidden /></button>
      <span className="tabular-nums text-[14px]" aria-live="polite">{n}</span>
      <button type="button" onClick={() => onQty(1)} aria-label={`One more ${name}`} className="h-full flex-1 flex items-center justify-center"><Plus className="size-4" aria-hidden /></button>
    </div>
  );
}
