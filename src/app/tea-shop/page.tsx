import type { Metadata } from "next";
import { EditionPage } from "@/components/landing/edition-page";

export const metadata: Metadata = {
  title: "Restos for cafes and tea shops | Counter billing, tea master screen and stock for ₹250 a month + GST",
  description: "One-tap counter billing with tokens, a tea master screen, a TV token display and stock that counts milk, tea powder and sugar. ₹250 a month + GST.",
};

export default function TeaShopPage() {
  return <EditionPage edition="tea_shop" />;
}
