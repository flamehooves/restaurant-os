"use client";

// Cookie / tracking consent. Essential storage (sign-in, the consent choice itself, app
// screen settings) needs no consent. Anything else waits until the visitor allows it:
//
//   if (hasConsent("preferences")) document.cookie = ...
//   if (hasConsent("analytics")) loadAnalytics()   // nothing like this exists today
//
// There are no analytics, ads or tracking scripts in the app. If one is ever added it must
// be loaded only behind hasConsent("analytics") / useConsent(), and listed on /cookies
// and /subprocessors.

import { useSyncExternalStore } from "react";

export type ConsentCategory = "preferences" | "analytics";
export interface Consent { v: 1; preferences: boolean; analytics: boolean; at: string }

const KEY = "restos.consent";
const EVENT = "restos:consent";
const MAX_AGE_MS = 365 * 86_400_000; // ask again after 12 months

export function readConsent(): Consent | null {
  if (typeof window === "undefined") return null;
  try {
    const c = JSON.parse(localStorage.getItem(KEY) ?? "null") as Consent | null;
    if (!c || c.v !== 1 || Date.now() - Date.parse(c.at) > MAX_AGE_MS) return null;
    return c;
  } catch { return null; }
}

export function saveConsent(choice: { preferences: boolean; analytics: boolean }) {
  const c: Consent = { v: 1, ...choice, at: new Date().toISOString() };
  localStorage.setItem(KEY, JSON.stringify(c));
  // Withdrawing consent removes what it allowed
  if (!choice.preferences) document.cookie = "restos_edition=; path=/; max-age=0; samesite=lax";
  window.dispatchEvent(new Event(EVENT));
}

export function hasConsent(cat: ConsentCategory) { return readConsent()?.[cat] === true; }

/** Re-open the banner (footer "Cookie settings") */
export function openConsentSettings() { window.dispatchEvent(new Event("restos:consent-open")); }

let cache: { raw: string | null; value: Consent | null } = { raw: null, value: null };
function snapshot() {
  const raw = typeof window === "undefined" ? null : localStorage.getItem(KEY);
  if (raw !== cache.raw) cache = { raw, value: readConsent() };
  return cache.value;
}
function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => { window.removeEventListener(EVENT, cb); window.removeEventListener("storage", cb); };
}

/** undefined while rendering on the server, null when the visitor hasn't chosen yet */
export function useConsent(): Consent | null | undefined {
  return useSyncExternalStore(subscribe, snapshot, () => undefined);
}
