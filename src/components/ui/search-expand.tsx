"use client";

import { useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Search expand animation: a compact search field that grows to fill the
 * available space on focus (or while it has text) and shrinks back when empty.
 * Place it in a flex row; it takes `collapsedWidth` until it expands.
 */
export function SearchExpand({
  value, onChange, placeholder = "Search…", collapsedWidth = "11rem", expandedWidth = "100%", className, inputClassName, ariaLabel,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  collapsedWidth?: string;
  /** Width once focused / filled, e.g. "24rem" or "100%" */
  expandedWidth?: string;
  className?: string;
  inputClassName?: string;
  ariaLabel?: string;
}) {
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const expanded = focused || value.length > 0;

  return (
    <div
      className={cn("search-expand relative min-w-0 shrink", className)}
      style={{ width: expanded ? expandedWidth : collapsedWidth, maxWidth: "100%" }}
      onClick={() => inputRef.current?.focus()}
    >
      <Search className={cn(
        "absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 transition-colors duration-200",
        expanded ? "text-foreground" : "text-muted-foreground"
      )} />
      <input
        ref={inputRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onKeyDown={(e) => { if (e.key === "Escape") { onChange(""); inputRef.current?.blur(); } }}
        placeholder={placeholder}
        aria-label={ariaLabel ?? placeholder}
        className={cn(
          "h-8 w-full rounded-md border bg-background pl-8 pr-7 text-xs outline-none transition-shadow duration-200",
          "focus:ring-2 focus:ring-ring/30 focus:border-ring",
          inputClassName
        )}
      />
      {value && (
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onChange("")}
          className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          aria-label="Clear search"
        >
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}
