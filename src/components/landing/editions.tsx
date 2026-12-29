import Link from "next/link";
import { BILLING } from "@/lib/legal";
import { ArrowRight } from "lucide-react";
import { PLANS } from "@/lib/plans";
import { Reveal } from "./reveal";
import { EDITION_PATH, type Edition } from "./story-content";

// Pricing on an inset graphite panel. The visitor's edition leads with
// the big number and full list; the other edition sits alongside as the way up or down.

const listItem = "py-3.5 border-b border-paper/10 text-[14.5px] text-paper/85 leading-snug";

function TeaShopLead() {
  const tea = PLANS.tea_shop, free = PLANS.tea_free;
  return (
    <>
      <p className="flex items-baseline gap-4">
        <span className="text-[5.5rem] sm:text-[8rem] font-semibold tracking-[-0.06em] leading-[0.85] tabular-nums">₹{tea.pricePerMonth}</span>
        <span className="text-[1rem] text-paper/60">a month + GST</span>
      </p>
      <p className="mt-3 text-[13px] text-paper/55">Unlimited sales. {BILLING.renewal}</p>
      <p className="mt-5 text-[1rem] text-paper/85">Or start on <strong>{free.name}</strong>: ₹0, up to {free.limits?.monthlyItems} items sold a month, {free.limits?.menuItems} menu items and {free.limits?.staff} logins. Nothing renews.</p>
      <p className="mt-6 text-[1.05rem] text-paper/75 max-w-[44ch]">{tea.name} edition. {tea.tagline}.</p>
      <ul className="mt-10 grid sm:grid-cols-2 gap-x-10 border-t border-paper/10">
        {tea.includes.map(f => <li key={f} className={listItem}>{f}</li>)}
      </ul>
      {tea.limits && (
        <p className="mt-6 text-[13px] text-paper/50">
          {tea.limits.outlets} outlet / {tea.limits.staff} staff logins / {tea.limits.menuItems} menu items / {tea.limits.ingredients} stock items
        </p>
      )}
    </>
  );
}

function RestaurantLead() {
  const tea = PLANS.tea_shop, resto = PLANS.restaurant;
  return (
    <>
      <p className="text-[3.4rem] sm:text-[5rem] font-semibold tracking-[-0.05em] leading-[0.92] text-balance">Everything in Restos</p>
      <p className="mt-3 text-[1.4rem] font-semibold tabular-nums">₹{resto.pricePerUser} per user a month <span className="text-[1rem] font-normal text-paper/60">+ GST</span></p>
      <p className="mt-1 text-[13px] text-paper/55">Each staff login counts, owner included. A team of 5 is ₹{(resto.pricePerUser ?? 0) * 5} a month. {BILLING.renewal}</p>
      <p className="mt-1 text-[13px] text-paper/55">Or start on {PLANS.resto_free.name}: one outlet, {PLANS.resto_free.limits?.tables} tables, {PLANS.resto_free.limits?.staff} logins, up to {PLANS.resto_free.limits?.monthlyItems} items sold a month.</p>
      <p className="mt-6 text-[1.05rem] text-paper/75 max-w-[44ch]">{resto.name} edition. {resto.tagline}.</p>
      <ul className="mt-10 grid sm:grid-cols-2 gap-x-10 border-t border-paper/10">
        {[...resto.includes, ...(tea.excludes ?? [])].map(f => <li key={f} className={listItem}>{f}</li>)}
      </ul>
    </>
  );
}

function TeaShopAside() {
  const tea = PLANS.tea_shop;
  return (
    <>
      <p className="text-[2.2rem] sm:text-[2.8rem] font-semibold tracking-[-0.035em] leading-[1]">{tea.name}, ₹{tea.pricePerMonth} a month</p>
      <p className="mt-2 text-[13px] text-paper/55">+ GST, renews monthly, cancel any time. Or free for up to {PLANS.tea_free.limits?.monthlyItems} items a month.</p>
      <p className="mt-5 text-[1.02rem] text-paper/70 max-w-[40ch]">{tea.tagline}. Counter billing, a tea master screen, token TV and stock.</p>
      <Link href={EDITION_PATH.tea_shop} className="mt-8 inline-flex items-center gap-2 text-[15px] font-medium text-paper underline decoration-paper/30 underline-offset-[6px] hover:decoration-paper">
        See the Tea Shop edition <ArrowRight className="size-4" strokeWidth={1.75} />
      </Link>
    </>
  );
}

function RestaurantAside() {
  const tea = PLANS.tea_shop, resto = PLANS.restaurant;
  return (
    <>
      <p className="text-[2.2rem] sm:text-[2.8rem] font-semibold tracking-[-0.035em] leading-[1]">Everything in Restos</p>
      <p className="mt-2 text-[13px] text-paper/55">₹{resto.pricePerUser} per user a month + GST, renews monthly. Or free for one outlet with {PLANS.resto_free.limits?.tables} tables.</p>
      <p className="mt-5 text-[1.02rem] text-paper/70 max-w-[40ch]">{resto.name} edition. {resto.tagline}.</p>
      <ul className="mt-10 border-t border-paper/10">
        {[...resto.includes, ...(tea.excludes ?? [])].map(f => <li key={f} className={listItem}>{f}</li>)}
      </ul>
      <Link href={EDITION_PATH.restaurant} className="mt-8 inline-flex items-center gap-2 text-[15px] font-medium text-paper underline decoration-paper/30 underline-offset-[6px] hover:decoration-paper">
        See the Restaurant edition <ArrowRight className="size-4" strokeWidth={1.75} />
      </Link>
    </>
  );
}

export function Editions({ focus }: { focus: Edition }) {
  const tea = focus === "tea_shop";
  return (
    <section id="pricing" className="px-3 sm:px-5 scroll-mt-16">
      <div className="relative overflow-hidden rounded-[2.5rem] bg-charcoal text-paper">
      <div aria-hidden className="pointer-events-none absolute -top-40 right-[-10%] h-[520px] w-[620px] rounded-full bg-forest/45 blur-[120px]" />
      <div className="relative mx-auto max-w-[1320px] px-5 sm:px-10 py-20 sm:py-32">
        <Reveal className="grid lg:grid-cols-12 gap-8 items-end">
          <div className="lg:col-span-7">
            <h2 className="text-[2.3rem] sm:text-[3.2rem] lg:text-[3.7rem] font-semibold tracking-[-0.04em] leading-[1.02] text-balance">Pick the edition that fits your shop.</h2>
          </div>
          <p className="lg:col-span-4 lg:col-start-9 text-[1.05rem] text-paper/65 leading-relaxed">Start small with the Tea Shop edition. Move to Restaurant when you add tables, waiters or more outlets. Your menu and history come with you.</p>
        </Reveal>

        <div className="mt-16 sm:mt-24 grid lg:grid-cols-12 gap-y-16 border-t border-paper/15">
          <Reveal className="lg:col-span-7 pt-10 lg:pr-16">
            {tea ? <TeaShopLead /> : <RestaurantLead />}
            <Link href="/login" className="press-squash mt-10 h-12 pl-6 pr-5 rounded-full bg-paper text-charcoal text-[15px] font-medium inline-flex items-center gap-2.5 whitespace-nowrap hover:bg-white transition-colors">
              Get started <ArrowRight className="size-4" strokeWidth={1.75} />
            </Link>
          </Reveal>
          <Reveal delay={0.08} className="lg:col-span-5 pt-10 lg:pl-16 lg:border-l border-paper/15">
            {tea ? <RestaurantAside /> : <TeaShopAside />}
          </Reveal>
        </div>
      </div>
      </div>
    </section>
  );
}
