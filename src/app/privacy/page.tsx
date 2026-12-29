import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LegalTable, S } from "@/components/legal/legal-page";
import { COMPANY, RETENTION, SUBPROCESSORS } from "@/lib/legal";

export const metadata: Metadata = { title: "Privacy Policy | Restos" };

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      intro={<p>This policy explains what personal data {COMPANY.product} collects, why, who it is shared with, how long it is kept, and the rights you have. It is written for India&apos;s Digital Personal Data Protection Act, 2023 and the Information Technology Rules, and also covers the GDPR and UK GDPR for anyone in Europe or the UK.</p>}
    >
      <S id="who" title="1. Who we are, and two kinds of data">
        <p>{COMPANY.product} is run by <strong>{COMPANY.legalName}</strong>, {COMPANY.address} (&quot;we&quot;). {COMPANY.product} is software that cafes, tea shops and restaurants (&quot;restaurants&quot;) use for billing, kitchen screens, stock, customers and reviews.</p>
        <ul>
          <li><strong>Data about restaurant owners and staff</strong> who use {COMPANY.product} (accounts, logins). For this we decide why and how it is used: we are the data fiduciary (controller).</li>
          <li><strong>Data about a restaurant&apos;s guests</strong> (people who order, join loyalty or leave a review). The restaurant decides why it collects this; we only store and process it on the restaurant&apos;s instructions. The restaurant is the data fiduciary (controller) and we are its data processor. Guests should contact the restaurant first; we help the restaurant answer.</li>
        </ul>
      </S>

      <S id="collect" title="2. What we collect">
        <h3>Restaurant owners and staff</h3>
        <ul>
          <li>Account: email address, password (stored only as a secure hash by our sign-in provider), name, role, phone if added.</li>
          <li>Business details: business name, outlet addresses, phone, GSTIN, logo.</li>
          <li>What you enter: menu, prices, photos, tables, stock, recipes, suppliers, waste logs, franchise leads and partners.</li>
          <li>Records of acceptance of these terms and this policy (version, date and time, browser).</li>
          <li>Technical data our hosting providers log when pages load: IP address, browser and device type, time of the request.</li>
        </ul>
        <h3>Restaurant guests</h3>
        <ul>
          <li>Orders: items, special requests (for example &quot;less sugar&quot;), table, amounts, payment method.</li>
          <li>Optional: name and phone number, given with a QR order, or to the cashier for loyalty points.</li>
          <li>Marketing consent: only if the guest ticks the box. It is never pre-ticked.</li>
          <li>Reviews: ratings, comments and, if the guest gives them, name, phone or email.</li>
        </ul>
        <p>We do not collect card or bank details: {COMPANY.product} records how a bill was paid, it does not process payments. We do not knowingly collect data about children; {COMPANY.product} accounts are for people aged 18 or over.</p>
      </S>

      <S id="why" title="3. Why we use it, and the legal basis">
        <LegalTable head={["Purpose", "Legal basis"]} rows={[
          ["Provide the service: sign-in, billing, kitchen and stock screens, reports", "Performance of our contract with the restaurant (GDPR Art. 6(1)(b)); for guest data, on the restaurant's behalf"],
          ["Account security, preventing misuse, keeping the service running", "Legitimate interests (Art. 6(1)(f)); DPDP Act s.7 legitimate uses"],
          ["Tax and accounting records of bills", "Legal obligation (Art. 6(1)(c)), e.g. GST and the Companies Act, 2013"],
          ["Guest marketing messages from a restaurant", "Consent, which can be withdrawn at any time"],
          ["Remembering the edition you looked at on our website", "Consent (preference cookie)"],
          ["Service emails about your account, billing and changes to these terms", "Contract and legal obligation"],
        ]} />
        <p>Where we rely on consent you can withdraw it as easily as you gave it, and withdrawal does not affect what was done before.</p>
      </S>

      <S id="no-sale" title="4. What we never do">
        <ul>
          <li>We do not sell personal data or share it for advertising.</li>
          <li>We do not use analytics, advertising or tracking tools on the website or in the app.</li>
          <li><strong>We do not use your data, or your guests&apos; data, to train artificial intelligence models</strong>, and we do not allow our providers to. {COMPANY.product} has no AI features today. If we add any, they will be clearly labelled, off unless you turn them on, and this policy will be updated first. Our website asks AI crawlers not to collect its pages (see robots.txt).</li>
          <li>We do not send marketing to a restaurant&apos;s guests ourselves.</li>
        </ul>
      </S>

      <S id="share" title="5. Who we share it with">
        <p>Only with the service providers below, who process data for us under written data processing agreements, and with authorities when the law requires it. The full, current list is on our <Link href="/subprocessors">subprocessors page</Link>.</p>
        <LegalTable head={["Provider", "What for", "Where"]} rows={SUBPROCESSORS.map(s => [s.name, s.purpose, s.location])} />
        <p>Guest data is visible to the restaurant&apos;s own staff according to their role. If a business is sold or merged, data may pass to the new owner under this policy, and we will tell you first.</p>
      </S>

      <S id="transfers" title="6. Where data is stored">
        <p>Data is stored by Supabase in {COMPANY.dataRegion}. Our hosting provider Vercel serves pages through a global network, so some data passes through or is processed outside India, including in the USA. These transfers are covered by the providers&apos; data processing agreements, which include the European Commission&apos;s Standard Contractual Clauses for European data. We do not transfer data to any country the Government of India has restricted under the DPDP Act.</p>
      </S>

      <S id="retention" title="7. How long we keep it">
        <LegalTable head={["Data", "How long"]} rows={RETENTION.map(r => [r.what, r.keep])} />
        <p>These limits are applied automatically every day. Backups held by our database provider are overwritten on its own schedule after deletion.</p>
      </S>

      <S id="rights" title="8. Your rights">
        <p>You can ask to:</p>
        <ul>
          <li>get a summary or a copy of the personal data held about you, and who it was shared with;</li>
          <li>correct, complete or update it;</li>
          <li>have it deleted, unless we must keep it by law (for example tax records of a bill, kept without your name after 3 years);</li>
          <li>withdraw consent, including to marketing, at any time;</li>
          <li>(GDPR) receive it in a portable format, object to or restrict processing;</li>
          <li>(DPDP Act) nominate someone to exercise these rights if you die or cannot act;</li>
          <li>complain to us, and then to the Data Protection Board of India, or in Europe/UK to your data protection authority.</li>
        </ul>
        <p><strong>How:</strong> account holders can download their data and ask for account deletion in Settings, Privacy &amp; Data. Guests and anyone else can use the <Link href="/privacy/request">data request form</Link> or email <a href={`mailto:${COMPANY.privacyEmail}`}>{COMPANY.privacyEmail}</a>. We may ask you to confirm who you are. We reply within 30 days, and sooner where the law requires.</p>
        <p>Marketing messages from a restaurant: tell the restaurant (for example by replying to its message), or use the request form and choose &quot;Stop marketing messages&quot;. A request through the form takes effect straight away for that restaurant.</p>
      </S>

      <S id="security" title="9. Security">
        <p>Data is encrypted in transit (HTTPS) and at rest by our database provider. Access to a restaurant&apos;s data requires a signed-in account of that restaurant, and staff see only what their role allows. Passwords are stored as hashes. No system is completely secure; if a breach affects your personal data we will tell you, the Data Protection Board of India and other authorities as the law requires.</p>
      </S>

      <S id="cookies" title="10. Cookies">
        <p>We use essential cookies to keep you signed in and, only with your consent, one preference cookie. Details are in the <Link href="/cookies">cookie policy</Link>.</p>
      </S>

      <S id="grievance" title="11. Grievance Officer and contact">
        <p>Grievance Officer: <strong>{COMPANY.grievanceOfficer}</strong>, <a href={`mailto:${COMPANY.grievanceEmail}`}>{COMPANY.grievanceEmail}</a>, {COMPANY.address}. We acknowledge complaints within 24 hours and resolve them within 15 days, as the IT Rules require.</p>
        <p>Privacy questions: <a href={`mailto:${COMPANY.privacyEmail}`}>{COMPANY.privacyEmail}</a>.</p>
      </S>

      <S id="changes" title="12. Changes">
        <p>If we change this policy in a way that matters, we will show the new version in the app and ask you to accept it before you continue, and record that you did. The date at the top shows the latest version.</p>
      </S>
    </LegalPage>
  );
}
