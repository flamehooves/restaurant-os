import type { Metadata } from "next";
import { LegalPage, LegalTable, S } from "@/components/legal/legal-page";
import { COMPANY, SUBPROCESSORS } from "@/lib/legal";

export const metadata: Metadata = { title: "Subprocessors | Restos" };

export default function SubprocessorsPage() {
  return (
    <LegalPage title="Subprocessors" intro={<p>These are the companies that process personal data for {COMPANY.product}. Each works under a data processing agreement with us. We update this page before a new subprocessor starts, so customers can object.</p>}>
      <S id="list" title="Current list">
        <LegalTable head={["Company", "Purpose", "Data", "Location", "Their DPA"]}
          rows={SUBPROCESSORS.map(s => [s.name, s.purpose, s.data, s.location, <a key="d" href={s.dpa} target="_blank" rel="noreferrer">Read</a>])} />
      </S>
      <S id="not" title="Not used">
        <p>We use no analytics, advertising, session recording, chat widget, error tracking or AI providers. Fonts are bundled with the site at build time, so pages make no requests to font services.</p>
      </S>
      <S id="notify" title="Get notified">
        <p>To be told before the list changes, email <a href={`mailto:${COMPANY.privacyEmail}`}>{COMPANY.privacyEmail}</a> with the subject &quot;Subprocessor updates&quot;.</p>
      </S>
    </LegalPage>
  );
}
