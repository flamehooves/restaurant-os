import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Story } from "@/components/landing/story";
import { Editions } from "@/components/landing/editions";
import { RestaurantBento } from "@/components/landing/restaurant-bento";
import { Reveal } from "@/components/landing/reveal";

export const metadata: Metadata = {
  title: "Restos | Billing, kitchen screens and stock for tea shops and restaurants",
  description: "One-tap counter billing, tea master and kitchen screens, a TV token display and stock that counts itself. Tea Shop edition from ₹250 a month.",
};

function Logo({ light }: { light?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className={`relative size-[22px] rounded-[6px] ${light ? "bg-ivory" : "bg-forest"}`}>
        <span className={`absolute left-[5px] top-[5px] size-[6px] rounded-full ${light ? "bg-charcoal" : "bg-ivory"}`} />
      </span>
      <span className="text-[17px] font-semibold tracking-[-0.02em]">Restos</span>
    </span>
  );
}

export default function LandingPage() {
  return (
    <div className="landing bg-ivory text-charcoal selection:bg-forest selection:text-ivory">
      <header className="fixed inset-x-0 top-0 z-30 h-16 bg-ivory/80 backdrop-blur-md border-b border-charcoal/[0.08]">
        <nav className="mx-auto max-w-[1320px] h-full px-5 sm:px-8 flex items-center gap-10">
          <Link href="/" aria-label="Restos home"><Logo /></Link>
          <div className="hidden md:flex items-center gap-8 text-[14px] text-charcoal/65">
            <a href="#how" className="hover:text-charcoal transition-colors">How it works</a>
            <a href="#pricing" className="hover:text-charcoal transition-colors">Pricing</a>
            <a href="#restaurants" className="hover:text-charcoal transition-colors">Restaurants</a>
          </div>
          <div className="ml-auto flex items-center gap-6">
            <Link href="/login" className="text-[14px] text-charcoal/70 hover:text-charcoal whitespace-nowrap transition-colors">Sign in</Link>
            <Link href="/login" className="press-squash h-9 pl-4 pr-3.5 rounded-full bg-charcoal text-ivory text-[14px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap hover:bg-forest-deep transition-colors">
              Get started <ArrowRight className="size-3.5" strokeWidth={1.75} />
            </Link>
          </div>
        </nav>
      </header>

      <main>
        <Story />
        <Editions />
        <RestaurantBento />

        <section className="mx-auto max-w-[1320px] px-5 sm:px-8 pt-8 pb-28 sm:pb-40">
          <Reveal className="border-t border-charcoal/15 pt-14 sm:pt-20 grid lg:grid-cols-12 gap-10 items-end">
            <h2 className="lg:col-span-8 text-[3rem] sm:text-[5rem] lg:text-[6.5rem] font-semibold tracking-[-0.045em] leading-[0.95] text-balance">
              Open your counter today.
            </h2>
            <div className="lg:col-span-4 lg:pb-3">
              <p className="text-[1.05rem] text-charcoal/65 leading-relaxed max-w-[34ch]">Set up your menu in minutes. Use it on any phone, tablet or laptop.</p>
              <Link href="/login" className="press-squash mt-7 h-12 pl-6 pr-5 rounded-full bg-forest text-ivory text-[15px] font-medium inline-flex items-center gap-2.5 whitespace-nowrap hover:bg-forest-deep transition-colors">
                Get started <ArrowRight className="size-4" strokeWidth={1.75} />
              </Link>
            </div>
          </Reveal>
        </section>
      </main>

      <footer className="bg-charcoal text-ivory">
        <div className="mx-auto max-w-[1320px] px-5 sm:px-8 py-12 grid sm:grid-cols-12 gap-8 items-end">
          <div className="sm:col-span-6">
            <Logo light />
            <p className="mt-4 text-[14px] text-ivory/55 max-w-[40ch]">Billing, kitchen screens, token display and stock for tea shops and restaurants.</p>
          </div>
          <div className="sm:col-span-6 flex flex-wrap sm:justify-end gap-x-8 gap-y-3 text-[14px] text-ivory/70">
            <a href="#how" className="hover:text-ivory">How it works</a>
            <a href="#pricing" className="hover:text-ivory">Pricing</a>
            <Link href="/login" className="hover:text-ivory">Sign in</Link>
            <span className="text-ivory/40">© 2026 Restos</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
