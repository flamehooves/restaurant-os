import type { Metadata } from "next";
import { EditionPage } from "@/components/landing/edition-page";

export const metadata: Metadata = {
  title: "Restos for restaurants | Table orders, kitchen display, billing and reviews",
  description: "Waiter and QR table ordering, a kitchen display, billing that waits for the food, guest reviews and every outlet on one dashboard.",
};

export default function RestaurantPage() {
  return <EditionPage edition="restaurant" />;
}
