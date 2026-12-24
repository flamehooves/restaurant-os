"use client";

import Link from "next/link";
import { useMemo } from "react";
import { AlertTriangle, ArrowLeft, Bell, BellOff, CheckCircle2, ChefHat, LayoutGrid, ListChecks } from "lucide-react";
import { cn } from "@/lib/utils";
import { SegmentedControl } from "@/components/ui/segmented-control";
import {
  ALL_STATIONS, groupByItem, lineMatchesStation, pendingLines,
  type ItemGroup, type StationLine, type StationTicket,
} from "@/lib/stations";
import { ItemTile } from "./item-tile";
import { TicketCard } from "./ticket-card";

export type StationView = "items" | "orders";

export interface StationScreenProps {
  stations: string[];
  station: string;
  onStationChange: (s: string) => void;
  /** false = migration 016 not run (no station column) → everything is shown */
  stationColumn: boolean;
  tickets: StationTicket[];
  now: number;
  view: StationView;
  onViewChange: (v: StationView) => void;
  onDone: (group: ItemGroup, n: number) => void;
  onToggleLine: (line: StationLine, ticket: StationTicket) => void;
  doneToday: number;
  /** "served" (tea shop) or "done" */
  doneWord: string;
  highlightedIds: Set<string>;
  soundOn: boolean;
  onSoundToggle: () => void;
  /** Shown for owners / managers; null for station staff */
  backHref: string | null;
  loading?: boolean;
}

/** Presentational station screen — all data comes in through props. */
export function StationScreen(p: StationScreenProps) {
  const pending = useMemo(() => pendingLines(p.tickets, p.station, p.stationColumn), [p.tickets, p.station, p.stationColumn]);
  const groups = useMemo(() => groupByItem(pending), [pending]);
  const total = pending.reduce((s, l) => s + l.quantity, 0);
  const showStation = p.station === ALL_STATIONS && p.stationColumn;
  const noStations = p.stationColumn && p.stations.length === 0;

  const ticketsWithLines = useMemo(() => {
    const ids = new Set(pending.map(l => l.kitchen_order_id));
    return p.tickets
      .filter(t => ids.has(t.id))
      .map(t => ({ ticket: t, lines: t.items.filter(l => lineMatchesStation(l, p.station, p.stationColumn)) }));
  }, [p.tickets, pending, p.station, p.stationColumn]);

  const highlightedNames = useMemo(() => {
    const s = new Set<string>();
    for (const l of pending) if (p.highlightedIds.has(l.id)) s.add(l.name.trim().toLowerCase());
    return s;
  }, [pending, p.highlightedIds]);

  const stationLabel = !p.stationColumn || p.station === ALL_STATIONS ? "All stations" : p.station;

  return (
    <div className="min-h-dvh bg-background text-foreground flex flex-col">
      {/* ── Header ─────────────────────────────────────────────── */}
      <header className="sticky top-0 z-20 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="mx-auto max-w-5xl px-3 sm:px-5 pt-3 pb-2 flex items-center gap-2">
          {p.backHref && (
            <Link
              href={p.backHref}
              aria-label="Back to app"
              className="press-squash size-11 shrink-0 rounded-xl border flex items-center justify-center hover:bg-accent"
            >
              <ArrowLeft className="size-5" />
            </Link>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-xs uppercase tracking-widest text-muted-foreground">Station</p>
            <h1 className="text-xl font-bold leading-tight truncate">{stationLabel}</h1>
          </div>
          <div className="text-right shrink-0 px-1">
            <p className="text-3xl font-bold tabular-nums leading-none">{total}</p>
            <p className="text-xs text-muted-foreground mt-0.5">to make</p>
          </div>
          <div className="text-right shrink-0 px-2 border-l">
            <p className="text-lg font-semibold tabular-nums leading-none text-emerald-600 dark:text-emerald-400">{p.doneToday}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{p.doneWord} today</p>
          </div>
          <button
            type="button"
            onClick={p.onSoundToggle}
            aria-pressed={p.soundOn}
            aria-label={p.soundOn ? "Sound on — tap to mute" : "Sound off — tap to turn on"}
            className={cn(
              "press-squash size-11 shrink-0 rounded-xl border flex items-center justify-center",
              p.soundOn ? "bg-foreground text-background" : "hover:bg-accent text-muted-foreground",
            )}
          >
            {p.soundOn ? <Bell className="size-5" /> : <BellOff className="size-5" />}
          </button>
        </div>

        {p.stationColumn && p.stations.length > 0 && (
          <nav aria-label="Choose station" className="mx-auto max-w-5xl px-3 sm:px-5 pb-2 flex gap-2 overflow-x-auto [scrollbar-width:none]">
            {[...p.stations, ALL_STATIONS].map(s => {
              const active = s === p.station;
              return (
                <button
                  key={s}
                  type="button"
                  aria-pressed={active}
                  onClick={() => p.onStationChange(s)}
                  className={cn(
                    "press-squash h-12 shrink-0 rounded-xl px-5 text-lg font-semibold border-2 whitespace-nowrap",
                    active ? "bg-foreground text-background border-foreground" : "border-border hover:bg-accent",
                  )}
                >
                  {s === ALL_STATIONS ? "All" : s}
                </button>
              );
            })}
          </nav>
        )}

        {!noStations && (
          <div className="mx-auto max-w-5xl px-3 sm:px-5 pb-3">
            <SegmentedControl<StationView>
              ariaLabel="View"
              value={p.view}
              onChange={p.onViewChange}
              className="w-full grid grid-cols-2 [&>button]:h-11 [&>button]:justify-center [&>button]:text-base [&>button]:px-4 [&>button>svg]:size-5"
              options={[
                { value: "items", label: "By item", icon: LayoutGrid },
                { value: "orders", label: "By order", icon: ListChecks },
              ]}
            />
          </div>
        )}
      </header>

      {/* ── Body ───────────────────────────────────────────────── */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-3 sm:px-5 py-4">
        {!p.stationColumn && (
          <div className="mb-4 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3 text-sm text-amber-800 dark:text-amber-300 flex gap-2">
            <AlertTriangle className="size-5 shrink-0" />
            <p>Stations aren&apos;t set up in the database yet — run migration <b>016</b> in Supabase. Showing every kitchen item for now.</p>
          </div>
        )}

        {noStations ? (
          <div className="flex flex-col items-center text-center gap-3 py-16 px-4">
            <div className="size-16 rounded-2xl bg-muted flex items-center justify-center"><ChefHat className="size-8" /></div>
            <h2 className="text-2xl font-semibold">No stations yet</h2>
            <p className="text-base text-muted-foreground max-w-sm">
              Open the Menu page and set a <b>Station</b> on items that need making — for example &ldquo;Tea&rdquo; or &ldquo;Dosa&rdquo;. They&apos;ll show up here as soon as they&apos;re ordered.
            </p>
            <Link href="/menu" className="press-squash mt-2 h-12 px-6 rounded-xl bg-foreground text-background text-base font-semibold inline-flex items-center">
              Go to Menu
            </Link>
          </div>
        ) : p.loading ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-busy>
            {[0, 1, 2].map(i => <div key={i} className="h-56 rounded-2xl skeleton-shimmer bg-muted/50" />)}
          </div>
        ) : total === 0 ? (
          <div className="flex flex-col items-center text-center gap-3 py-20">
            <CheckCircle2 className="size-20 text-emerald-500" strokeWidth={1.5} />
            <h2 className="text-3xl font-semibold">All caught up</h2>
            <p className="text-base text-muted-foreground">New orders appear here automatically.</p>
          </div>
        ) : p.view === "items" ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {groups.map(g => (
              <ItemTile
                key={g.key}
                group={g}
                now={p.now}
                showStation={showStation}
                highlighted={highlightedNames.has(g.key)}
                onDone={n => p.onDone(g, n)}
              />
            ))}
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 items-start">
            {ticketsWithLines.map(({ ticket, lines }) => (
              <TicketCard
                key={ticket.id}
                ticket={ticket}
                lines={lines}
                now={p.now}
                showStation={showStation}
                highlightedIds={p.highlightedIds}
                onToggle={l => p.onToggleLine(l, ticket)}
              />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
