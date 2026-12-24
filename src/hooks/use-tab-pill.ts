"use client";

import { useLayoutEffect, useRef } from "react";

/**
 * Tab pill guide: measures the active child of a tab/segment list and returns
 * CSS variables for a `.tab-pill` element that slides to it.
 *
 * The active child is found with `activeSelector` (default: Radix `[data-state=active]`,
 * or anything with `aria-pressed="true"` / `aria-selected="true"`).
 * Re-measures on attribute changes (tab switches) and on resize.
 */
export function useTabPill<T extends HTMLElement>(
  activeSelector = '[data-state="active"], [aria-pressed="true"], [aria-selected="true"]'
) {
  const listRef = useRef<T | null>(null);
  const pillRef = useRef<HTMLSpanElement | null>(null);

  useLayoutEffect(() => {
    const list = listRef.current;
    const pill = pillRef.current;
    if (!list || !pill) return;
    let first = true;

    const measure = () => {
      const active = list.querySelector<HTMLElement>(activeSelector);
      if (!active) { pill.style.opacity = "0"; return; }
      pill.style.opacity = "1";
      pill.style.setProperty("--pill-x", `${active.offsetLeft}px`);
      pill.style.setProperty("--pill-w", `${active.offsetWidth}px`);
      pill.style.setProperty("--pill-top", `${active.offsetTop}px`);
      pill.style.setProperty("--pill-bottom", `${list.clientHeight - active.offsetTop - active.offsetHeight}px`);
      // First paint jumps straight into place; later moves slide.
      pill.dataset.ready = first ? "false" : "true";
      if (first) requestAnimationFrame(() => { pill.dataset.ready = "true"; });
      first = false;
    };

    measure();
    const mo = new MutationObserver(measure);
    mo.observe(list, { subtree: true, attributes: true, attributeFilter: ["data-state", "aria-pressed", "aria-selected"], childList: true });
    const ro = new ResizeObserver(measure);
    ro.observe(list);
    return () => { mo.disconnect(); ro.disconnect(); };
  }, [activeSelector]);

  return { listRef, pillRef };
}
