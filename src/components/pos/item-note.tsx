"use client";

// "Add note" for one cart line: quick chips plus free text, and when the line has
// more than one, whether the note is for all of them or just one (which splits it).

import { useState } from "react";
import { MessageSquarePlus, MessageSquareText } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { QUICK_NOTES, cleanNote, hasChip, toggleChip } from "@/lib/item-notes";

export type NoteKind = keyof typeof QUICK_NOTES;

/** Small button on a cart line: "Note" or the note itself */
export function NoteButton({ note, onClick, className }: { note?: string; onClick: () => void; className?: string }) {
  return (
    <button type="button" onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1 max-w-full text-left text-[11px] leading-tight rounded px-1 -mx-1 py-0.5 transition-colors",
        note ? "text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-900/20" : "text-muted-foreground hover:text-foreground hover:bg-muted",
        className,
      )}
      aria-label={note ? `Edit note: ${note}` : "Add a note for the kitchen"}>
      {note ? <MessageSquareText className="size-3 shrink-0" /> : <MessageSquarePlus className="size-3 shrink-0" />}
      <span className={cn(note && "italic", "truncate")}>{note || "Add note"}</span>
    </button>
  );
}

export function NoteDialog({ itemName, quantity, initial, kind, onSave, onClose }: {
  itemName: string; quantity: number; initial?: string; kind: NoteKind;
  onSave: (note: string, justOne: boolean) => void; onClose: () => void;
}) {
  const [note, setNote] = useState(initial ?? "");
  const [justOne, setJustOne] = useState(false);
  const chips = QUICK_NOTES[kind];

  return (
    <Dialog open onOpenChange={o => { if (!o) onClose(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Note for {itemName}</DialogTitle>
          <DialogDescription>Goes to the kitchen with the order and prints on the bill.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap gap-1.5">
          {chips.map(c => {
            const on = hasChip(note, c);
            return (
              <button key={c} type="button" onClick={() => setNote(n => toggleChip(n, c))} aria-pressed={on}
                className={cn("press-squash h-8 px-3 rounded-full border text-xs font-medium transition-colors",
                  on ? "bg-foreground text-background border-foreground" : "hover:bg-muted")}>
                {c}
              </button>
            );
          })}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="item-note">Note</Label>
          <Input id="item-note" value={note} maxLength={120} autoFocus
            onChange={e => setNote(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); onSave(cleanNote(note), justOne); } }}
            placeholder="e.g. no coriander, sauce on the side" />
        </div>
        {quantity > 1 && (
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1 text-xs font-medium" role="radiogroup" aria-label="Which ones">
            {[{ v: false, l: `All ${quantity}` }, { v: true, l: "Just 1 of them" }].map(o => (
              <button key={o.l} type="button" role="radio" aria-checked={justOne === o.v} onClick={() => setJustOne(o.v)}
                className={cn("h-8 rounded-md transition-colors", justOne === o.v ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground")}>
                {o.l}
              </button>
            ))}
          </div>
        )}
        <DialogFooter className="gap-2 sm:gap-2">
          {initial && <Button variant="ghost" className="sm:mr-auto" onClick={() => onSave("", false)}>Remove note</Button>}
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={() => onSave(cleanNote(note), justOne)}>Save note</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
