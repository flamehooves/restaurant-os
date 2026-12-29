// Header, footer and closing call to action shared by the chooser and both edition pages.
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Reveal } from "./reveal";
import { CookieSettingsLink } from "@/components/legal/cookie-banner";
import { EDITION_LABEL, EDITION_PATH, type Edition } from "./story-content";

export function Logo({ light }: { light?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className={`relative size-[22px] rounded-[6px] ${light ? "bg-paper" : "bg-forest"}`}>
        <span className={`absolute left-[5px] top-[5px] size-[6px] rounded-full ${light ? "bg-charcoal" : "bg-paper"}`} />
      </span>
      <span className="text-[17px] font-semibold tracking-[-0.02em]">Restos</span>
    </span>
  );
}

/** Tea shop | Restaurant switch */
function EditionSwitch({ edition }: { edition: Edition }) {
  return (
    <div className="flex items-center rounded-full bg-charcoal/[0.05] p-[3px] text-[13px]">
      {(["tea_shop", "restaurant"] as Edition[]).map(e => (
        <Link key={e} href={EDITION_PATH[e]} aria-current={e === edition ? "page" : undefined}
          className={`h-7 px-3 rounded-full inline-flex items-center whitespace-nowrap transition-all ${e === edition ? "bg-white text-charcoal font-medium shadow-[0_1px_3px_rgb(18_20_24/0.12)]" : "text-charcoal/60 hover:text-charcoal"}`}>
          {EDITION_LABEL[e]}
        </Link>
      ))}
    </div>
  );
}

export function SiteHeader({ edition }: { edition?: Edition }) {
  return (
    <>
    <header className="fixed inset-x-0 top-0 z-30 px-3 sm:px-5 pt-3">
      <nav className="mx-auto max-w-[1180px] h-14 pl-5 pr-2 flex items-center gap-7 rounded-full bg-white/70 backdrop-blur-xl ring-1 ring-charcoal/[0.07] shadow-[0_12px_32px_-20px_rgb(18_20_24/0.35),inset_0_1px_0_rgb(255_255_255/0.8)]">
        <Link href="/?choose" aria-label="Restos home"><Logo /></Link>
        {edition && (
          <>
            <div className="hidden sm:block"><EditionSwitch edition={edition} /></div>
            <div className="hidden lg:flex items-center gap-6 text-[14px] text-charcoal/60">
              <a href="#how" className="hover:text-charcoal transition-colors">How it works</a>
              <a href="#inside" className="hover:text-charcoal transition-colors">Inside</a>
              <a href="#pricing" className="hover:text-charcoal transition-colors">Pricing</a>
              {edition === "restaurant" && <a href="#features" className="hover:text-charcoal transition-colors">Features</a>}
            </div>
          </>
        )}
        <div className="ml-auto flex items-center gap-4">
          <Link href="/login" className="hidden min-[400px]:inline text-[14px] text-charcoal/65 hover:text-charcoal whitespace-nowrap transition-colors">Sign in</Link>
          <Link href="/login" className="press-squash h-10 pl-4 pr-3.5 rounded-full bg-charcoal text-paper text-[14px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap hover:bg-forest-deep transition-colors">
            Get started <ArrowRight className="size-3.5" strokeWidth={2} />
          </Link>
        </div>
      </nav>
    </header>
    {/* Phones: the switch sits under the header at the top of the page and scrolls away */}
    {edition && (
      <div className="sm:hidden absolute inset-x-0 top-[5rem] z-20 flex justify-center"><EditionSwitch edition={edition} /></div>
    )}
    </>
  );
}

export function ClosingCta() {
  return (
    <section className="mx-auto max-w-[1320px] px-5 sm:px-8 pt-8 pb-28 sm:pb-40">
      <Reveal className="pt-14 sm:pt-20 grid lg:grid-cols-12 gap-10 items-end">
        <h2 className="lg:col-span-8 text-[2.8rem] sm:text-[4.2rem] lg:text-[5.2rem] font-semibold tracking-[-0.045em] leading-[0.98] text-balance">
          Open your counter today.
        </h2>
        <div className="lg:col-span-4 lg:pb-3">
          <p className="text-[1.05rem] text-charcoal/65 leading-relaxed max-w-[34ch]">Set up your menu in minutes. Use it on any phone, tablet or laptop.</p>
          <Link href="/login" className="press-squash mt-7 h-12 pl-6 pr-5 rounded-full bg-forest text-paper text-[15px] font-medium inline-flex items-center gap-2.5 whitespace-nowrap hover:bg-forest-deep transition-colors">
            Get started <ArrowRight className="size-4" strokeWidth={1.75} />
          </Link>
        </div>
      </Reveal>
    </section>
  );
}

export function SiteFooter() {
  return (
    <footer className="bg-charcoal text-paper">
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8 py-12 grid sm:grid-cols-12 gap-8 items-end">
        <div className="sm:col-span-6">
          <Logo light />
          <p className="mt-4 text-[14px] text-paper/55 max-w-[40ch]">Billing, kitchen screens, token display and stock for tea shops and restaurants.</p>
        </div>
        <div className="sm:col-span-6 flex flex-wrap sm:justify-end gap-x-8 gap-y-3 text-[14px] text-paper/70">
          <Link href={EDITION_PATH.tea_shop} className="hover:text-paper">Tea shop</Link>
          <Link href={EDITION_PATH.restaurant} className="hover:text-paper">Restaurant</Link>
          <Link href="/login" className="hover:text-paper">Sign in</Link>
          <span className="text-paper/40">© 2026 Restos</span>
        </div>
        <nav aria-label="Legal" className="sm:col-span-12 flex flex-wrap gap-x-6 gap-y-2 border-t border-paper/10 pt-6 text-[13px] text-paper/55">
          <Link href="/privacy" className="hover:text-paper">Privacy</Link>
          <Link href="/terms" className="hover:text-paper">Terms</Link>
          <Link href="/refunds" className="hover:text-paper">Refunds</Link>
          <Link href="/cookies" className="hover:text-paper">Cookies</Link>
          <CookieSettingsLink className="hover:text-paper" />
          <Link href="/subprocessors" className="hover:text-paper">Subprocessors</Link>
          <Link href="/privacy/request" className="hover:text-paper">Your data</Link>
          <Link href="/licenses" className="hover:text-paper">Licences</Link>
        </nav>
      </div>
    </footer>
  );
}
