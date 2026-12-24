// Shared helpers for "how many portions can we make from current stock".
// Mirrors the logic used on the Inventory and Recipes pages.

export function toBaseUnit(amount: number, unit: string): number {
  if (unit === "kg") return amount * 1000;
  if (unit === "litres") return amount * 1000;
  return amount;
}

export interface PortionIngredient {
  quantity_per_portion: number;
  unit: string;
  ingredients: { name: string; current_stock: number; unit: string } | null;
}

/** Max whole portions makeable, plus the ingredient that runs out first. */
export function portionsFromStock(rows: PortionIngredient[]): { portions: number; limitedBy: string | null } {
  if (!rows.length) return { portions: 0, limitedBy: null };
  let min = Infinity;
  let limitedBy: string | null = null;
  for (const ri of rows) {
    const stock = toBaseUnit(ri.ingredients?.current_stock ?? 0, ri.ingredients?.unit ?? ri.unit);
    const qty = toBaseUnit(ri.quantity_per_portion, ri.unit);
    const ratio = qty > 0 ? stock / qty : Infinity;
    if (ratio < min) { min = ratio; limitedBy = ri.ingredients?.name ?? null; }
  }
  return { portions: isFinite(min) ? Math.max(0, Math.floor(min)) : 0, limitedBy };
}
