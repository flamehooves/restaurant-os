"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import { X, Minus, Plus, Gift, Loader2 } from "lucide-react";
import { NoteButton } from "@/components/pos/item-note";
import { TAX_RATE, type CartItem, type TableHeader } from "./types";

export function CartSheet({ info, cart, onQty, onNote, onClose, name, setName, phone, setPhone, request, setRequest, placing, error, onPlace }: {
  info: TableHeader; cart: CartItem[]; onQty: (id: string, d: number) => void; onNote: (id: string) => void; onClose: () => void;
  name: string; setName: (s: string) => void; phone: string; setPhone: (s: string) => void;
  request: string; setRequest: (s: string) => void; placing: boolean; error: string | null; onPlace: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const subtotal = cart.reduce((s, c) => s + c.total, 0);
  const tax = Math.round(subtotal * TAX_RATE * 100) / 100;
  const total = subtotal + tax;
  // Same rule as the POS: 1 point per rupee of the paid bill
  const points = Math.floor(total);
  const phoneOk = phone.replace(/\D/g, "").length >= 10;
  const phoneBad = phone.trim() !== "" && !phoneOk;

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [onClose]);

  const field = "mt-1.5 w-full h-12 rounded-xl border border-neutral-200 bg-white px-3.5 text-[15px] outline-none focus-visible:ring-2 focus-visible:ring-emerald-600";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div className="absolute inset-0 bg-black/45" onClick={onClose} aria-hidden />
      <div role="dialog" aria-modal="true" aria-labelledby="cart-title"
        className="relative w-full max-w-[520px] max-h-[94dvh] flex flex-col rounded-t-3xl bg-neutral-100 animate-in slide-in-from-bottom duration-200">
        <div className="flex items-center gap-3 px-4 pt-4 pb-3 bg-white rounded-t-3xl border-b border-neutral-100">
          <div className="flex-1 min-w-0">
            <h2 id="cart-title" className="text-[18px] font-bold">Your order</h2>
            <p className="text-[13px] text-neutral-500">{info.name} · Table {info.table}</p>
          </div>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close cart"
            className="size-9 rounded-full bg-neutral-100 flex items-center justify-center focus-visible:outline-2 focus-visible:outline-emerald-600"><X className="size-4" aria-hidden /></button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          <section className="rounded-2xl bg-white p-4">
            <ul className="divide-y divide-dashed divide-neutral-200">
              {cart.map(c => (
                <li key={c.menuItemId} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                  {c.imageUrl
                    ? <Image src={c.imageUrl} alt="" width={48} height={48} className="size-12 rounded-xl object-cover shrink-0" unoptimized />
                    : <span aria-hidden className="size-12 rounded-xl bg-neutral-100 shrink-0" />}
                  <div className="flex-1 min-w-0">
                    <p className="text-[15px] font-medium leading-snug">{c.name}</p>
                    <p className="text-[13px] text-neutral-500">₹{c.unitPrice} each</p>
                    <NoteButton note={c.notes} onClick={() => onNote(c.menuItemId)} className="mt-1" />
                  </div>
                  <div className="flex flex-col items-end gap-1.5">
                    <div className="h-8 w-[84px] flex items-center rounded-lg ring-1 ring-emerald-700/30 text-emerald-700 font-bold">
                      <button type="button" onClick={() => onQty(c.menuItemId, -1)} aria-label={`One less ${c.name}`} className="h-full flex-1 flex items-center justify-center"><Minus className="size-3.5" aria-hidden /></button>
                      <span className="tabular-nums text-[14px]">{c.quantity}</span>
                      <button type="button" onClick={() => onQty(c.menuItemId, 1)} aria-label={`One more ${c.name}`} className="h-full flex-1 flex items-center justify-center"><Plus className="size-3.5" aria-hidden /></button>
                    </div>
                    <span className="text-[14px] font-medium tabular-nums">₹{c.total}</span>
                  </div>
                </li>
              ))}
            </ul>
            <label htmlFor="g-request" className="mt-4 block text-[13px] font-medium text-neutral-600">For the whole order <span className="font-normal text-neutral-400">(optional)</span></label>
            <input id="g-request" value={request} onChange={e => setRequest(e.target.value)} maxLength={200}
              placeholder="Allergies, e.g. no nuts in anything" className={field} />
          </section>

          <section aria-labelledby="pts-h" className="rounded-2xl bg-white p-4">
            <div className="flex items-start gap-3">
              <span className="size-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0"><Gift className="size-5" aria-hidden /></span>
              <div>
                <h3 id="pts-h" className="text-[15px] font-semibold">Earn {points} loyalty points</h3>
                <p className="text-[13px] text-neutral-500 leading-snug">Add your phone number. Points reach your account when the bill is paid{info.loyalty ? `, and ${info.loyalty.redeem_at} points are worth ₹${info.loyalty.redeem_value} off` : ""}.</p>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-5 gap-2">
              <div className="col-span-3">
                <label htmlFor="g-phone" className="text-[13px] font-medium text-neutral-600">Phone <span className="font-normal text-neutral-400">(optional)</span></label>
                <input id="g-phone" type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={e => setPhone(e.target.value)}
                  placeholder="10-digit mobile" className={field} aria-invalid={phoneBad} aria-describedby="g-phone-hint" />
              </div>
              <div className="col-span-2">
                <label htmlFor="g-name" className="text-[13px] font-medium text-neutral-600">Name <span className="font-normal text-neutral-400">(optional)</span></label>
                <input id="g-name" autoComplete="given-name" value={name} onChange={e => setName(e.target.value)} placeholder="Your name" className={field} />
              </div>
            </div>
            <p id="g-phone-hint" className={phoneBad ? "mt-1.5 text-[12px] text-red-600" : "mt-1.5 text-[12px] text-neutral-500"}>
              {phoneBad ? "Enter all 10 digits to earn points." : "Shared only with this restaurant, for your order and points."}
            </p>
          </section>

          <section aria-label="Bill details" className="rounded-2xl bg-white p-4 text-[14px] space-y-2">
            <div className="flex justify-between text-neutral-600"><span>Item total</span><span className="tabular-nums">₹{subtotal.toFixed(0)}</span></div>
            <div className="flex justify-between text-neutral-600"><span>GST 5%</span><span className="tabular-nums">₹{tax.toFixed(2)}</span></div>
            <div className="flex justify-between pt-2 border-t border-dashed border-neutral-200 text-[16px] font-bold"><span>To pay</span><span className="tabular-nums">₹{total.toFixed(0)}</span></div>
            <p className="text-[12px] text-neutral-500">Added to your table&apos;s bill. Pay your server when you are done.</p>
          </section>

          <p className="px-2 pb-1 text-center text-[11px] text-neutral-500 leading-relaxed">
            Your order goes to this restaurant, using Restos. <a href="/privacy" target="_blank" className="underline">Privacy</a>
            {" · "}<a href={`/privacy/request?t=${info.tableId}`} target="_blank" className="underline">Your data</a>
          </p>
        </div>

        <div className="p-3 bg-white border-t border-neutral-100 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          {error && <p role="alert" className="mb-2 text-[14px] text-red-600">{error}</p>}
          <button type="button" onClick={onPlace} disabled={placing || cart.length === 0 || phoneBad}
            className="w-full h-14 rounded-2xl bg-emerald-700 text-white text-[16px] font-semibold flex items-center justify-between px-5 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700">
            <span className="tabular-nums">₹{total.toFixed(0)} <span className="font-normal text-white/75 text-[13px]">total</span></span>
            <span className="flex items-center gap-2">{placing ? <><Loader2 className="size-4 animate-spin" aria-hidden />Sending</> : "Place order"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
