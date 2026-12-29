// Words for the two scroll stories. Same six-scene timeline (see timeline.ts);
// each edition follows one order from first tap to the owner's numbers.

import type { Edition } from "@/lib/plans";
import { at } from "./timeline";

export type { Edition };

/** Cookie that remembers the visitor's choice (set on the edition pages, read by "/") */
export const EDITION_COOKIE = "restos_edition";

export const EDITION_PATH: Record<Edition, string> = { tea_shop: "/tea-shop", restaurant: "/restaurant" };
export const EDITION_LABEL: Record<Edition, string> = { tea_shop: "Tea shop", restaurant: "Restaurant" };

export type SceneCopy = { tag: string; title: string; body: string };
export type RailStep = { scene: number; label: string; before: string; after: string; t: number };

export const COPY: Record<Edition, SceneCopy[]> = {
  tea_shop: [
    { tag: "Cafes and tea shops", title: "Run your cafe, not the chaos.", body: "Billing, a tea master screen, token display and stock for cafes, tea stalls and coffee counters. Works on the phone you already have." },
    { tag: "Counter", title: "Two teas. One tap.", body: "The cashier taps the items, takes cash or UPI, and the order gets a token number." },
    { tag: "Tea master", title: "The tea master already knows.", body: "Orders reach the station screen the moment they are billed. Make it, tap Done, hand it over." },
    { tag: "Token display", title: "Token 47, please collect.", body: "A TV by the counter shows what is being made and what is ready. Six themes to suit your shop." },
    { tag: "Stock", title: "Milk counts itself.", body: "Set a recipe once. Every sale takes milk, tea powder and sugar out of stock, and warns you before you run out." },
    { tag: "Owner", title: "Your day, at a glance.", body: "Sales, best sellers and busy hours on any phone or laptop, updated with every bill." },
  ],
  restaurant: [
    { tag: "Restaurants", title: "Run your restaurant, not the chaos.", body: "Table orders, QR menus, a kitchen display, billing and reviews for restaurants. On the phones and tablets you already have." },
    { tag: "Waiter", title: "Table 4 is ordering.", body: "The waiter takes the order on a phone, or guests scan the QR on the table and order for themselves." },
    { tag: "Kitchen", title: "The kitchen already knows.", body: "Tickets land on the kitchen display the moment they are sent. Cooks tick each dish as it is ready." },
    { tag: "Billing", title: "No bill before the food.", body: "The bill stays locked until every dish is served. Then it is one tap for cash, card or UPI, and the table is free again." },
    { tag: "Reviews", title: "Guests tell you how it went.", body: "A QR on the bill asks for a rating of the food, the service and each dish. Reply on WhatsApp in one tap." },
    { tag: "Owner", title: "Every outlet, at a glance.", body: "Sales by outlet, best sellers and franchise royalties on any laptop, updated with every bill." },
  ],
};

export const RAIL: Record<Edition, { title: string; sub: string; steps: RailStep[] }> = {
  tea_shop: {
    title: "Order 47",
    sub: "2 chai, 1 coffee",
    steps: [
      { scene: 1, label: "Billed", before: "Waiting", after: "₹65 by UPI", t: at(1, 0.65) },
      { scene: 2, label: "Tea master", before: "Queued", after: "Handed over", t: at(2, 0.7) },
      { scene: 3, label: "Token display", before: "Preparing", after: "Ready", t: at(3, 0.28) },
      { scene: 4, label: "Stock", before: "Recipe set", after: "Milk 240 ml out", t: at(4, 0.2) },
      { scene: 5, label: "Sales", before: "Not yet", after: "Counted", t: at(5, 0.3) },
    ],
  },
  restaurant: {
    title: "Table 4",
    sub: "3 guests, 5 dishes",
    steps: [
      { scene: 1, label: "Ordered", before: "Waiting", after: "Sent, ₹670", t: at(1, 0.65) },
      { scene: 2, label: "Kitchen", before: "Queued", after: "All dishes ready", t: at(2, 0.72) },
      { scene: 3, label: "Bill", before: "Locked", after: "₹704 by UPI", t: at(3, 0.5) },
      { scene: 4, label: "Review", before: "Not yet", after: "5 stars", t: at(4, 0.55) },
      { scene: 5, label: "Sales", before: "Not yet", after: "Counted", t: at(5, 0.3) },
    ],
  },
};

/** The paper ticket that flies from the first phone to the tablet */
export const TICKET: Record<Edition, { label: string; number: string; lines: string[] }> = {
  tea_shop: { label: "Token", number: "47", lines: ["2 × Masala Chai", "1 × Filter Coffee"] },
  restaurant: { label: "Table", number: "4", lines: ["1 × Paneer Tikka", "3 × Butter Naan", "1 × Dal Makhani"] },
};

/** Short facts under the hero buttons */
export const HERO_POINTS: Record<Edition, string[]> = {
  tea_shop: ["Free up to 250 items a month", "Cash and UPI", "Runs on any phone"],
  restaurant: ["QR table ordering", "Kitchen display", "Replies on WhatsApp"],
};

/** The photo behind the hero phone */
export const HERO_PHOTO: Record<Edition, { src: string; alt: string }> = {
  tea_shop: { src: "/landing/chai.webp", alt: "Masala chai being poured into a glass" },
  restaurant: { src: "/landing/paneer-butter-masala.webp", alt: "A bowl of paneer butter masala" },
};

/** Cards that float beside the hero phone, each from a real Restos screen */
export type Callout = { kind: "ready" | "paid" | "low" | "review"; source: string; title: string; body: string };
export const CALLOUTS: Record<Edition, Callout[]> = {
  tea_shop: [
    { kind: "paid", source: "Counter", title: "₹65 received by UPI", body: "Token 47, 2 Masala Chai and 1 Filter Coffee" },
    { kind: "ready", source: "Token display", title: "Token 47 is ready", body: "Shown on the TV for pickup" },
    { kind: "low", source: "Stock", title: "Milk is running low", body: "2.6 L left. Reorder below 5 L" },
  ],
  restaurant: [
    { kind: "ready", source: "Kitchen display", title: "Table 4, all dishes ready", body: "Paneer Tikka, Butter Naan, Dal Makhani" },
    { kind: "review", source: "Reviews", title: "New 5 star review", body: "Table 4 rated the food, service and each dish" },
    { kind: "low", source: "Dashboard", title: "Tomatoes are running low", body: "1.8 kg left. Reorder below 4 kg" },
  ],
};
