"use client";

import { Check, CheckCheck, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ItemGroup } from "@/lib/stations";
import { formatWait, minutesSince, urgency } from "./utils";

/**
 * One big tile per item: "Tea ×7" with Done buttons.
 * "Done 1" marks the oldest one; "All N" clears the item. Nothing else to think about.
 */
export function ItemTile({
  group, now, highlighted, showStation, onDone,
}: {
  group: ItemGroup;
  now: number;
  highlighted?: boolean;
  showStation?: boolean;
  onDone: (n: number) => void;
}) {
  const wait = minutesSince(group.oldestAt, now);
  const level = urgency(wait);
  const tickets = new Set(group.lines.map(l => l.kitchen_order_id)).size;

  return (
    <div
      className={cn(
        "h-full rounded-2xl border-2 bg-card p-4 sm:p-5 flex flex-col gap-4 transition-[border-color,box-shadow] duration-300",
        level === "amber" && "border-amber-400 dark:border-amber-600",
        level === "red" && "border-red-500 dark:border-red-600",
        level === "ok" && "border-border",
        highlighted && "ring-4 ring-sky-400/70 motion-safe:animate-pulse",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-2xl sm:text-3xl font-semibold leading-tight break-words">{group.name}</h3>
          {group.notes && (
            <p className="mt-1.5 inline-flex rounded-lg bg-amber-100 px-2 py-1 text-base font-semibold text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">
              {group.notes}
            </p>
          )}
          <p className={cn(
            "mt-1 flex items-center gap-1.5 text-sm",
            level === "red" ? "text-red-600 dark:text-red-400 font-semibold"
              : level === "amber" ? "text-amber-600 dark:text-amber-400 font-medium"
              : "text-muted-foreground",
          )}>
            <Clock className="size-4 shrink-0" />
            <span>{wait < 1 ? "waiting just now" : `oldest waiting ${formatWait(wait)}`}</span>
          </p>
          <p className="text-sm text-muted-foreground mt-0.5">
            {tickets} {tickets === 1 ? "order" : "orders"}{showStation && group.station ? ` · ${group.station}` : ""}
          </p>
        </div>
        <div className="shrink-0 text-right leading-none" aria-label={`${group.total} pending`}>
          <span className="text-2xl text-muted-foreground font-semibold align-top">×</span>
          <span className="text-6xl font-bold tabular-nums tracking-tight">{group.total}</span>
        </div>
      </div>

      {/* Two big, equal buttons pinned to the bottom so every tile lines up */}
      <div className={cn("mt-auto grid gap-3", group.total > 1 ? "grid-cols-2" : "grid-cols-1")}>
        <button
          type="button"
          onClick={() => onDone(1)}
          className="press-squash h-16 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xl font-semibold whitespace-nowrap flex items-center justify-center gap-2 px-3"
        >
          <Check className="size-6 shrink-0" /> Done 1
        </button>
        {group.total > 1 && (
          <button
            type="button"
            onClick={() => onDone(group.total)}
            className="press-squash h-16 rounded-xl border-2 border-emerald-600 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-xl font-semibold whitespace-nowrap flex items-center justify-center gap-2 px-3"
          >
            <CheckCheck className="size-6 shrink-0" /> All {group.total}
          </button>
        )}
      </div>
    </div>
  );
}
