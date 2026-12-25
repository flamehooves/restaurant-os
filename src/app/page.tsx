import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { PLANS } from "@/lib/plans";
import { SiteFooter, SiteHeader } from "@/components/landing/site-chrome";
import { RestaurantStill, TeaShopStill } from "@/components/landing/chooser-visual";
import { EDITION_COOKIE, EDITION_PATH, type Edition } from "@/components/landing/story-content";

export const metadata: Metadata = {
  title: "Restos | Billing, kitchen screens and stock for tea shops and restaurants",
  description: "One-tap counter billing, tea master and kitchen screens, a TV token display and stock that counts itself. Tea Shop edition from ₹250 a month.",
};

// "/" asks what you run. Once a visitor has picked (cookie set on the edition page),
// they go straight back to it; "/?choose" always shows the question.
export default async function ChooserPage({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const sp = await searchParams;
  const saved = (await cookies()).get(EDITION_COOKIE)?.value as Edition | undefined;
  if (saved && saved in EDITION_PATH && sp.choose === undefined) redirect(EDITION_PATH[saved]);

  const tea = PLANS.tea_shop;
  return (
    <div className="landing bg-ivory text-charcoal selection:bg-forest selection:text-ivory">
      <SiteHeader />
      <main className="pt-16">
        <section className="mx-auto max-w-[1320px] px-5 sm:px-8 pt-10 sm:pt-14 pb-8 grid lg:grid-cols-12 gap-6 items-end">
          <div className="lg:col-span-8">
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-charcoal/50">Restos</p>
            <h1 className="mt-5 text-[2.8rem] sm:text-[4.4rem] lg:text-[4.8rem] font-semibold tracking-[-0.045em] leading-[0.95] text-balance">What are you running?</h1>
          </div>
          <p className="lg:col-span-4 text-[1.05rem] text-charcoal/65 leading-relaxed max-w-[38ch] lg:pb-2">Billing, kitchen screens and stock, set up for the way your place works. Pick one to see it in action.</p>
        </section>

        <section className="mx-auto max-w-[1320px] px-5 sm:px-8 pb-24 grid lg:grid-cols-2 gap-4">
          <Choice
            href={EDITION_PATH.tea_shop} n="01" name="Tea shop" tone="light"
            line="A tea stall, coffee counter or tiffin shop"
            price={`₹${tea.pricePerMonth} a month`}
            visual={<div className="scale-[0.48] sm:scale-[0.7] origin-center rotate-[-4deg]"><TeaShopStill /></div>}
          />
          <Choice
            href={EDITION_PATH.restaurant} n="02" name="Restaurant" tone="dark"
            line="Tables, waiters and a kitchen, one outlet or many"
            price="Everything in Restos"
            visual={<div className="scale-[0.46] sm:scale-[0.62] origin-center rotate-[3deg]"><RestaurantStill /></div>}
          />
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

function Choice({ href, n, name, line, price, tone, visual }: {
  href: string; n: string; name: string; line: string; price: string; tone: "light" | "dark"; visual: React.ReactNode;
}) {
  const dark = tone === "dark";
  return (
    <Link href={href}
      className={`group relative flex flex-col min-h-[540px] lg:min-h-[max(500px,calc(100dvh-16rem))] overflow-hidden px-7 sm:px-10 pt-8 pb-9 transition-colors ${dark ? "bg-forest-deep text-ivory hover:bg-[#0f2819]" : "bg-ivory-2 text-charcoal hover:bg-[#e4ded0]"}`}>
      <div className="flex items-baseline justify-between">
        <span className={`font-mono text-[11px] uppercase tracking-[0.22em] ${dark ? "text-forest-soft" : "text-forest"}`}>{n}</span>
        <span className={`font-mono text-[11px] uppercase tracking-[0.18em] ${dark ? "text-ivory/55" : "text-charcoal/55"}`}>{price}</span>
      </div>
      <div className="relative flex-1 min-h-[300px] my-4 flex items-center justify-center pointer-events-none transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-2">
        <div className="absolute text-charcoal">{visual}</div>
      </div>
      <h2 className="text-[2.6rem] sm:text-[3.4rem] font-semibold tracking-[-0.04em] leading-none">{name}</h2>
      <p className={`mt-3 text-[1.02rem] ${dark ? "text-ivory/70" : "text-charcoal/65"}`}>{line}</p>
      <span className={`mt-7 inline-flex items-center gap-2 text-[15px] font-medium underline underline-offset-[6px] ${dark ? "decoration-ivory/30 group-hover:decoration-ivory" : "decoration-charcoal/25 group-hover:decoration-charcoal"}`}>
        See how it works <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" strokeWidth={1.75} />
      </span>
    </Link>
  );
}
