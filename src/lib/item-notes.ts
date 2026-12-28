// Special requests on an order line ("Less sugar", "No tomato"), kept in
// order_items.notes and kitchen_order_items.notes, shown on the kitchen and tea
// master screens and printed on the bill.
//
// Cart rule: lines are keyed by their own id, not the menu item. Tapping an item adds
// to the line for that item that has no note; a line with a note stays separate, so
// "2 Masala Chai" and "1 Masala Chai, less sugar" are two lines.

export const QUICK_NOTES = {
  drinks: ["Less sugar", "No sugar", "Extra sugar", "Strong", "Light", "Less milk", "Extra hot", "Parcel"],
  food: ["Less spicy", "Extra spicy", "No onion", "No garlic", "No tomato", "Jain", "Less oil", "Parcel"],
} as const;

/** Clean up what was typed: trim, collapse spaces, max 120 characters */
export function cleanNote(note: string | null | undefined): string {
  return (note ?? "").replace(/\s+/g, " ").trim().slice(0, 120);
}

/** Notes are a comma separated list; toggle one chip in or out */
export function toggleChip(note: string, chip: string): string {
  const parts = note.split(",").map(p => p.trim()).filter(Boolean);
  const i = parts.findIndex(p => p.toLowerCase() === chip.toLowerCase());
  if (i >= 0) parts.splice(i, 1); else parts.push(chip);
  return parts.join(", ");
}

export function hasChip(note: string, chip: string): boolean {
  return note.split(",").some(p => p.trim().toLowerCase() === chip.toLowerCase());
}

export interface NoteLine {
  id: string;
  menuItemId: string;
  quantity: number;
  unitPrice: number;
  total: number;
  notes?: string;
}

let seq = 0;
export const lineId = () => `ln-${Date.now().toString(36)}-${(seq++).toString(36)}`;

/** Add one of an item: to its plain (no note) line, else a new line */
export function addOne<T extends NoteLine>(lines: T[], make: () => T, menuItemId: string): T[] {
  const plain = lines.find(l => l.menuItemId === menuItemId && !l.notes);
  if (plain) return lines.map(l => l === plain ? { ...l, quantity: l.quantity + 1, total: (l.quantity + 1) * l.unitPrice } : l);
  return [...lines, make()];
}

/** Change a line's quantity by delta; at 0 the line goes */
export function changeQty<T extends NoteLine>(lines: T[], id: string, delta: number): T[] {
  return lines.flatMap(l => {
    if (l.id !== id) return [l];
    const q = l.quantity + delta;
    return q <= 0 ? [] : [{ ...l, quantity: q, total: q * l.unitPrice }];
  });
}

/**
 * Set the note on a line. `justOne` with quantity > 1 splits one off with the note.
 * Lines of the same item that end up with the same note are merged.
 */
export function setNote<T extends NoteLine>(lines: T[], id: string, rawNote: string, justOne: boolean): T[] {
  const note = cleanNote(rawNote) || undefined;
  const src = lines.find(l => l.id === id);
  if (!src) return lines;
  let next: T[];
  if (justOne && src.quantity > 1) {
    next = lines.map(l => l.id === id ? { ...l, quantity: l.quantity - 1, total: (l.quantity - 1) * l.unitPrice } : l);
    next.push({ ...src, id: lineId(), quantity: 1, total: src.unitPrice, notes: note });
  } else {
    next = lines.map(l => l.id === id ? { ...l, notes: note } : l);
  }
  // merge same item + same note
  const out: T[] = [];
  for (const l of next) {
    const twin = out.find(o => o.menuItemId === l.menuItemId && (o.notes ?? "") === (l.notes ?? ""));
    if (twin) { twin.quantity += l.quantity; twin.total = twin.quantity * twin.unitPrice; }
    else out.push({ ...l });
  }
  return out;
}

/** How many of a menu item are in the cart across all its lines */
export const qtyOf = (lines: NoteLine[], menuItemId: string) =>
  lines.reduce((n, l) => n + (l.menuItemId === menuItemId ? l.quantity : 0), 0);

/** Which quick chips to offer: drinks (sugar, milk) or food (spice, onion) */
export const noteKindFor = (categoryName: string | null | undefined): keyof typeof QUICK_NOTES =>
  /beverage|drink|tea|chai|coffee|juice|shake|lassi|soda/i.test(categoryName ?? "") ? "drinks" : "food";
