"use client";

import { useState } from "react";
import { ClipboardList } from "lucide-react";
import { cn } from "@/lib/utils";
import { useServiceQueue } from "@/lib/service-queue";
import { QueueTiles, ServiceQueuePanel } from "@/components/pos/service-queue";

/** Dashboard strip: what is waiting to be served, collected or picked up — opens the full queue */
export function ServiceQueueCard({ outletId, className }: { outletId: string; className?: string }) {
  const queue = useServiceQueue(outletId);
  const [open, setOpen] = useState(false);
  return (
    <section className={cn("rounded-xl border bg-card p-4 space-y-3", className)}>
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <ClipboardList className="size-4" /> Service queue
          <span className="text-xs font-normal text-muted-foreground">live · today</span>
        </h3>
        <button onClick={() => setOpen(true)} className="text-xs text-muted-foreground hover:text-foreground">Open queue →</button>
      </div>
      <QueueTiles counts={queue.counts} onPick={() => setOpen(true)} />
      <ServiceQueuePanel
        open={open}
        onClose={() => setOpen(false)}
        tickets={queue.tickets}
        counts={queue.counts}
        handOver={queue.handOver}
        undoHandOver={queue.undoHandOver}
      />
    </section>
  );
}
