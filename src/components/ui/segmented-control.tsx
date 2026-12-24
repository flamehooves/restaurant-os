"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { useTabPill } from "@/hooks/use-tab-pill";

/**
 * Segmented toggle with a sliding "tab pill guide".
 * Used for small view/range switches (e.g. QR / Floor, Today / 7 days).
 */
export function SegmentedControl<T extends string>({
  value, onChange, options, size = "sm", className, pillClassName, ariaLabel,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: React.ReactNode; icon?: React.ElementType; badge?: React.ReactNode }[];
  size?: "xs" | "sm";
  className?: string;
  /** Override the pill colour (default: dark pill, light text) */
  pillClassName?: string;
  ariaLabel?: string;
}) {
  const { listRef, pillRef } = useTabPill<HTMLDivElement>();

  return (
    <div
      ref={listRef}
      role="group"
      aria-label={ariaLabel}
      className={cn("relative inline-flex items-center rounded-lg border p-0.5", className)}
    >
      <span ref={pillRef} aria-hidden className={cn("tab-pill bg-foreground", pillClassName)} />
      {options.map(opt => {
        const active = opt.value === value;
        const Icon = opt.icon;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.value)}
            className={cn(
              "press-squash relative z-10 flex items-center gap-1.5 rounded-md font-medium whitespace-nowrap transition-colors duration-200",
              size === "xs" ? "px-2 h-6 text-xs" : "px-2.5 h-7 text-xs",
              active ? "text-background" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {Icon && <Icon className="size-3" />}
            {opt.label}
            {opt.badge}
          </button>
        );
      })}
    </div>
  );
}
