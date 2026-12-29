import type { Metadata } from "next";
import { LegalPage, S } from "@/components/legal/legal-page";
import { BILLING, COMPANY } from "@/lib/legal";

export const metadata: Metadata = { title: "Refund Policy | Restos" };

export default function RefundsPage() {
  return (
    <LegalPage title="Refund Policy" intro={<p>Short version: {COMPANY.product} is billed monthly, you can cancel any time, and payments are not refunded except in the cases below.</p>}>
      <S id="renewal" title="1. Monthly billing and renewal">
        <p>{BILLING.renewal} After you cancel, your plan stays active until the end of the month you have paid for, and you are not charged again.</p>
      </S>
      <S id="no-refunds" title="2. No refunds for part months">
        <p>We do not refund the rest of a month after you cancel, or months you did not use.</p>
      </S>
      <S id="refunds" title="3. When we do refund">
        <ul>
          <li>You were charged twice, or the wrong amount, by mistake.</li>
          <li>You were charged after you had cancelled.</li>
          <li>We could not provide the service for reasons on our side and did not fix it within a reasonable time.</li>
          <li>Any other case where the law, including the Consumer Protection Act, 2019, gives you a right to a refund.</li>
        </ul>
        <p>Approved refunds go back to the original payment method; we aim to send them within 7 working days, and your bank may take longer to show it.</p>
      </S>
      <S id="how" title="4. How to ask">
        <p>Email <a href={`mailto:${COMPANY.contactEmail}`}>{COMPANY.contactEmail}</a> with your business name and the date and amount of the payment. We aim to reply within 3 working days. If you are not satisfied, contact the Grievance Officer at <a href={`mailto:${COMPANY.grievanceEmail}`}>{COMPANY.grievanceEmail}</a>.</p>
      </S>
    </LegalPage>
  );
}
