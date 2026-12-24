"use client";

// Display settings, persisted in localStorage. The theme lives in its own key
// (`restos.display.theme`) and can be forced with `?theme=<id>` in the URL.

import { useCallback, useMemo, useSyncExternalStore } from "react";

export const DISPLAY_THEMES = [
  { id: "midnight",  label: "Midnight",      hint: "Navy, amber ready tiles",  swatch: ["#0b1324", "#172544", "#ffb020"] },
  { id: "daylight",  label: "Daylight",      hint: "Clean and bright",         swatch: ["#f4f5f7", "#ffffff", "#15803d"] },
  { id: "chalkboard",label: "Chalkboard",    hint: "Slate, chalk lettering",   swatch: ["#1f3a2e", "#2a4a3b", "#ffe58a"] },
  { id: "neon",      label: "Neon",          hint: "Glowing cyan & magenta",   swatch: ["#05040a", "#22e6ff", "#ff4fd8"] },
  { id: "masala",    label: "Masala",        hint: "Saffron, maroon, cream",   swatch: ["#fbf1e1", "#7a1e2c", "#ff9f1c"] },
  { id: "contrast",  label: "High contrast", hint: "Black, white, yellow",     swatch: ["#000000", "#ffffff", "#ffff00"] },
] as const;

export type DisplayThemeId = (typeof DISPLAY_THEMES)[number]["id"];
export type FontScale = "s" | "m" | "l";

export interface DisplaySettings {
  theme: DisplayThemeId;
  scale: FontScale;
  showReceived: boolean;
  pickupOnly: boolean;
  chime: boolean;
}

export const DEFAULT_SETTINGS: DisplaySettings = {
  theme: "midnight",
  scale: "m",
  showReceived: true,
  pickupOnly: false,
  chime: false,
};

const THEME_KEY = "restos.display.theme";
const SETTINGS_KEY = "restos.display.settings";
const EVENT = "restos-display-settings";

const isTheme = (v: unknown): v is DisplayThemeId => DISPLAY_THEMES.some(t => t.id === v);

function read(key: string) {
  try { return window.localStorage.getItem(key); } catch { return null; }
}
function write(key: string, value: string) {
  try { window.localStorage.setItem(key, value); } catch { /* private mode: in-memory only for this view */ }
}

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  window.addEventListener("popstate", cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("popstate", cb);
  };
}

function getSnapshot() {
  const urlTheme = new URLSearchParams(window.location.search).get("theme") ?? "";
  return `${urlTheme}\u0000${read(THEME_KEY) ?? ""}\u0000${read(SETTINGS_KEY) ?? ""}`;
}
const getServerSnapshot = () => "\u0000\u0000";

function parse(snapshot: string): DisplaySettings {
  const [urlTheme, storedTheme, raw] = snapshot.split("\u0000");
  let stored: Partial<DisplaySettings> = {};
  try { stored = raw ? (JSON.parse(raw) as Partial<DisplaySettings>) : {}; } catch { stored = {}; }
  return {
    theme: isTheme(urlTheme) ? urlTheme : isTheme(storedTheme) ? storedTheme : DEFAULT_SETTINGS.theme,
    scale: stored.scale === "s" || stored.scale === "l" ? stored.scale : "m",
    showReceived: typeof stored.showReceived === "boolean" ? stored.showReceived : DEFAULT_SETTINGS.showReceived,
    pickupOnly: typeof stored.pickupOnly === "boolean" ? stored.pickupOnly : DEFAULT_SETTINGS.pickupOnly,
    chime: typeof stored.chime === "boolean" ? stored.chime : DEFAULT_SETTINGS.chime,
  };
}

export function useDisplaySettings() {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const settings = useMemo(() => parse(snapshot), [snapshot]);

  const update = useCallback((patch: Partial<DisplaySettings>) => {
    const next = { ...parse(getSnapshot()), ...patch };
    if (patch.theme) {
      write(THEME_KEY, patch.theme);
      // Keep a ?theme= in the URL in sync so the address can be bookmarked on the TV
      const url = new URL(window.location.href);
      if (url.searchParams.has("theme")) {
        url.searchParams.set("theme", patch.theme);
        window.history.replaceState(window.history.state, "", url);
      }
    }
    const { theme: _theme, ...rest } = next;
    void _theme;
    write(SETTINGS_KEY, JSON.stringify(rest));
    window.dispatchEvent(new Event(EVENT));
  }, []);

  return { settings, update };
}
