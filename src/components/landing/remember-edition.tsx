"use client";

import { useEffect } from "react";
import { EDITION_COOKIE, type Edition } from "./story-content";
import { useConsent } from "@/lib/consent";

/**
 * Remembers which edition page the visitor chose, so "/" sends them straight back to it.
 * A preference cookie: only set after the visitor allows preference cookies.
 */
export function RememberEdition({ edition }: { edition: Edition }) {
  const consent = useConsent();
  useEffect(() => {
    if (consent?.preferences) document.cookie = `${EDITION_COOKIE}=${edition}; path=/; max-age=31536000; samesite=lax`;
  }, [edition, consent]);
  return null;
}
