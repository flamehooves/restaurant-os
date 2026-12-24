"use client";

// TV "Order status" board: Received → Preparing → Ready — please collect.
// Pure presentation: tickets come in as props (live hook on /display, mock data in previews).

import "./display-themes.css";
import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bike, BellRing, Check, ChefHat, Inbox, Maximize2, Minimize2, Settings2, ShoppingBag, UtensilsCrossed, WifiOff,
} from "lucide-react";
import {
  CHANNEL_LABEL, FRESH_MS, splitColumns,
  type DisplayChannel, type DisplayTicket,
} from "./display-model";
import { useDisplaySettings } from "./use-display-settings";
import { playChime, useActivity, useFullscreen, useNow } from "./display-hooks";
import { DisplaySettingsPanel } from "./display-settings-panel";

export interface OrderStatusBoardProps {
  tickets: DisplayTicket[];
  loading?: boolean;
  error?: string | null;
  orgName: string;
  orgLogo?: string | null;
  businessType?: "restaurant" | "tea_shop";
  backHref?: string;
}

type ColumnKind = "received" | "preparing" | "ready";

const CHANNEL_ICON: Record<DisplayChannel, typeof Bike> = {
  dine_in: UtensilsCrossed,
  takeaway: ShoppingBag,
  delivery: Bike,
};

/** Tile size step for a column, by how many tickets it holds (TV can't scroll) */
function density(kind: ColumnKind, n: number): { level: "xl" | "l" | "m" | "s" | "xs"; cap: number } {
  if (kind === "ready") {
    if (n <= 4) return { level: "xl", cap: 4 };
    if (n <= 9) return { level: "l", cap: 9 };
    if (n <= 16) return { level: "m", cap: 16 };
    return { level: "s", cap: 24 };
  }
  if (kind === "preparing") {
    if (n <= 6) return { level: "l", cap: 6 };
    if (n <= 12) return { level: "m", cap: 12 };
    return { level: "s", cap: 20 };
  }
  if (n <= 9) return { level: "m", cap: 9 };
  if (n <= 16) return { level: "s", cap: 16 };
  return { level: "xs", cap: 24 };
}

function channelText(t: DisplayTicket) {
  if (t.channel === "dine_in") return t.tableName && t.tableName !== "Dine-in" ? t.tableName : CHANNEL_LABEL.dine_in;
  return CHANNEL_LABEL[t.channel];
}

function vtName(id: string) {
  return `dsp-t-${id.replace(/[^a-zA-Z0-9_-]/g, "")}`;
}

function Tile({ t, kind, now }: { t: DisplayTicket; kind: ColumnKind; now: number | null }) {
  const Icon = CHANNEL_ICON[t.channel];
  const collected = t.status === "served";
  const fresh = kind === "ready" && !collected && now !== null && t.readySeenAt !== null && now - t.readySeenAt < FRESH_MS;
  const doneStations = t.stations.filter(s => s.readyCount >= s.total).length;

  return (
    <article
      className="dsp-tile"
      data-kind={kind}
      data-channel={t.channel}
      data-fresh={fresh || undefined}
      data-collected={collected || undefined}
      style={{ viewTransitionName: vtName(t.id) }}
      aria-label={`${t.isToken ? "Token" : "Bill"} ${t.number}, ${channelText(t)}${collected ? ", collected" : ""}`}
    >
      <div className="dsp-num" data-long={t.number.length > 4 || undefined}>{t.number}</div>
      <div className="dsp-meta">
        <Icon aria-hidden className="dsp-meta-icon" />
        <span className="dsp-meta-text">{channelText(t)}</span>
      </div>

      {kind === "preparing" && t.stations.length > 0 && (
        <ul className="dsp-chips" aria-label={`${doneStations} of ${t.stations.length} stations done`}>
          {t.stations.map(s => {
            const done = s.readyCount >= s.total;
            return (
              <li key={s.name} className="dsp-chip" data-done={done || undefined}>
                <span>{s.name}</span>
                {done ? (
                  <Check aria-label="done" className="dsp-chip-icon" />
                ) : s.total > 1 ? (
                  <span className="dsp-chip-count">{s.readyCount}/{s.total}</span>
                ) : (
                  <span className="dsp-dots" aria-label="in progress"><i /><i /><i /></span>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {collected && <div className="dsp-collected-tag">Collected</div>}
      {fresh && <div className="dsp-fresh-tag">Ready!</div>}
    </article>
  );
}

const COLUMN_COPY: Record<ColumnKind, { title: string; empty: string; Icon: typeof Bike }> = {
  received:  { title: "Received",  empty: "No new orders", Icon: Inbox },
  preparing: { title: "Preparing", empty: "Nothing on the stove right now", Icon: ChefHat },
  ready:     { title: "Ready — please collect", empty: "Your number will appear here when your food is ready", Icon: BellRing },
};

function Column({
  kind, tickets, now, loading, subtitle,
}: { kind: ColumnKind; tickets: DisplayTicket[]; now: number | null; loading: boolean; subtitle?: string }) {
  const { title, empty, Icon } = COLUMN_COPY[kind];
  const { level, cap } = density(kind, tickets.length);
  const shown = tickets.length > cap ? tickets.slice(0, cap - 1) : tickets;
  const hidden = tickets.length - shown.length;
  const count = tickets.filter(t => t.status !== "served").length;

  return (
    <section className="dsp-col" data-kind={kind} aria-label={title}>
      <header className="dsp-col-head">
        <Icon aria-hidden className="dsp-col-icon" />
        <div className="dsp-col-titles">
          <h2 className="dsp-col-title">{title}</h2>
          {subtitle && <p className="dsp-col-sub">{subtitle}</p>}
        </div>
        <span className="dsp-col-count" aria-label={`${count} orders`}>{count}</span>
      </header>
      <div className="dsp-col-body">
        {shown.length === 0 ? (
          <div className="dsp-empty">{loading ? "Connecting…" : empty}</div>
        ) : (
          <div className="dsp-grid" data-density={level}>
            {shown.map(t => <Tile key={t.id} t={t} kind={kind} now={now} />)}
            {hidden > 0 && <div className="dsp-more">+{hidden} more</div>}
          </div>
        )}
      </div>
    </section>
  );
}

function Clock({ now }: { now: number | null }) {
  if (now === null) return <div className="dsp-clock" aria-hidden>&nbsp;</div>;
  const d = new Date(now);
  const time = d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true });
  const date = d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
  return (
    <div className="dsp-clock">
      <time className="dsp-clock-time" dateTime={d.toISOString()}>{time}</time>
      <span className="dsp-clock-date">{date}</span>
    </div>
  );
}

export function OrderStatusBoard({
  tickets, loading = false, error = null, orgName, orgLogo, businessType = "restaurant", backHref = "/pos",
}: OrderStatusBoardProps) {
  const { settings, update } = useDisplaySettings();
  const now = useNow(1000);
  const active = useActivity(3000);
  const rootRef = useRef<HTMLDivElement>(null);
  const gearRef = useRef<HTMLButtonElement>(null);
  const { isFullscreen, supported: fsSupported, toggle: toggleFullscreen } = useFullscreen(rootRef);
  const [panelOpen, setPanelOpen] = useState(false);
  const closePanel = useCallback(() => setPanelOpen(false), []);

  const cols = useMemo(() => splitColumns(tickets, now, settings.pickupOnly), [tickets, now, settings.pickupOnly]);
  const readyCount = cols.ready.filter(t => t.status === "ready").length;

  // Chime once per newly-ready ticket that this screen saw change
  const lastChimeRef = useRef(0);
  const newestReady = useMemo(
    () => cols.ready.reduce((m, t) => (t.status === "ready" && t.readySeenAt !== null && t.readySeenAt > m ? t.readySeenAt : m), 0),
    [cols.ready],
  );
  useEffect(() => {
    if (newestReady > lastChimeRef.current) {
      lastChimeRef.current = newestReady;
      if (settings.chime) playChime();
    }
  }, [newestReady, settings.chime]);

  const isTea = businessType === "tea_shop";
  const usesTokens = tickets.some(t => t.isToken);
  const readySubtitle = usesTokens || isTea ? "Show your token at the counter" : "Match the number on your bill";
  const showChrome = active || panelOpen;

  return (
    <div
      ref={rootRef}
      className="dsp-root"
      data-display-root=""
      data-display-theme={settings.theme}
      data-scale={settings.scale}
      data-received={settings.showReceived ? "shown" : "hidden"}
      data-idle={!showChrome || undefined}
      data-fullscreen={isFullscreen || undefined}
    >
      <header className="dsp-header">
        <div className="dsp-brand">
          {orgLogo ? (
            <Image src={orgLogo} alt="" width={96} height={96} unoptimized className="dsp-logo" />
          ) : (
            <span className="dsp-logo dsp-logo-fallback" aria-hidden>{orgName.slice(0, 1).toUpperCase()}</span>
          )}
          <div className="dsp-brand-text">
            <span className="dsp-org">{orgName}</span>
            <h1 className="dsp-title">Order status{settings.pickupOnly ? " · Pickup" : ""}</h1>
          </div>
        </div>

        <div className="dsp-counts" aria-live="polite">
          {settings.showReceived && <span><b>{cols.received.length}</b> received</span>}
          <span><b>{cols.preparing.length}</b> preparing</span>
          <span className="dsp-counts-ready"><b>{readyCount}</b> ready</span>
        </div>

        <Clock now={now} />
      </header>

      <main className="dsp-board">
        {settings.showReceived && <Column kind="received" tickets={cols.received} now={now} loading={loading} />}
        <Column kind="preparing" tickets={cols.preparing} now={now} loading={loading} />
        <Column kind="ready" tickets={cols.ready} now={now} loading={loading} subtitle={readySubtitle} />
      </main>

      {error && (
        <div className="dsp-offline" role="status">
          <WifiOff aria-hidden /> Reconnecting… showing last known orders
        </div>
      )}

      <div className="dsp-controls" data-visible={showChrome || undefined}>
        {fsSupported && (
          <button
            type="button"
            className="dsp-ctrl"
            onClick={toggleFullscreen}
            aria-pressed={isFullscreen}
            aria-label={isFullscreen ? "Exit full screen" : "Expand to full screen"}
          >
            {isFullscreen ? <Minimize2 aria-hidden /> : <Maximize2 aria-hidden />}
            <span>{isFullscreen ? "Exit" : "Expand"}</span>
          </button>
        )}
        <button
          ref={gearRef}
          type="button"
          className="dsp-ctrl"
          onClick={() => setPanelOpen(o => !o)}
          aria-expanded={panelOpen}
          aria-label="Display settings"
        >
          <Settings2 aria-hidden />
          <span>Settings</span>
        </button>
      </div>

      {panelOpen && (
        <DisplaySettingsPanel
          settings={settings}
          update={update}
          onClose={closePanel}
          isFullscreen={isFullscreen}
          fullscreenSupported={fsSupported}
          onToggleFullscreen={toggleFullscreen}
          backHref={backHref}
          anchorRef={gearRef}
        />
      )}
    </div>
  );
}
