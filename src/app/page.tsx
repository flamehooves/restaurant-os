import Link from "next/link";
import { ArrowRight, BarChart3, Package, ShoppingCart, Building2, Shield, Zap, UtensilsCrossed, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const FEATURES = [
  {
    icon: ShoppingCart,
    title: "Point of Sale",
    desc: "Fast, tablet-ready POS for dine-in, takeaway, and delivery. Split bills, apply discounts, close shifts.",
  },
  {
    icon: Package,
    title: "Inventory & Stock",
    desc: "Real-time stock tracking with FIFO deduction, batch management, expiry alerts, and aging reminders.",
  },
  {
    icon: Building2,
    title: "Franchise Management",
    desc: "Manage multiple franchises and outlets. Track fees, revenue sharing, and brand-wide menu control.",
  },
  {
    icon: BarChart3,
    title: "Reports & Analytics",
    desc: "Daily summaries, outlet comparisons, item profitability, wastage reports, and tax breakdowns.",
  },
  {
    icon: Shield,
    title: "Role-Based Access",
    desc: "Granular permissions for owners, managers, cashiers, inventory staff, and accountants.",
  },
  {
    icon: Zap,
    title: "Smart Alerts",
    desc: "Low stock alerts, aging inventory warnings, expiry notifications, and franchise payment reminders.",
  },
];

const METRICS = [
  { value: "4 outlets", label: "Managed out of the box" },
  { value: "< 2s", label: "Average POS transaction" },
  { value: "FIFO", label: "Automatic stock deduction" },
  { value: "8 roles", label: "Access control levels" },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background">
      {/* Nav */}
      <nav className="h-14 border-b flex items-center justify-between px-6 md:px-12 sticky top-0 bg-background/80 backdrop-blur-sm z-20">
        <div className="flex items-center gap-2.5">
          <div className="size-7 rounded-lg bg-foreground flex items-center justify-center">
            <UtensilsCrossed className="size-3.5 text-background" />
          </div>
          <span className="font-semibold text-sm tracking-tight">Restos</span>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/login" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
            Sign in
          </Link>
          <Button size="sm" asChild>
            <Link href="/dashboard">Get started <ArrowRight className="size-3.5" /></Link>
          </Button>
        </div>
      </nav>

      {/* Hero */}
      <section className="pt-20 pb-16 px-6 md:px-12 text-center max-w-4xl mx-auto">
        <Badge variant="secondary" className="mb-6 text-xs">
          Restaurant OS for India · Built for serious operators
        </Badge>
        <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight text-foreground leading-tight mb-6">
          The operating system<br />
          <span className="text-muted-foreground">your restaurant deserves</span>
        </h1>
        <p className="text-base md:text-lg text-muted-foreground max-w-2xl mx-auto mb-8 leading-relaxed">
          POS, inventory, franchise management, and reporting in one platform. Built for restaurant owners who manage one outlet or fifty.
        </p>
        <div className="flex items-center justify-center gap-3 flex-wrap">
          <Button size="lg" asChild className="gap-2">
            <Link href="/dashboard">Open demo <ArrowRight className="size-4" /></Link>
          </Button>
          <Button size="lg" variant="outline" asChild>
            <Link href="/login">Sign in to your account</Link>
          </Button>
        </div>

        {/* Metrics strip */}
        <div className="mt-16 grid grid-cols-2 md:grid-cols-4 gap-6 border rounded-xl p-6 bg-muted/30">
          {METRICS.map(m => (
            <div key={m.value} className="text-center">
              <div className="text-2xl font-bold text-foreground">{m.value}</div>
              <div className="text-xs text-muted-foreground mt-1">{m.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section className="py-16 px-6 md:px-12 max-w-6xl mx-auto">
        <div className="text-center mb-12">
          <h2 className="text-2xl font-bold mb-3">Everything your operation needs</h2>
          <p className="text-muted-foreground text-sm max-w-xl mx-auto">
            From the POS screen to franchise-level reporting, all modules are connected with real-time data flow.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {FEATURES.map(f => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="border rounded-xl p-5 hover:bg-muted/30 transition-colors">
                <div className="size-9 rounded-lg bg-muted border flex items-center justify-center mb-4">
                  <Icon className="size-4 text-foreground" />
                </div>
                <h3 className="font-semibold text-sm mb-2">{f.title}</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Aging stock feature highlight */}
      <section className="py-16 px-6 md:px-12 max-w-4xl mx-auto border-t">
        <div className="grid md:grid-cols-2 gap-12 items-center">
          <div>
            <Badge variant="outline" className="mb-4 text-xs">Aging Stock Intelligence</Badge>
            <h2 className="text-2xl font-bold mb-4 tracking-tight">Stop throwing money away on expired inventory</h2>
            <p className="text-sm text-muted-foreground leading-relaxed mb-6">
              Track every batch by purchase date, expiry, and movement velocity. Automated risk scoring tells you when to discount, transfer, or dispose — before it costs you.
            </p>
            <ul className="space-y-2.5">
              {["FIFO deduction from POS sales", "Aging buckets: 0–7, 8–15, 16–30, 30+ days", "Per-item risk score (0–100)", "Recommend: discount / transfer / dispose"].map(i => (
                <li key={i} className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Check className="size-3.5 text-emerald-500 shrink-0" />
                  {i}
                </li>
              ))}
            </ul>
          </div>
          <div className="border rounded-xl p-4 bg-muted/20">
            <div className="text-xs font-medium mb-3 text-muted-foreground uppercase tracking-wide">Aging Buckets — Downtown</div>
            {[
              { label: "0–7 days", count: 3, risk: "Low", color: "bg-emerald-500" },
              { label: "8–15 days", count: 4, risk: "Medium", color: "bg-amber-500" },
              { label: "16–30 days", count: 2, risk: "High", color: "bg-orange-500" },
              { label: "30+ days", count: 1, risk: "Review", color: "bg-red-500" },
            ].map(b => (
              <div key={b.label} className="flex items-center gap-3 py-2 border-b last:border-0">
                <div className={`size-2 rounded-full shrink-0 ${b.color}`} />
                <span className="text-sm flex-1">{b.label}</span>
                <span className="text-sm font-medium tabular-nums">{b.count} batches</span>
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                  b.risk === "Low" ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400" :
                  b.risk === "Medium" ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400" :
                  b.risk === "High" ? "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400" :
                  "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
                }`}>{b.risk}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 px-6 text-center border-t">
        <h2 className="text-2xl font-bold mb-3">Ready to run a tighter operation?</h2>
        <p className="text-muted-foreground text-sm mb-6 max-w-md mx-auto">
          Explore the full platform with realistic demo data. No signup required.
        </p>
        <Button size="lg" asChild className="gap-2">
          <Link href="/dashboard">Open the demo <ArrowRight className="size-4" /></Link>
        </Button>
      </section>

      <footer className="border-t py-6 px-6 flex items-center justify-between text-xs text-muted-foreground">
        <span>Restos · Restaurant Management Platform</span>
        <span>Built with Next.js &amp; Tailwind CSS</span>
      </footer>
    </div>
  );
}
