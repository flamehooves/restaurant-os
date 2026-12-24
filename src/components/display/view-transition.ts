import { flushSync } from "react-dom";

/**
 * Apply a state update inside a View Transition when the browser supports it,
 * so tickets glide between columns (each tile has its own view-transition-name).
 * Falls back to a plain update (tiles then use a CSS enter animation).
 */
export function runViewTransition(update: () => void) {
  if (typeof document === "undefined") { update(); return; }
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (typeof document.startViewTransition !== "function" || reduce || document.visibilityState !== "visible") {
    update();
    return;
  }
  try {
    const vt = document.startViewTransition(() => { flushSync(update); });
    // A newer update may skip this one (AbortError) — that's expected, not an error
    const ignore = () => {};
    vt.ready.catch(ignore);
    vt.finished.catch(ignore);
    vt.updateCallbackDone.catch(ignore);
  } catch {
    update();
  }
}

export function supportsViewTransitions() {
  return typeof document !== "undefined" && typeof document.startViewTransition === "function";
}
