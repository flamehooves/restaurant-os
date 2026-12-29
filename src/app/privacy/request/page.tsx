import type { Metadata } from "next";
import { Suspense } from "react";
import { LegalPage } from "@/components/legal/legal-page";
import { RequestForm } from "./request-form";
import { COMPANY } from "@/lib/legal";

export const metadata: Metadata = { title: "Your data requests | Restos" };

export default function PrivacyRequestPage() {
  return (
    <LegalPage title="Your data requests" updated={false}
      intro={<p>Ask to see, correct or delete personal data held in {COMPANY.product}, or to stop marketing messages from a restaurant. We reply within 30 days. Restaurant owners and staff can do this themselves in Settings, Privacy &amp; Data.</p>}>
      <Suspense fallback={null}><RequestForm /></Suspense>
    </LegalPage>
  );
}
