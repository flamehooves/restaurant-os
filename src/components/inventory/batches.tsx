"use client";

// Batches of one ingredient (lot, quantity left, received, expiry) with Receive stock
// and Write off. Used in the Inventory row detail. Data via props; the page reloads.

import { useState } from "react";
import { toast } from "sonner";
import { Loader2, PackagePlus, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  addDays, expiryLabel, expiryState, fmtDate, isoDate, receiveStock, suggestLot, writeOffBatch, type Batch,
} from "@/lib/batches";

const fmtQty = (n: number) => Number(n.toFixed(3)).toString();

export const EXPIRY_TONE: Record<ReturnType<typeof expiryState>, string> = {
  expired: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  near: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  ok: "bg-muted text-muted-foreground",
  none: "bg-muted text-muted-foreground",
};

interface IngredientLite { id: string; name: string; unit: string; cost_per_unit: number; supplier: string | null; shelf_life_days?: number | null }

export function BatchList({ ingredient, batches, staff, onChanged }: {
  ingredient: IngredientLite; batches: Batch[]; staff: { id: string | null; name: string }; onChanged: () => void;
}) {
  const [receiving, setReceiving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function writeOff(b: Batch) {
    const expired = expiryState(b.expires_on) === "expired";
    const reason = expired ? "Expired" : "Spoilage";
    if (!confirm(`Write off ${fmtQty(b.quantity_left)} ${ingredient.unit} of ${ingredient.name} (lot ${b.lot_number})? It is taken out of stock and logged as waste (${reason}).`)) return;
    setBusyId(b.id);
    const { data, error } = await writeOffBatch(createClient(), b.id, reason, staff);
    setBusyId(null);
    if (error) { toast.error(error.message); return; }
    toast.success(`Written off, ₹${Number(data ?? 0).toFixed(0)} logged as waste`);
    onChanged();
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <p className="text-[13px] font-semibold">Batches <span className="font-normal text-muted-foreground">({batches.length})</span></p>
        <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => setReceiving(true)}>
          <PackagePlus className="size-3.5" /> Receive stock
        </Button>
      </div>
      {batches.length === 0 ? (
        <p className="text-[13px] text-muted-foreground">No stock in hand. Receive a delivery to start a batch.</p>
      ) : (
        <div className="divide-y rounded-lg border bg-background">
          {batches.map(b => {
            const state = expiryState(b.expires_on);
            return (
              <div key={b.id} className="flex items-center gap-3 px-3 py-2 text-[13px]">
                <div className="min-w-0 flex-1">
                  <p className="font-medium truncate">{b.lot_number}</p>
                  <p className="text-[12px] text-muted-foreground">Received {fmtDate(b.received_on)}{b.supplier ? `, ${b.supplier}` : ""}</p>
                </div>
                <span className="tabular-nums text-right whitespace-nowrap">
                  {fmtQty(b.quantity_left)}<span className="text-muted-foreground"> / {fmtQty(b.quantity_received)} {ingredient.unit}</span>
                </span>
                <span className={cn("px-1.5 py-0.5 rounded text-[11px] font-semibold whitespace-nowrap", EXPIRY_TONE[state])}>
                  {expiryLabel(b.expires_on)}
                </span>
                <button onClick={() => writeOff(b)} disabled={busyId === b.id}
                  className="size-7 shrink-0 inline-flex items-center justify-center rounded-md text-muted-foreground hover:text-destructive hover:bg-muted disabled:opacity-50"
                  aria-label={`Write off lot ${b.lot_number}`} title="Write off as waste">
                  {busyId === b.id ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
                </button>
              </div>
            );
          })}
        </div>
      )}
      {receiving && <ReceiveStockDialog ingredient={ingredient} onClose={() => setReceiving(false)} onSaved={() => { setReceiving(false); onChanged(); }} />}
    </div>
  );
}

function ReceiveStockDialog({ ingredient, onClose, onSaved }: { ingredient: IngredientLite; onClose: () => void; onSaved: () => void }) {
  const today = isoDate();
  const shelf = ingredient.shelf_life_days ?? null;
  const [qty, setQty] = useState("");
  const [receivedOn, setReceivedOn] = useState(today);
  const [lot, setLot] = useState(suggestLot(ingredient.name, today));
  const [lotTouched, setLotTouched] = useState(false);
  const [expiresOn, setExpiresOn] = useState(shelf !== null ? addDays(today, shelf) : "");
  const [expiryTouched, setExpiryTouched] = useState(false);
  const [cost, setCost] = useState(ingredient.cost_per_unit ? String(ingredient.cost_per_unit) : "");
  const [supplier, setSupplier] = useState(ingredient.supplier ?? "");
  const [busy, setBusy] = useState(false);

  function changeReceived(v: string) {
    setReceivedOn(v);
    if (!v) return;
    if (!lotTouched) setLot(suggestLot(ingredient.name, v));
    if (!expiryTouched && shelf !== null) setExpiresOn(addDays(v, shelf));
  }

  async function save() {
    const q = Number(qty);
    if (!(q > 0)) { toast.error("Enter the quantity received"); return; }
    setBusy(true);
    const { error } = await receiveStock(createClient(), {
      ingredientId: ingredient.id, quantity: q, lot: lot.trim(), receivedOn,
      expiresOn: expiresOn || null, costPerUnit: cost ? Number(cost) : null,
      supplier: supplier.trim() || null, notes: null,
    });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success(`${fmtQty(q)} ${ingredient.unit} of ${ingredient.name} received`);
    onSaved();
  }

  return (
    <Dialog open onOpenChange={o => { if (!o) onClose(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Receive {ingredient.name}</DialogTitle>
          <DialogDescription>
            Each delivery is its own batch with a lot number and expiry date. Sales use the batch that expires first.
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="rcv-qty">Quantity ({ingredient.unit})</Label>
            <Input id="rcv-qty" type="number" min={0} step="any" inputMode="decimal" value={qty} onChange={e => setQty(e.target.value)} autoFocus />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rcv-lot">Lot number</Label>
            <Input id="rcv-lot" value={lot} onChange={e => { setLot(e.target.value); setLotTouched(true); }} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rcv-date">Received on</Label>
            <Input id="rcv-date" type="date" value={receivedOn} max={today} onChange={e => changeReceived(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rcv-exp">Expires on</Label>
            <Input id="rcv-exp" type="date" value={expiresOn} min={receivedOn} onChange={e => { setExpiresOn(e.target.value); setExpiryTouched(true); }} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rcv-cost">Cost per {ingredient.unit} (₹)</Label>
            <Input id="rcv-cost" type="number" min={0} step="any" inputMode="decimal" value={cost} onChange={e => setCost(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rcv-sup">Supplier</Label>
            <Input id="rcv-sup" value={supplier} onChange={e => setSupplier(e.target.value)} />
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          {shelf !== null
            ? `Expiry is filled from the shelf life (${shelf} day${shelf === 1 ? "" : "s"}). Change it if the pack says otherwise.`
            : "Set a shelf life on the ingredient to fill the expiry date automatically."}
        </p>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={busy}>{busy ? <Loader2 className="size-4 animate-spin" /> : "Receive stock"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
