import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, UtensilsCrossed } from "lucide-react";
import { Story } from "@/components/landing/story";
import { Editions } from "@/components/landing/editions";
import { RestaurantBento } from "@/components/landing/restaurant-bento";
import { Reveal } from "@/components/landing/reveal";

export const metadata: Metadata = {
  title: "Restos | Billing, kitchen screens and stock for tea shops and restaurants",
  description: "One-tap counter billing, tea master and kitchen screens, a TV token display and stock that counts itself. Tea Shop edition from ₹250 a month.",
};

function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <span className="size-7 rounded-lg bg-foreground flex items-center justify-center">
        <UtensilsCrossed className="size-3.5 text-background" />
      </span>
      <span className="font-semibold tracking-tight">Restos</span>
    </span>
  );
}

export default function LandingPage() {
  return (
    <div className="bg-background text-foreground">
      <header className="fixed inset-x-0 top-0 z-30 h-16 bg-background/75 backdrop-blur-md border-b border-border/60">
        <nav className="mx-auto max-w-7xl h-full px-5 sm:px-8 flex items-center gap-6">
          <Link href="/" aria-label="Restos home"><Logo /></Link>
          <div className="hidden md:flex items-center gap-6 text-sm text-muted-foreground">
            <a href="#how" className="hover:text-foreground">How it works</a>
            <a href="#pricing" className="hover:text-foreground">Pricing</a>
          </div>
          <div className="ml-auto flex items-center gap-4">
            <Link href="/login" className="text-sm text-muted-foreground hover:text-foreground whitespace-nowrap">Sign in</Link>
            <Link href="/login" className="press-squash h-9 px-4 rounded-full bg-foreground text-background text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap hover:opacity-90">
              Get started <ArrowRight className="size-3.5" />
            </Link>
          </div>
        </nav>
      </header>

      <main>
        <Story />
        <Editions />
        <RestaurantBento />

        <section className="mx-auto max-w-7xl px-5 sm:px-8 pb-24 sm:pb-32">
          <Reveal className="rounded-[2rem] bg-muted/60 px-6 py-16 sm:py-24 text-center">
            <h2 className="text-4xl sm:text-6xl font-bold tracking-tighter">Open your counter today.</h2>
            <p className="mt-4 text-lg text-muted-foreground">Set up your menu in minutes. Use it on any phone, tablet or laptop.</p>
            <Link href="/login" className="press-squash mt-8 h-12 px-7 rounded-full bg-foreground text-background font-semibold inline-flex items-center gap-2 whitespace-nowrap hover:opacity-90">
              Get started <ArrowRight className="size-4" />
            </Link>
          </Reveal>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 py-8 flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
          <Logo />
          <span className="ml-auto">© 2026 Restos</span>
          <Link href="/login" className="hover:text-foreground">Sign in</Link>
        </div>
      </footer>
    </div>
  );
}
