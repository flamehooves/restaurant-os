import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PLANS } from "@/lib/plans";
import { Reveal } from "./reveal";

// Pricing as an editorial spread on deep forest: one big number, plain lists, no cards.
export function Editions() {
  const tea = PLANS.tea_shop, resto = PLANS.restaurant;
  return (
    <section id="pricing" className="bg-forest-deep text-ivory scroll-mt-16">
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8 py-24 sm:py-36">
        <Reveal className="grid lg:grid-cols-12 gap-8 items-end">
          <div className="lg:col-span-7">
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-forest-soft">Editions</p>
            <h2 className="mt-5 text-[2.4rem] sm:text-[3.6rem] lg:text-[4.2rem] font-semibold tracking-[-0.04em] leading-[1] text-balance">Pick the edition that fits your shop.</h2>
          </div>
          <p className="lg:col-span-4 lg:col-start-9 text-[1.05rem] text-ivory/65 leading-relaxed">Start small with the Tea Shop edition. Move to Restaurant when you add tables, waiters or more outlets. Your menu and history come with you.</p>
        </Reveal>

        <div className="mt-16 sm:mt-24 grid lg:grid-cols-12 gap-y-16 lg:gap-x-0 border-t border-ivory/15">
          <Reveal className="lg:col-span-7 pt-10 lg:pr-16">
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-ivory/55">{tea.name} edition</p>
            <p className="mt-6 flex items-baseline gap-4">
              <span className="text-[5.5rem] sm:text-[8rem] font-semibold tracking-[-0.06em] leading-[0.85] tabular-nums">₹{tea.pricePerMonth}</span>
              <span className="text-[1rem] text-ivory/60">a month</span>
            </p>
            <p className="mt-6 text-[1.05rem] text-ivory/75 max-w-[44ch]">{tea.tagline}.</p>
            <ul className="mt-10 grid sm:grid-cols-2 gap-x-10 border-t border-ivory/10">
              {tea.includes.map(f => (
                <li key={f} className="py-3.5 border-b border-ivory/10 text-[14.5px] text-ivory/85 leading-snug">{f}</li>
              ))}
            </ul>
            {tea.limits && (
              <p className="mt-6 font-mono text-[11.5px] tracking-wide text-ivory/50">
                {tea.limits.outlets} outlet / {tea.limits.staff} staff logins / {tea.limits.menuItems} menu items / {tea.limits.ingredients} stock items
              </p>
            )}
            <Link href="/login" className="press-squash mt-10 h-12 pl-6 pr-5 rounded-full bg-ivory text-charcoal text-[15px] font-medium inline-flex items-center gap-2.5 whitespace-nowrap hover:bg-white transition-colors">
              Get started <ArrowRight className="size-4" strokeWidth={1.75} />
            </Link>
          </Reveal>

          <Reveal delay={0.08} className="lg:col-span-5 pt-10 lg:pl-16 lg:border-l border-ivory/15">
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-ivory/55">{resto.name} edition</p>
            <p className="mt-6 text-[2.2rem] sm:text-[2.8rem] font-semibold tracking-[-0.035em] leading-[1]">Everything in Restos</p>
            <p className="mt-5 text-[1.02rem] text-ivory/70 max-w-[40ch]">{resto.tagline}.</p>
            <ul className="mt-10 border-t border-ivory/10">
              {[...resto.includes, ...(tea.excludes ?? [])].map(f => (
                <li key={f} className="py-3.5 border-b border-ivory/10 text-[14.5px] text-ivory/85 leading-snug">{f}</li>
              ))}
            </ul>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
