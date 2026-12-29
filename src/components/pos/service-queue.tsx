"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import {
  CHANNEL_LABEL, HANDOVER, type Channel, type QueueCounts, type QueueTicket, type Stage,
} from "@/lib/service-queue";
import { Bike, ChefHat, ClipboardList, MessageCircle, Phone, QrCode, ShoppingBag, Undo2, UtensilsCrossed, X } from "lucide-react";
import { useOrg } from "@/contexts/org-context";
import { waReadyLink } from "@/lib/token-alerts";

const CHANNEL_ICON: Record<Channel, React.ElementType> = { dine_in: UtensilsCrossed, takeaway: ShoppingBag, delivery: Bike };

function Count({ n }: { n: number }) {
  if (!n) return null;
  return <span className="ml-1.5 min-w-4 h-4 px-1 rounded-full bg-amber-500 text-white text-[11px] font-bold inline-flex items-center justify-center tabular-nums">{n}</span>;
}

function mins(from: string | null, now: number) {
  if (!from) return 0;
  return Math.max(0, Math.floor((now - new Date(from).getTime()) / 60000));
}

/** Compact count tiles — used in the queue panel and on the dashboard */
export function QueueTiles({ counts, onPick, className }: {
  counts: QueueCounts;
  onPick?: (f: Channel | "all") => void;
  className?: string;
}) {
  const tiles: { label: string; value: number; sub: string; icon: React.ElementType; tone: string; f: Channel | "all" }[] = [
    { label: "In kitchen", value: counts.inKitchen, sub: "being prepared", icon: ChefHat, tone: "text-blue-600 dark:text-blue-400", f: "all" },
    { label: "Ready to serve", value: counts.dineInReady, sub: "dine-in, waiting at the pass", icon: UtensilsCrossed, tone: "text-amber-600 dark:text-amber-400", f: "dine_in" },
    { label: "Takeaway ready", value: counts.takeawayReady, sub: `${counts.takeawayInKitchen} more cooking`, icon: ShoppingBag, tone: "text-violet-600 dark:text-violet-400", f: "takeaway" },
    { label: "Awaiting rider", value: counts.deliveryReady, sub: `${counts.deliveryInKitchen} more cooking`, icon: Bike, tone: "text-emerald-600 dark:text-emerald-400", f: "delivery" },
  ];
  return (
    <div className={cn("grid grid-cols-2 lg:grid-cols-4 gap-2", className)}>
      {tiles.map(t => (
        <button
          key={t.label}
          type="button"
          onClick={() => onPick?.(t.f)}
          disabled={!onPick}
          className="text-left rounded-xl border bg-background px-3 py-2.5 enabled:hover:border-foreground/30 transition-colors"
        >
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <t.icon className={cn("size-3.5", t.tone)} /> {t.label}
          </div>
          <p className="text-2xl font-bold tabular-nums leading-tight mt-0.5">{t.value}</p>
          <p className="text-[12px] text-muted-foreground truncate">{t.sub}</p>
        </button>
      ))}
    </div>
  );
}

function TicketCard({ t, now, onHandOver, onUndo }: {
  t: QueueTicket; now: number;
  onHandOver: (t: QueueTicket) => void;
  onUndo: (t: QueueTicket) => void;
}) {
  const Icon = CHANNEL_ICON[t.channel];
  const h = HANDOVER[t.channel];
  const waited = t.stage === "ready" ? mins(t.readyAt, now) : t.stage === "in_kitchen" ? mins(t.createdAt, now) : 0;
  const late = t.stage === "ready" && waited >= 10;
  const title = t.channel === "dine_in" ? t.tableName : (t.customerName || t.tableName);
  const { orgName, tokenAlerts } = useOrg();
  // Settings → Token alerts: tap to tell the customer on WhatsApp that it is ready
  const waReady = t.stage === "ready" && tokenAlerts.whatsappTap
    ? waReadyLink(t.customerPhone, orgName, t.orderNumber.replace(/^#/, "")) : null;

  return (
    <div className={cn(
      "rounded-xl border bg-background p-3 space-y-2",
      late && "border-red-300 dark:border-red-900",
      t.stage === "handed_over" && "opacity-70",
    )}>
      <div className="flex items-start gap-2">
        <span className="size-8 rounded-lg bg-muted flex items-center justify-center shrink-0">
          <Icon className="size-4 text-muted-foreground" />
        </span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-semibold truncate">{title}</span>
            {t.qr && <QrCode className="size-3 text-blue-500 shrink-0" aria-label="QR order" />}
          </div>
          <p className="text-[12px] text-muted-foreground truncate">
            {t.orderNumber} · {CHANNEL_LABEL[t.channel]}
            {t.customerPhone && <> · <Phone className="size-2.5 inline" /> {t.customerPhone}</>}
          </p>
        </div>
        <div className="text-right shrink-0">
          {t.stage === "handed_over" ? (
            <span className="text-[12px] font-medium text-emerald-600 dark:text-emerald-400">{h.done}</span>
          ) : (
            <>
              <span className={cn("text-[12px] font-semibold",
                t.stage === "ready" ? (late ? "text-red-600 dark:text-red-400" : "text-amber-600 dark:text-amber-400") : "text-blue-600 dark:text-blue-400")}>
                {t.stage === "ready" ? h.waiting : t.kitchenStatus === "new" ? "Not started" : "Preparing"}
              </span>
              <p className="text-[12px] text-muted-foreground tabular-nums">
                {t.stage === "ready" ? `waiting ${waited}m` : `${waited}m in kitchen`}
              </p>
            </>
          )}
        </div>
      </div>
      <p className="text-xs text-muted-foreground line-clamp-2">
        {t.items.map(i => `${i.quantity}× ${i.name}`).join(", ") || "—"}
      </p>
      {t.stage === "ready" && (
        <div className="flex gap-1.5">
          <Button size="sm" className="flex-1 h-8 text-xs" onClick={() => onHandOver(t)}>{h.action}</Button>
          {waReady && (
            <a href={waReady} target="_blank" rel="noopener noreferrer" aria-label={`Tell ${t.orderNumber} on WhatsApp that it is ready`}
              className="h-8 px-2.5 rounded-md bg-emerald-600 text-white text-xs font-medium inline-flex items-center gap-1">
              <MessageCircle className="size-3.5" aria-hidden />WhatsApp
            </a>
          )}
        </div>
      )}
      {t.stage === "handed_over" && (
        <button onClick={() => onUndo(t)} className="text-[12px] text-muted-foreground hover:text-foreground inline-flex items-center gap-1">
          <Undo2 className="size-3" /> Undo — not handed over yet
        </button>
      )}
    </div>
  );
}

/** Slide-over panel listing every ticket from today by stage */
export function ServiceQueuePanel({ open, onClose, tickets, counts, handOver, undoHandOver }: {
  open: boolean;
  onClose: () => void;
  tickets: QueueTicket[];
  counts: QueueCounts;
  handOver: (id: string) => Promise<unknown>;
  undoHandOver: (id: string) => Promise<unknown>;
}) {
  const [filter, setFilter] = useState<Channel | "all">("all");
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!open) return;
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, [open]);

  const groups = useMemo(() => {
    const list = filter === "all" ? tickets : tickets.filter(t => t.channel === filter);
    const by = (s: Stage) => list.filter(t => t.stage === s);
    return {
      ready: by("ready").sort((a, b) => (a.readyAt ?? "").localeCompare(b.readyAt ?? "")),
      kitchen: by("in_kitchen"),
      done: by("handed_over").sort((a, b) => (b.servedAt ?? "").localeCompare(a.servedAt ?? "")).slice(0, 15),
    };
  }, [tickets, filter]);

  if (!open) return null;

  const doHandOver = async (t: QueueTicket) => {
    const err = await handOver(t.id);
    if (err) { toast.error("Couldn't update the order"); return; }
    toast.success(`${t.orderNumber} — ${HANDOVER[t.channel].done.toLowerCase()}`, {
      action: { label: "Undo", onClick: () => { void undoHandOver(t.id); } },
    });
  };

  const section = (title: string, list: QueueTicket[], empty: string) => (
    <section className="space-y-2">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {title} <span className="tabular-nums">({list.length})</span>
      </h3>
      {list.length === 0
        ? <p className="text-xs text-muted-foreground py-2">{empty}</p>
        : list.map(t => <TicketCard key={t.id} t={t} now={now} onHandOver={doHandOver} onUndo={t2 => { void undoHandOver(t2.id); }} />)}
    </section>
  );

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="flex-1 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="w-full max-w-lg bg-background border-l shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b bg-background shrink-0">
          <div className="flex items-center gap-2">
            <ClipboardList className="size-4" />
            <h2 className="text-base font-semibold">Service queue</h2>
            <span className="text-xs text-muted-foreground">today</span>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-full hover:bg-muted" aria-label="Close"><X className="size-4" /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          <QueueTiles counts={counts} onPick={setFilter} />
          <SegmentedControl
            ariaLabel="Channel"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: "All" },
              { value: "dine_in", label: "Dine-in", badge: <Count n={counts.dineInReady} /> },
              { value: "takeaway", label: "Takeaway", badge: <Count n={counts.takeawayReady} /> },
              { value: "delivery", label: "Delivery", badge: <Count n={counts.deliveryReady} /> },
            ]}
          />
          {section("Ready — waiting to go out", groups.ready, "Nothing waiting at the pass.")}
          {section("In the kitchen", groups.kitchen, "Kitchen is clear.")}
          {section("Handed over", groups.done, "Nothing handed over yet today.")}
        </div>
      </div>
    </div>
  );
}
