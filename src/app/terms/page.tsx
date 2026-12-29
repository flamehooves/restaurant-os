import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, S } from "@/components/legal/legal-page";
import { BILLING, COMPANY } from "@/lib/legal";
import { PLANS } from "@/lib/plans";

export const metadata: Metadata = { title: "Terms of Service | Restos" };

export default function TermsPage() {
  const tea = PLANS.tea_shop, free = PLANS.tea_free, resto = PLANS.restaurant;
  return (
    <LegalPage
      title="Terms of Service"
      intro={<p>These terms are a contract between {COMPANY.legalName} (&quot;we&quot;) and the business that signs up for {COMPANY.product} (&quot;you&quot;). By creating an account and ticking the box at sign-up you agree to them. If you sign up for a business, you confirm you may bind it.</p>}
    >
      <S id="service" title="1. The service">
        <p>{COMPANY.product} is online software for running a cafe, tea shop or restaurant: billing, kitchen and station screens, a TV order display, QR ordering, stock, recipes, customers, reviews, reports and franchise tools. Features differ by edition. We may improve or change features; we will not remove a core feature you pay for during a paid month without notice.</p>
      </S>

      <S id="account" title="2. Your account">
        <ul>
          <li>You must be at least 18 and give accurate details.</li>
          <li>Keep logins private. You are responsible for what happens under your account and your staff&apos;s accounts.</li>
          <li>Tell us at once at <a href={`mailto:${COMPANY.contactEmail}`}>{COMPANY.contactEmail}</a> if you think an account has been misused.</li>
        </ul>
      </S>

      <S id="billing" title="3. Plans, billing and automatic renewal">
        <ul>
          <li><strong>{free.name}</strong> costs nothing and does not renew. It covers up to {free.limits?.monthlyItems} items sold per calendar month; when they are used up, billing on the counter pauses until the next month or until you move to a paid plan.</li>
          <li><strong>{PLANS.resto_free.name}</strong> costs nothing and does not renew. It covers one outlet, {PLANS.resto_free.limits?.tables} tables, {PLANS.resto_free.limits?.staff} logins and up to {PLANS.resto_free.limits?.monthlyItems} items sold per calendar month; when they are used up, new orders (including QR orders) pause until the next month or until you move to a paid plan.</li>
          <li>The <strong>{tea.name}</strong> plan costs ₹{tea.pricePerMonth} per month {BILLING.taxNote}.</li>
          <li>The <strong>{resto.name}</strong> edition costs ₹{resto.pricePerUser} per user per month {BILLING.taxNote}. A user is each staff login, the owner included, plus invitations not yet accepted. The amount for a month is based on the number of users on the renewal date; adding a user during the month is charged from the next renewal.</li>
          <li><strong>Subscriptions renew automatically every month</strong> at the then current price until you cancel. We will tell you at least 30 days before a price change takes effect, and you can cancel before it does.</li>
          <li>You can cancel any time in Settings. Cancelling stops the next renewal; your plan stays active until the end of the month you have paid for.</li>
          <li>Payments are not refundable except as set out in the <Link href="/refunds">Refund Policy</Link> or where the law requires.</li>
          <li>Limits of each plan (items sold, outlets, staff logins, menu and stock items) are shown on the pricing page and in Settings. Moving to a smaller plan never deletes data; you just cannot add more until you are under its limits.</li>
        </ul>
      </S>

      <S id="use" title="4. Acceptable use">
        <p>Do not use {COMPANY.product} to break the law, to send spam or marketing to people who have not agreed to it, to upload content you have no right to use, to collect guest data you have no lawful reason to collect, to probe or overload our systems, or to copy or resell the software.</p>
      </S>

      <S id="your-data" title="5. Your data">
        <p>You own the data you and your guests put into {COMPANY.product}. You give us permission to store and process it only to provide, secure and support the service. You can export it and close your account at any time (Settings, Privacy &amp; Data). After closure we delete it within 30 days, except records we must keep by law.</p>
        <p><strong>No AI training.</strong> We will not use your data or your guests&apos; data to train, fine-tune or improve artificial intelligence or machine learning models, ours or anyone else&apos;s, and we will not let our subprocessors do so.</p>
      </S>

      <S id="dpa" title="6. Data processing terms (guest data)">
        <p>For personal data of your guests, you are the data fiduciary (controller) and we are your data processor. We will:</p>
        <ul>
          <li>process it only to provide the service and on your documented instructions (these terms and your use of the app);</li>
          <li>keep it confidential and make sure our staff with access are bound to confidentiality;</li>
          <li>protect it with appropriate technical and organisational security measures;</li>
          <li>use only the subprocessors listed on our <Link href="/subprocessors">subprocessors page</Link>, each under written terms at least as protective as these, and update that page before adding a new one so you can object;</li>
          <li>help you answer guest requests to access, correct or delete their data (the app has tools for this in Settings, Privacy &amp; Data);</li>
          <li>tell you without undue delay, and within 72 hours where possible, after we learn of a personal data breach affecting your data;</li>
          <li>delete or return the data when the service ends, unless the law requires us to keep it;</li>
          <li>give you the information you reasonably need to show compliance, and answer reasonable audit questions.</li>
        </ul>
        <p>You are responsible for having a lawful basis for the guest data you collect, for telling your guests how you use it (for example with a notice at the counter), and for getting consent before you send them marketing. These terms incorporate the European Commission&apos;s Standard Contractual Clauses where they are required for a transfer.</p>
      </S>

      <S id="ip" title="7. Our software and content">
        <p>We own {COMPANY.product}, its code and design. You get a non-exclusive, non-transferable right to use it for your business while your subscription is active. {COMPANY.product} includes open source software used under its own licences; see the notices at <Link href="/licenses">/licenses</Link>.</p>
      </S>

      <S id="takedown" title="8. Copyright and content complaints">
        <p>If you think content in {COMPANY.product} (for example a menu photo or logo uploaded by a restaurant) infringes your rights, write to the Grievance Officer, <a href={`mailto:${COMPANY.grievanceEmail}`}>{COMPANY.grievanceEmail}</a>, with: the work you own, where the content is, your contact details, a statement that you believe in good faith the use is not authorised, and that your notice is accurate. We act on valid notices as the Information Technology Act, 2000 and its Rules require. For notices under the US Digital Millennium Copyright Act: {COMPANY.dmcaAgent}. We may suspend accounts that repeatedly infringe.</p>
      </S>

      <S id="availability" title="9. Availability and support">
        <p>We work to keep {COMPANY.product} available but do not promise it will be uninterrupted or error free. Keep your own copies of anything you cannot do without; you can export your data at any time.</p>
      </S>

      <S id="liability" title="10. Liability">
        <p>The service is provided &quot;as is&quot; to the extent the law allows. We are not liable for indirect or consequential loss, such as lost profits or lost data you could have exported. Our total liability in any 12 months is limited to the amount you paid us in those 12 months. Nothing here limits liability that cannot be limited by law.</p>
      </S>

      <S id="ending" title="11. Ending the contract">
        <p>You can stop at any time by cancelling and closing your account. We may suspend or end an account that breaks these terms or does not pay, after notice where reasonable. Sections 5, 6, 10 and 12 continue after the contract ends.</p>
      </S>

      <S id="law" title="12. Law and disputes">
        <p>These terms are governed by the laws of India. Courts in {COMPANY.jurisdictionCity} have exclusive jurisdiction, without taking away any right you have under the consumer law of your country.</p>
      </S>

      <S id="changes" title="13. Changes to these terms">
        <p>We may update these terms. For changes that matter we will tell you in the app at least 30 days ahead and ask you to accept them; if you do not agree you can cancel before they take effect. We record each acceptance.</p>
      </S>
    </LegalPage>
  );
}
