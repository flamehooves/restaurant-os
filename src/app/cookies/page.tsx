import type { Metadata } from "next";
import { LegalPage, LegalTable, S } from "@/components/legal/legal-page";
import { CookieSettingsLink } from "@/components/legal/cookie-banner";
import { COOKIES } from "@/lib/legal";

export const metadata: Metadata = { title: "Cookie Policy | Restos" };

export default function CookiesPage() {
  return (
    <LegalPage title="Cookie Policy" intro={<p>We keep this short because we store very little: there are no advertising, analytics or tracking cookies on this site or in the app.</p>}>
      <S id="list" title="What we store">
        <LegalTable head={["Name", "Type", "Why", "How long"]} rows={COOKIES.map(c => [<code key="n" className="text-[13px]">{c.name}</code>, c.kind, c.purpose, c.lasts])} />
        <p>Essential storage is needed for the site to work and is used without asking. The preference cookie is set only after you allow it in the cookie banner.</p>
      </S>
      <S id="change" title="Change your choice">
        <p>You can change or withdraw your choice at any time; withdrawing deletes the preference cookie. <CookieSettingsLink className="underline underline-offset-2 font-medium" /></p>
        <p>You can also delete cookies in your browser settings. Deleting the sign-in cookie signs you out.</p>
      </S>
      <S id="third" title="Third parties">
        <p>No third party sets cookies through our pages. Fonts and images are served from our own site. Links to WhatsApp or email open those services only when you click them.</p>
      </S>
    </LegalPage>
  );
}
