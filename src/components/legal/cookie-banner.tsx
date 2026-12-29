"use client";

// Cookie banner for the public site. Two equal buttons (no pre-ticked boxes, no
// "accept" styled louder than "reject"), a details view, and it can be reopened from
// the footer. Essential storage needs no consent, so the site works whatever is chosen.

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { saveConsent, useConsent } from "@/lib/consent";

export function CookieBanner() {
  const consent = useConsent();
  const pathname = usePathname();
  const [forcedOpen, setForcedOpen] = useState(false);
  const [details, setDetails] = useState(false);
  const [prefs, setPrefs] = useState(false);

  useEffect(() => {
    const open = () => { setForcedOpen(true); setDetails(true); setPrefs(consent?.preferences ?? false); };
    window.addEventListener("restos:consent-open", open);
    return () => window.removeEventListener("restos:consent-open", open);
  }, [consent]);

  // Not on wall screens (TV display, station) where nobody can tap it
  if (pathname?.startsWith("/display") || pathname?.startsWith("/station")) return null;
  if (consent === undefined) return null;          // server render
  if (consent !== null && !forcedOpen) return null; // already chosen

  const choose = (preferences: boolean) => { saveConsent({ preferences, analytics: false }); setForcedOpen(false); setDetails(false); };
  const btn = "h-10 rounded-full px-5 text-[14px] font-medium border border-charcoal/15 bg-white text-charcoal hover:bg-paper-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest";

  return (
    <div role="dialog" aria-modal="false" aria-labelledby="cookie-title"
      className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-[560px] rounded-2xl border border-charcoal/10 bg-white p-5 text-charcoal shadow-[0_20px_50px_-20px_rgba(23,24,26,0.35)]">
      <h2 id="cookie-title" className="text-[15px] font-semibold">Cookies on Restos</h2>
      <p className="mt-1.5 text-[14px] leading-relaxed text-charcoal/70">
        We use essential cookies to keep you signed in. With your OK we also remember which edition you looked at.
        No ads, no analytics, no tracking. <Link href="/cookies" className="underline underline-offset-2">Cookie policy</Link>
      </p>
      {details && (
        <div className="mt-4 space-y-2 rounded-xl bg-paper p-3 text-[13px]">
          <label className="flex items-start gap-3">
            <input type="checkbox" checked disabled className="mt-0.5 size-4" aria-describedby="c-essential" />
            <span><span className="font-medium">Essential</span> <span id="c-essential" className="text-charcoal/60">Sign-in and your cookie choice. Always on.</span></span>
          </label>
          <label className="flex items-start gap-3 cursor-pointer">
            <input type="checkbox" checked={prefs} onChange={e => setPrefs(e.target.checked)} className="mt-0.5 size-4 accent-forest" />
            <span><span className="font-medium">Preferences</span> <span className="text-charcoal/60">Remember the edition you chose, for 12 months.</span></span>
          </label>
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        {details ? (
          <button type="button" className={btn} onClick={() => choose(prefs)}>Save choices</button>
        ) : (
          <>
            <button type="button" className={btn} onClick={() => choose(true)}>Accept</button>
            <button type="button" className={btn} onClick={() => choose(false)}>Only essential</button>
            <button type="button" className="h-10 px-2 text-[14px] text-charcoal/70 underline underline-offset-2 hover:text-charcoal" onClick={() => setDetails(true)}>Choose</button>
          </>
        )}
      </div>
    </div>
  );
}

/** Footer link that reopens the banner */
export function CookieSettingsLink({ className }: { className?: string }) {
  return (
    <button type="button" className={className} onClick={() => window.dispatchEvent(new Event("restos:consent-open"))}>
      Cookie settings
    </button>
  );
}
