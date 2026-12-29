import type { Metadata } from "next";
import { EditionPage } from "@/components/landing/edition-page";

export const metadata: Metadata = {
  title: "Restos for cafes and tea shops | Counter billing, tea master screen and stock. Free up to 250 items a month",
  description: "One-tap counter billing with tokens, a tea master screen, a TV token display and stock that counts milk, tea powder and sugar. Free for up to 250 items a month, or ₹250 a month + GST for unlimited sales.",
};

export default function TeaShopPage() {
  return <EditionPage edition="tea_shop" />;
}
