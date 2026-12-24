import type { Metadata } from "next";
import { OrderStatusScreen } from "@/components/display/order-status-screen";

export const metadata: Metadata = {
  title: "Order status — Restos",
};

/** TV at the counter: every order's bill/token number moving Received → Preparing → Ready. Read-only. */
export default function DisplayPage() {
  return <OrderStatusScreen />;
}
