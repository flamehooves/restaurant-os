// Shared layout for /privacy, /terms, /refunds, /cookies, /subprocessors and the request form.
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/landing/site-chrome";
import { COMPANY, LAST_UPDATED, LEGAL_DRAFT } from "@/lib/legal";

export const LEGAL_LINKS = [
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms of Service" },
  { href: "/refunds", label: "Refund Policy" },
  { href: "/cookies", label: "Cookie Policy" },
  { href: "/subprocessors", label: "Subprocessors" },
  { href: "/privacy/request", label: "Your data requests" },
] as const;

export function LegalPage({ title, intro, children, updated = true }: {
  title: string; intro?: React.ReactNode; children: React.ReactNode; updated?: boolean;
}) {
  return (
    <div className="landing bg-paper text-charcoal selection:bg-forest selection:text-paper">
      <SiteHeader />
      <main id="main" tabIndex={-1} className="mx-auto max-w-[1180px] px-5 sm:px-8 pt-28 sm:pt-32 pb-24 grid lg:grid-cols-[220px_1fr] gap-10 outline-none">
        <nav aria-label="Legal" className="lg:sticky lg:top-28 self-start text-[14px]">
          <ul className="flex lg:flex-col flex-wrap gap-x-4 gap-y-2">
            {LEGAL_LINKS.map(l => (
              <li key={l.href}><Link href={l.href} className="text-charcoal/65 hover:text-charcoal underline-offset-4 hover:underline">{l.label}</Link></li>
            ))}
          </ul>
        </nav>
        <article className="max-w-[72ch]">
          {LEGAL_DRAFT && (
            <p role="note" className="mb-6 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-[14px] text-amber-900">
              Draft. Company details on this page are placeholders and the text has not yet been reviewed by a lawyer.
            </p>
          )}
          <h1 className="text-[34px] sm:text-[44px] font-semibold tracking-tight leading-[1.05]">{title}</h1>
          {updated && <p className="mt-3 text-[14px] text-charcoal/55">Last updated {LAST_UPDATED}</p>}
          {intro && <div className="mt-6 text-[17px] leading-relaxed text-charcoal/80">{intro}</div>}
          <div className="legal-prose mt-10">{children}</div>
          <p className="mt-14 border-t border-charcoal/10 pt-6 text-[14px] text-charcoal/60">
            {COMPANY.legalName}, {COMPANY.address}. Questions: <a className="underline" href={`mailto:${COMPANY.contactEmail}`}>{COMPANY.contactEmail}</a>
          </p>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}

/** A section with an anchor id */
export function S({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-28">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

export function LegalTable({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  return (
    <div className="my-4 overflow-x-auto rounded-xl border border-charcoal/10 bg-white">
      <table className="w-full text-left text-[14px]">
        <thead className="bg-paper-2/60"><tr>{head.map(h => <th key={h} scope="col" className="px-3 py-2 font-semibold">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i} className="border-t border-charcoal/10 align-top">{r.map((c, j) => <td key={j} className="px-3 py-2">{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}
