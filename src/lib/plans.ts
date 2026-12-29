// Editions, plans & limits. Change prices / limits here: every screen reads from this file.
//
// Edition = how the app behaves (organizations.business_type: tea counter vs tables & kitchen).
// Plan    = what is paid (organizations.plan): the Tea Shop edition has a Free and a paid plan.

export type Edition = "restaurant" | "tea_shop";
export type PlanId = "tea_free" | "tea_shop" | "resto_free" | "restaurant";

export interface PlanLimits {
  outlets: number;
  /** Staff logins including the owner */
  staff: number;
  menuItems: number;
  ingredients: number;
  /** Dine-in tables with QR codes (0 = the edition has no tables) */
  tables: number;
  /** Items sold per calendar month (a cup of tea counts as one); null = no limit */
  monthlyItems: number | null;
}

export interface Plan {
  id: PlanId;
  edition: Edition;
  name: string;
  /** ₹ per month for the whole business; 0 = free; null = charged per user instead */
  pricePerMonth: number | null;
  /** ₹ per staff login per month (owner included) */
  pricePerUser?: number;
  tagline: string;
  limits: PlanLimits | null;
  includes: string[];
  excludes?: string[];
}

const TEA_FEATURES = [
  "One-tap counter billing (Cash / UPI) with token numbers",
  "Tea master & dosa station screens",
  "TV token display",
  "Simple recipes (e.g. 1 tea = 120 ml milk + 4 g tea powder)",
  "Stock for milk, tea and coffee powder, sugar and batter, taken out on every sale",
  "Order history & today's sales",
];
const TEA_EXCLUDES = ["Tables & QR ordering", "Kitchen display & servers", "Franchise, marketing, reviews", "Suppliers & reports", "Multiple outlets"];

export const PLANS: Record<PlanId, Plan> = {
  tea_free: {
    id: "tea_free",
    edition: "tea_shop",
    name: "Tea Shop Free",
    pricePerMonth: 0,
    tagline: "For a small stall getting started",
    limits: { outlets: 1, staff: 2, menuItems: 15, ingredients: 10, tables: 0, monthlyItems: 250 },
    includes: TEA_FEATURES,
    excludes: TEA_EXCLUDES,
  },
  tea_shop: {
    id: "tea_shop",
    edition: "tea_shop",
    name: "Tea Shop",
    pricePerMonth: 250,
    tagline: "For tea stalls, coffee counters and tiffin shops",
    limits: { outlets: 1, staff: 3, menuItems: 40, ingredients: 25, tables: 0, monthlyItems: null },
    includes: TEA_FEATURES,
    excludes: TEA_EXCLUDES,
  },
  resto_free: {
    id: "resto_free",
    edition: "restaurant",
    name: "Restaurant Free",
    pricePerMonth: 0,
    tagline: "For a small restaurant trying Restos",
    limits: { outlets: 1, staff: 2, menuItems: 30, ingredients: 20, tables: 6, monthlyItems: 500 },
    includes: ["POS, kitchen display and Take Orders for servers", "Tables with QR ordering and loyalty points", "Inventory, recipes and waste log", "Reviews, customers and reports"],
    excludes: ["Multiple outlets", "More than 6 tables or 2 staff logins"],
  },
  restaurant: {
    id: "restaurant",
    edition: "restaurant",
    name: "Restaurant",
    pricePerMonth: null,
    pricePerUser: 400,
    tagline: "Everything: tables, kitchen, servers, franchise and more",
    limits: null,
    includes: ["All modules", "Unlimited outlets, menu items, stock items and sales", "Pay for each staff login, owner included"],
  },
};

/** The plan an organization is on, from its business_type and plan columns */
export function planIdFor(businessType: Edition, plan: string | null | undefined): PlanId {
  if (businessType === "restaurant") return plan === "resto_free" ? "resto_free" : "restaurant";
  return plan === "tea_free" ? "tea_free" : "tea_shop";
}

export function getPlan(id: PlanId): Plan {
  return PLANS[id] ?? PLANS.restaurant;
}

/** Monthly price before GST; per-user plans need the number of staff logins */
export function monthlyPrice(plan: Plan, users: number): number {
  if (plan.pricePerUser != null) return plan.pricePerUser * Math.max(1, users);
  return plan.pricePerMonth ?? 0;
}

/** "Free", "₹250 a month + GST" or "₹400 per user a month + GST" */
export function priceLabel(plan: Plan): string {
  if (plan.pricePerUser != null) return `₹${plan.pricePerUser} per user a month + GST`;
  if (!plan.pricePerMonth) return "Free";
  return `₹${plan.pricePerMonth} a month + GST`;
}

type CountKey = Exclude<keyof PlanLimits, "monthlyItems">;

/** null = allowed; otherwise a message explaining the limit */
export function limitMessage(planId: PlanId, key: CountKey, current: number): string | null {
  const plan = getPlan(planId);
  const limits = plan.limits;
  if (!limits || current < limits[key]) return null;
  const what: Record<CountKey, string> = {
    outlets: "outlet", staff: "staff logins", menuItems: "menu items", ingredients: "stock items", tables: "tables",
  };
  const next = planId === "tea_free" ? `the Tea Shop plan (${priceLabel(PLANS.tea_shop)})`
    : planId === "resto_free" ? `the Restaurant plan (${priceLabel(PLANS.restaurant)})` : "the Restaurant edition";
  return `${plan.name} includes ${limits[key]} ${what[key]}. Move to ${next} in Settings for more.`;
}

/** For the monthly sales cap: null = allowed, otherwise the message to show */
export function monthlyItemsMessage(planId: PlanId, soldThisMonth: number, adding: number): string | null {
  const cap = getPlan(planId).limits?.monthlyItems;
  if (cap == null || soldThisMonth + adding <= cap) return null;
  const left = Math.max(0, cap - soldThisMonth);
  const up = planId === "resto_free" ? `the Restaurant plan (${priceLabel(PLANS.restaurant)})` : `the Tea Shop plan (${priceLabel(PLANS.tea_shop)})`;
  return `${getPlan(planId).name} covers ${cap} items a month and ${left === 0 ? "this month's are used up" : `only ${left} are left this month`}. Move to ${up} in Settings for unlimited sales.`;
}
