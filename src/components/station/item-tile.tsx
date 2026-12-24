"use client";

import { useState } from "react";
import { Check, CheckCheck, Clock, Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ItemGroup } from "@/lib/stations";
import { formatWait, minutesSince, urgency } from "./utils";

/**
 * One big tile per item: "Tea ×7" with Done buttons.
 * The stepper picks how many to mark (defaults to 1, capped at the pending total).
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
  const [picked, setPicked] = useState(1);
  const n = Math.min(Math.max(1, picked), group.total);
  const wait = minutesSince(group.oldestAt, now);
  const level = urgency(wait);
  const tickets = new Set(group.lines.map(l => l.kitchen_order_id)).size;

  return (
    <div
      className={cn(
        "rounded-2xl border-2 bg-card p-4 flex flex-col gap-4 transition-[border-color,box-shadow] duration-300",
        level === "amber" && "border-amber-400 dark:border-amber-600",
        level === "red" && "border-red-500 dark:border-red-600",
        level === "ok" && "border-border",
        highlighted && "ring-4 ring-sky-400/70 motion-safe:animate-pulse",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-2xl sm:text-3xl font-semibold leading-tight break-words">{group.name}</h3>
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

      {group.total > 1 && (
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            aria-label="One less"
            disabled={n <= 1}
            onClick={() => setPicked(Math.max(1, n - 1))}
            className="press-squash size-14 rounded-xl border-2 flex items-center justify-center disabled:opacity-30 hover:bg-accent"
          >
            <Minus className="size-6" />
          </button>
          <span className="w-12 text-center text-3xl font-bold tabular-nums" aria-live="polite">{n}</span>
          <button
            type="button"
            aria-label="One more"
            disabled={n >= group.total}
            onClick={() => setPicked(Math.min(group.total, n + 1))}
            className="press-squash size-14 rounded-xl border-2 flex items-center justify-center disabled:opacity-30 hover:bg-accent"
          >
            <Plus className="size-6" />
          </button>
        </div>
      )}

      <div className={cn("grid gap-3", group.total > 1 ? "grid-cols-2" : "grid-cols-1")}>
        <button
          type="button"
          onClick={() => { onDone(n); setPicked(1); }}
          className="press-squash h-16 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xl font-semibold flex items-center justify-center gap-2"
        >
          <Check className="size-6" /> Done {n}
        </button>
        {group.total > 1 && (
          <button
            type="button"
            onClick={() => { onDone(group.total); setPicked(1); }}
            className="press-squash h-16 rounded-xl border-2 border-emerald-600 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-lg sm:text-xl font-semibold flex items-center justify-center gap-2"
          >
            <CheckCheck className="size-6 max-[400px]:hidden" /> Done all ({group.total})
          </button>
        )}
      </div>
    </div>
  );
}
