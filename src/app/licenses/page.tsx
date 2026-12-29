import type { Metadata } from "next";
import { LegalPage, LegalTable, S } from "@/components/legal/legal-page";
import notices from "@/lib/oss-notices.json";

export const metadata: Metadata = { title: "Open source licences and credits | Restos" };

// Landing photos: downloaded from the free Unsplash library (images.unsplash.com, not
// Unsplash+), used under the Unsplash License: free for commercial use, no attribution
// required, not to be sold unaltered or used to build a competing photo service.
const PHOTOS = [
  ["chai.webp", "1761483281417-778013dc0177"],
  ["milk.webp", "1576186726115-4d51596775d1"],
  ["tea-leaves.webp", "1628153792464-21bffac488d4"],
  ["sugar.webp", "1769259397222-33e425659c43"],
  ["coffee-beans.webp", "1675306408031-a9aad9f23308"],
  ["rice.webp", "1586201375761-83865001e31c"],
  ["tomatoes.webp", "1582284540020-8acbe03f4924"],
  ["paneer-tikka.webp", "1567188040759-fb8a883dc6d8"],
  ["paneer-butter-masala.webp", "1631452180519-c014fe946bc7"],
] as const;

type Pkg = { name: string; version: string; license: string; repo?: string; copyright: string[]; text: number };

export default function LicensesPage() {
  const pkgs = notices.packages as Pkg[];
  return (
    <LegalPage title="Open source licences and credits" updated={false}
      intro={<p>Restos is built with open source software and free-licence media. Thank you to their authors. This page lists them with their licences, as those licences ask.</p>}>
      <S id="fonts" title="Fonts">
        <p><strong>Geist</strong> and <strong>Geist Mono</strong> by Vercel, under the SIL Open Font License 1.1. Bundled with the site; no requests are made to a font service.</p>
      </S>
      <S id="photos" title="Photos">
        <p>Food and ingredient photos on our website are from <a href="https://unsplash.com" target="_blank" rel="noreferrer">Unsplash</a>, used under the <a href="https://unsplash.com/license" target="_blank" rel="noreferrer">Unsplash License</a>. The starter menu given to a new restaurant, and the photo search in the menu editor, also show Unsplash photos, loaded from Unsplash itself; the search credits each photographer. Photos a restaurant uploads are its own responsibility: it must have the right to use them.</p>
        <LegalTable head={["File", "Unsplash image"]} rows={PHOTOS.map(([f, id]) => [f, <a key={id} href={`https://images.unsplash.com/photo-${id}`} target="_blank" rel="noreferrer">photo-{id}</a>])} />
      </S>
      <S id="software" title={`Software (${pkgs.length} packages)`}>
        <p>Generated from the installed packages on {notices.generated}. Sharp&apos;s image library (libvips, LGPL-3.0-or-later) runs only on our servers to resize images; its source is available from the libvips project.</p>
        <LegalTable head={["Package", "Version", "Licence"]} rows={pkgs.map(p => [
          p.repo ? <a key="r" href={p.repo.replace(/^git:\/\//, "https://")} target="_blank" rel="noreferrer">{p.name}</a> : p.name, p.version, p.license,
        ])} />
      </S>
      <S id="texts" title="Licence texts">
        {notices.texts.map((t, i) => {
          const users = pkgs.filter(p => p.text === i);
          return (
            <details key={i} className="mt-3 rounded-xl border border-charcoal/10 bg-white px-4 py-3">
              <summary className="cursor-pointer text-[14px] font-medium">{users[0]?.license}: {users.map(u => u.name).slice(0, 6).join(", ")}{users.length > 6 ? ` and ${users.length - 6} more` : ""}</summary>
              <div className="mt-3 space-y-1 text-[12px] text-charcoal/70">
                {users.flatMap(u => u.copyright.map((c, k) => <p key={u.name + k}>{u.name}: {c}</p>))}
              </div>
              <p className="mt-3 whitespace-pre-wrap text-[12px] leading-relaxed text-charcoal/80">{t}</p>
            </details>
          );
        })}
      </S>
    </LegalPage>
  );
}
