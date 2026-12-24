"use client";

import { Check, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import type { StationLine, StationTicket } from "@/lib/stations";
import { formatWait, minutesSince, urgency } from "./utils";

/** "By order" view: one ticket with this station's lines; tap a line to toggle done. */
export function TicketCard({
  ticket, lines, now, highlightedIds, showStation, onToggle,
}: {
  ticket: StationTicket;
  /** This station's lines on the ticket (pending and done) */
  lines: StationLine[];
  now: number;
  highlightedIds?: Set<string>;
  showStation?: boolean;
  onToggle: (line: StationLine) => void;
}) {
  const wait = minutesSince(ticket.created_at, now);
  const level = urgency(wait);
  const fresh = lines.some(l => highlightedIds?.has(l.id));

  return (
    <div className={cn(
      "rounded-2xl border-2 bg-card overflow-hidden",
      level === "amber" ? "border-amber-400 dark:border-amber-600"
        : level === "red" ? "border-red-500 dark:border-red-600"
        : "border-border",
      fresh && "ring-4 ring-sky-400/70 motion-safe:animate-pulse",
    )}>
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b bg-muted/40">
        <div className="min-w-0">
          <p className="text-xl font-bold truncate">
            {ticket.token_number != null ? `Token ${ticket.token_number}` : ticket.table_name}
          </p>
          <p className="text-sm text-muted-foreground truncate">
            {ticket.order_number}{ticket.token_number != null ? ` · ${ticket.table_name}` : ""}
          </p>
        </div>
        <span className={cn(
          "flex items-center gap-1 text-base font-mono shrink-0",
          level === "red" ? "text-red-600 dark:text-red-400 font-semibold"
            : level === "amber" ? "text-amber-600 dark:text-amber-400"
            : "text-muted-foreground",
        )}>
          <Clock className="size-4" />{formatWait(wait)}
        </span>
      </div>
      <ul className="divide-y">
        {lines.map(l => (
          <li key={l.id}>
            <button
              type="button"
              onClick={() => onToggle(l)}
              aria-pressed={l.is_ready}
              className={cn(
                "w-full min-h-16 flex items-center gap-3 px-4 py-2 text-left transition-colors",
                l.is_ready ? "bg-emerald-50/70 dark:bg-emerald-950/30" : "hover:bg-accent active:bg-accent",
              )}
            >
              <span className={cn(
                "size-11 shrink-0 rounded-xl flex items-center justify-center text-xl font-bold tabular-nums",
                l.is_ready ? "bg-emerald-600 text-white" : "bg-foreground/10",
              )}>
                {l.quantity}
              </span>
              <span className="min-w-0 flex-1">
                <span className={cn("block text-lg font-medium leading-tight", l.is_ready && "line-through text-muted-foreground")}>
                  {l.name}
                </span>
                {(l.variant || (showStation && l.station)) && (
                  <span className="block text-sm text-muted-foreground">
                    {[l.variant, showStation ? l.station : null].filter(Boolean).join(" · ")}
                  </span>
                )}
                {l.notes && <span className="block text-sm text-amber-600 dark:text-amber-400 italic">{l.notes}</span>}
              </span>
              <span className={cn(
                "size-9 shrink-0 rounded-full border-2 flex items-center justify-center",
                l.is_ready ? "bg-emerald-600 border-emerald-600 text-white" : "border-muted-foreground/40",
              )}>
                {l.is_ready && <Check className="size-5" />}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
