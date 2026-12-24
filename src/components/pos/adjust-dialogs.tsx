"use client";

import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AlertTriangle, Loader2, Minus, Plus, ShieldAlert } from "lucide-react";
import { VOID_REASONS, canOverride, kitchenStageForItem, type KitchenStage } from "@/lib/bill-adjustments";

const REFUND_METHODS = ["Cash", "Card", "UPI"] as const;

const STAGE_LABEL: Record<KitchenStage, string> = {
  new: "not started in the kitchen",
  preparing: "being prepared",
  ready: "ready to serve",
  served: "already served",
};

function ReasonPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {VOID_REASONS.map(r => (
        <button
          key={r}
          type="button"
          onClick={() => onChange(r)}
          aria-pressed={value === r}
          className={cn(
            "press-squash h-8 px-3 rounded-full border text-xs transition-colors",
            value === r ? "bg-foreground text-background border-foreground" : "text-muted-foreground hover:text-foreground"
          )}
        >
          {r}
        </button>
      ))}
    </div>
  );
}

function RefundPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-medium">Refund to customer via</p>
      <div className="flex gap-1.5">
        {REFUND_METHODS.map(m => (
          <button
            key={m}
            type="button"
            onClick={() => onChange(m.toLowerCase())}
            aria-pressed={value === m.toLowerCase()}
            className={cn(
              "press-squash h-8 px-3 rounded-md border text-xs transition-colors",
              value === m.toLowerCase() ? "bg-foreground text-background border-foreground" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {m}
          </button>
        ))}
      </div>
    </div>
  );
}

// ─── Void an item ─────────────────────────────────────────────────────────────

export interface VoidTarget { id: string; name: string; quantity: number; unit_price: number; }

export function VoidItemDialog({
  open, onOpenChange, orderId, item, role, paid, onConfirm,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  orderId: string;
  item: VoidTarget | null;
  role: string | null | undefined;
  /** Order already paid → a refund is recorded */
  paid?: boolean;
  onConfirm: (v: { qty: number; reason: string; note: string; refundMethod?: string }) => Promise<void>;
}) {
  const [qty, setQty] = useState(1);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [refundMethod, setRefundMethod] = useState("cash");
  const [stage, setStage] = useState<KitchenStage | null | "loading">("loading");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open || !item) return;
    let cancelled = false;
    kitchenStageForItem(orderId, item.id, item.name).then(s => { if (!cancelled) setStage(s); });
    return () => { cancelled = true; };
  }, [open, item, orderId]);

  // Reset the form each time the dialog opens for a new item
  const [formFor, setFormFor] = useState<string | null>(null);
  if (open && item && formFor !== item.id) {
    setFormFor(item.id); setQty(item.quantity); setReason(""); setNote(""); setStage("loading");
  }

  if (!item) return null;
  const started = stage === "preparing" || stage === "ready" || stage === "served";
  const blocked = started && !canOverride(role);
  const amount = qty * item.unit_price;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Remove {item.name}</DialogTitle>
          <DialogDescription>
            {paid ? "This bill is already paid — the difference will be recorded as a refund." : "It will be taken off the bill and the kitchen ticket."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {item.quantity > 1 && (
            <div className="flex items-center justify-between">
              <span className="text-sm">Quantity to remove</span>
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" size="sm" className="size-8 p-0" onClick={() => setQty(q => Math.max(1, q - 1))} aria-label="Fewer"><Minus className="size-3.5" /></Button>
                <span className="w-12 text-center text-sm font-semibold tabular-nums">{qty} / {item.quantity}</span>
                <Button type="button" variant="outline" size="sm" className="size-8 p-0" onClick={() => setQty(q => Math.min(item.quantity, q + 1))} aria-label="More"><Plus className="size-3.5" /></Button>
              </div>
            </div>
          )}

          {stage !== "loading" && stage && (
            <div className={cn(
              "flex gap-2 rounded-lg border px-3 py-2 text-xs",
              started ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-300" : "bg-muted/40 text-muted-foreground"
            )}>
              <AlertTriangle className="size-3.5 shrink-0 mt-0.5" />
              <span>
                This item is <b>{STAGE_LABEL[stage]}</b>.
                {started ? " Removing it will be logged as wastage / a comp." : " The kitchen ticket will be updated."}
              </span>
            </div>
          )}

          <div className="space-y-1.5">
            <p className="text-xs font-medium">Reason</p>
            <ReasonPicker value={reason} onChange={setReason} />
          </div>
          <textarea
            value={note}
            onChange={e => setNote(e.target.value)}
            placeholder={reason === "Other" ? "Describe the reason (required)" : "Note (optional)"}
            rows={2}
            className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring/30"
          />
          {paid && <RefundPicker value={refundMethod} onChange={setRefundMethod} />}

          {blocked && (
            <div className="flex gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-400">
              <ShieldAlert className="size-3.5 shrink-0 mt-0.5" />
              Only an owner or manager can remove food the kitchen has already started.
            </div>
          )}
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Keep item</Button>
          <Button
            variant="destructive"
            disabled={busy || blocked || !reason || (reason === "Other" && !note.trim()) || stage === "loading"}
            onClick={async () => {
              setBusy(true);
              await onConfirm({ qty, reason, note, refundMethod: paid ? refundMethod : undefined });
              setBusy(false);
            }}
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : `Remove · ₹${amount.toFixed(0)}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Cancel a whole order ─────────────────────────────────────────────────────

export function CancelOrderDialog({
  open, onOpenChange, title, role, startedInKitchen, paid, total, onConfirm,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  role: string | null | undefined;
  /** Any ticket already preparing / ready / served */
  startedInKitchen: boolean;
  paid?: boolean;
  total: number;
  onConfirm: (v: { reason: string; note: string; refundMethod?: string }) => Promise<void>;
}) {
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [refundMethod, setRefundMethod] = useState("cash");
  const [busy, setBusy] = useState(false);
  const needsOverride = (startedInKitchen || paid) && !canOverride(role);

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) { setReason(""); setNote(""); } onOpenChange(o); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            Every item is voided, open kitchen tickets are cancelled{paid ? ` and ₹${total.toFixed(0)} is recorded as refunded` : " and the table is freed"}. This is logged.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <p className="text-xs font-medium">Reason</p>
            <ReasonPicker value={reason} onChange={setReason} />
          </div>
          <textarea
            value={note}
            onChange={e => setNote(e.target.value)}
            placeholder={reason === "Other" ? "Describe the reason (required)" : "Note (optional)"}
            rows={2}
            className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring/30"
          />
          {paid && <RefundPicker value={refundMethod} onChange={setRefundMethod} />}
          {needsOverride && (
            <div className="flex gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-400">
              <ShieldAlert className="size-3.5 shrink-0 mt-0.5" />
              {paid ? "Only an owner or manager can cancel a paid bill." : "The kitchen has already started on this order — only an owner or manager can cancel it."}
            </div>
          )}
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Keep order</Button>
          <Button
            variant="destructive"
            disabled={busy || needsOverride || !reason || (reason === "Other" && !note.trim())}
            onClick={async () => {
              setBusy(true);
              await onConfirm({ reason, note, refundMethod: paid ? refundMethod : undefined });
              setBusy(false);
            }}
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : paid ? "Cancel & refund" : "Cancel order"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
