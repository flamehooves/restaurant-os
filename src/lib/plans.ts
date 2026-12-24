// Editions & limits. Change prices / limits here — every screen reads from this file.

export type Edition = "restaurant" | "tea_shop";

export interface PlanLimits {
  outlets: number;
  /** Staff logins including the owner */
  staff: number;
  menuItems: number;
  ingredients: number;
}

export interface Plan {
  edition: Edition;
  name: string;
  /** ₹ per month; null = priced separately */
  pricePerMonth: number | null;
  tagline: string;
  limits: PlanLimits | null;
  includes: string[];
  excludes?: string[];
}

export const PLANS: Record<Edition, Plan> = {
  tea_shop: {
    edition: "tea_shop",
    name: "Tea Shop",
    pricePerMonth: 250,
    tagline: "For tea stalls, coffee counters and tiffin shops",
    limits: { outlets: 1, staff: 3, menuItems: 40, ingredients: 25 },
    includes: [
      "One-tap counter billing (Cash / UPI) with token numbers",
      "Tea master & dosa station screens",
      "TV token display",
      "Simple recipes (e.g. 1 tea = 120 ml milk + 4 g tea powder)",
      "Stock for milk, tea and coffee powder, sugar and batter, taken out on every sale",
      "Order history & today's sales",
    ],
    excludes: ["Tables & QR ordering", "Kitchen display & servers", "Franchise, marketing, reviews", "Suppliers & reports", "Multiple outlets"],
  },
  restaurant: {
    edition: "restaurant",
    name: "Restaurant",
    pricePerMonth: null,
    tagline: "Everything: tables, kitchen, servers, franchise and more",
    limits: null,
    includes: ["All modules", "Unlimited outlets, staff, menu items and stock items"],
  },
};

export function planFor(edition: Edition): Plan {
  return PLANS[edition] ?? PLANS.restaurant;
}

/** null = allowed; otherwise a message explaining the limit */
export function limitMessage(edition: Edition, key: keyof PlanLimits, current: number): string | null {
  const limits = planFor(edition).limits;
  if (!limits || current < limits[key]) return null;
  const what: Record<keyof PlanLimits, string> = {
    outlets: "outlet", staff: "staff logins", menuItems: "menu items", ingredients: "stock items",
  };
  return `The ${planFor(edition).name} plan includes ${limits[key]} ${what[key]}. Switch to the Restaurant edition for more.`;
}
