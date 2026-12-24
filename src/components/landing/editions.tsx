import Link from "next/link";
import { Check, Coffee, UtensilsCrossed } from "lucide-react";
import { PLANS } from "@/lib/plans";
import { Reveal } from "./reveal";

export function Editions() {
  const tea = PLANS.tea_shop, resto = PLANS.restaurant;
  return (
    <section id="pricing" className="mx-auto max-w-7xl px-5 sm:px-8 py-24 sm:py-32 scroll-mt-16">
      <Reveal>
        <h2 className="text-3xl sm:text-5xl font-bold tracking-tighter max-w-[16ch] leading-[1.05]">Pick the edition that fits your shop.</h2>
      </Reveal>
      <div className="mt-12 grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] gap-5">
        <Reveal className="rounded-3xl bg-emerald-950 text-emerald-50 p-7 sm:p-10 flex flex-col">
          <div className="flex items-center gap-2 text-emerald-300"><Coffee className="size-5" /><span className="font-semibold">{tea.name} edition</span></div>
          <p className="mt-6 text-6xl sm:text-7xl font-bold tracking-tighter tabular-nums">₹{tea.pricePerMonth}<span className="text-xl font-medium text-emerald-300/80 tracking-normal"> / month</span></p>
          <p className="mt-3 text-emerald-100/80 max-w-[44ch]">{tea.tagline}.</p>
          <ul className="mt-8 grid sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
            {tea.includes.map(f => <li key={f} className="flex gap-2"><Check className="size-4 shrink-0 text-emerald-400 mt-0.5" />{f}</li>)}
          </ul>
          {tea.limits && (
            <p className="mt-8 pt-5 border-t border-emerald-800 text-sm text-emerald-200/80">
              {tea.limits.outlets} outlet, {tea.limits.staff} staff logins, {tea.limits.menuItems} menu items and {tea.limits.ingredients} stock items.
            </p>
          )}
          <Link href="/login" className="press-squash mt-8 self-start h-11 px-6 rounded-full bg-emerald-400 text-emerald-950 text-sm font-semibold inline-flex items-center whitespace-nowrap hover:bg-emerald-300">
            Get started
          </Link>
        </Reveal>
        <Reveal delay={0.08} className="rounded-3xl border p-7 sm:p-10 flex flex-col">
          <div className="flex items-center gap-2"><UtensilsCrossed className="size-5" /><span className="font-semibold">{resto.name} edition</span></div>
          <p className="mt-6 text-3xl font-bold tracking-tight">Everything in Restos</p>
          <p className="mt-3 text-muted-foreground max-w-[40ch]">{resto.tagline}.</p>
          <ul className="mt-8 space-y-3 text-sm">
            {resto.includes.map(f => <li key={f} className="flex gap-2"><Check className="size-4 shrink-0 text-emerald-600 mt-0.5" />{f}</li>)}
            {tea.excludes?.map(f => <li key={f} className="flex gap-2"><Check className="size-4 shrink-0 text-emerald-600 mt-0.5" />{f}</li>)}
          </ul>
        </Reveal>
      </div>
    </section>
  );
}
