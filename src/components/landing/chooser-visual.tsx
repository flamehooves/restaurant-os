"use client";

// Still frames of the two stories for the chooser: the tea counter mid-order and
// the kitchen display with Table 4 cooking.
import { useMotionValue } from "motion/react";
import { Phone, Tablet } from "./devices";
import { CounterScreen } from "./screens";
import { KitchenScreen } from "./screens-restaurant";
import { at } from "./timeline";

export function TeaShopStill() {
  const p = useMotionValue(at(1, 0.6));
  return <Phone><CounterScreen p={p} /></Phone>;
}

export function RestaurantStill() {
  const p = useMotionValue(at(2, 0.55));
  return <Tablet><KitchenScreen p={p} /></Tablet>;
}
