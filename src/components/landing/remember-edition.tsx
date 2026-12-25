"use client";

import { useEffect } from "react";
import { EDITION_COOKIE, type Edition } from "./story-content";

/** Remembers which edition page the visitor chose, so "/" sends them straight back to it */
export function RememberEdition({ edition }: { edition: Edition }) {
  useEffect(() => {
    document.cookie = `${EDITION_COOKIE}=${edition}; path=/; max-age=31536000; samesite=lax`;
  }, [edition]);
  return null;
}
