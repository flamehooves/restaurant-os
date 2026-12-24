"use client";

import { useEffect, useState } from "react";
import { Topbar } from "@/components/layout/topbar";
import { useOrg } from "@/contexts/org-context";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import {
  ShoppingCart, Clock, ArrowRight, Users, BookOpen,
  ChefHat, Store, TrendingUp, AlertTriangle,
} from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";
import { useSkeletonHandoff } from "@/components/ui/skeleton-handoff";
import { SellableItemsCard } from "@/components/dashboard/sellable-items-card";
import { ServiceQueueCard } from "@/components/dashboard/service-queue-card";
import { OwnerInsights } from "@/components/dashboard/owner-insights";

interface RecentOrder {
  id: string; order_number: string; table_number: string | null;
  type: string; source: string; total: number; status: string;
  payment_method: string | null; created_at: string;
}

interface KitchenStat {
  new: number; preparing: number; ready: number;
}

interface Stats {
  todayRevenue: number;
  todayOrders: number;
  totalCustomers: number;
  menuItems: number;
}

interface ExpiryAlerts {
  expired: number;
  in3Days: number;
  in5Days: number;
}

function StatCard({ label, value, sub, color, icon: Icon, href, loading }: {
  label: string; value: string | number; sub?: string;
  color?: string; icon?: React.ElementType; href?: string; loading?: boolean;
}) {
  const phase = useSkeletonHandoff(!!loading);
  const inner = (
    <div className="border rounded-xl p-5 bg-card h-full flex flex-col">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs text-muted-foreground font-medium">{label}</span>
        {Icon && <Icon className="size-4 text-muted-foreground" />}
      </div>
      {phase === "content" ? (
        <div className="handoff-in flex-1 flex flex-col">
          <div className={cn("text-2xl font-bold tracking-tight flex-1", color)}>{value}</div>
          {sub && <div className="text-xs text-muted-foreground mt-1">{sub}</div>}
        </div>
      ) : (
        <div className="flex-1 flex flex-col gap-2" aria-busy="true">
          {phase === "skeleton" && <><Skeleton className="h-7 w-24" /><Skeleton className="h-3.5 w-32" /></>}
        </div>
      )}
    </div>
  );
  return href ? <Link href={href} className="block hover:opacity-90 transition-opacity">{inner}</Link> : inner;
}

export default function DashboardPage() {
  const { outletId, orgId } = useOrg();
  const [stats, setStats]           = useState<Stats>({ todayRevenue: 0, todayOrders: 0, totalCustomers: 0, menuItems: 0 });
  const [kitchen, setKitchen]       = useState<KitchenStat>({ new: 0, preparing: 0, ready: 0 });
  const [recentOrders, setRecentOrders] = useState<RecentOrder[]>([]);
  const [expiry, setExpiry]         = useState<ExpiryAlerts>({ expired: 0, in3Days: 0, in5Days: 0 });
  const [loading, setLoading]       = useState(true);

  useEffect(() => {
    const sb = createClient();

    async function load() {
      const today = new Date(); today.setHours(0, 0, 0, 0);

      const [
        { data: todayOrdersData },
        { count: customersCount },
        { count: menuCount },
        { data: kitchenData },
        { data: recentData },
        { data: ingredientsData },
      ] = await Promise.all([
        sb.from("orders")
          .select("total, payment_status")
          .eq("outlet_id", outletId)
          .gte("created_at", today.toISOString())
          .neq("status", "draft"),
        sb.from("customers")
          .select("*", { count: "exact", head: true })
          .eq("organization_id", orgId),
        sb.from("menu_items")
          .select("*", { count: "exact", head: true })
          .eq("organization_id", orgId),
        sb.from("kitchen_orders")
          .select("status")
          .eq("outlet_id", outletId)
          .in("status", ["new", "preparing", "ready"]),
        sb.from("orders")
          .select("id, order_number, table_number, type, source, total, status, payment_method, created_at")
          .eq("outlet_id", outletId)
          .neq("status", "draft")
          .order("created_at", { ascending: false })
          .limit(8),
        sb.from("ingredients")
          .select("expiry_date")
          .eq("outlet_id", outletId)
          .not("expiry_date", "is", null),
      ]);

      const paidOrders = (todayOrdersData ?? []).filter(o => o.payment_status === "paid");
      const todayRevenue = paidOrders.reduce((s, o) => s + Number(o.total ?? 0), 0);

      setStats({
        todayRevenue,
        todayOrders: (todayOrdersData ?? []).length,
        totalCustomers: customersCount ?? 0,
        menuItems: menuCount ?? 0,
      });

      const ko = kitchenData ?? [];
      setKitchen({
        new:       ko.filter(o => o.status === "new").length,
        preparing: ko.filter(o => o.status === "preparing").length,
        ready:     ko.filter(o => o.status === "ready").length,
      });

      setRecentOrders((recentData ?? []) as RecentOrder[]);

      const todayMs = new Date().setHours(0, 0, 0, 0);
      const expiryAlerts: ExpiryAlerts = { expired: 0, in3Days: 0, in5Days: 0 };
      for (const row of (ingredientsData ?? [])) {
        if (!row.expiry_date) continue;
        const expMs = new Date(row.expiry_date).setHours(0, 0, 0, 0);
        const diffDays = Math.ceil((expMs - todayMs) / 86400000);
        if (diffDays < 0) expiryAlerts.expired++;
        else if (diffDays <= 3) expiryAlerts.in3Days++;
        else if (diffDays <= 5) expiryAlerts.in5Days++;
      }
      setExpiry(expiryAlerts);

      setLoading(false);
    }

    load();

    // Realtime: refresh kitchen counts on any change
    const channel = sb.channel("dashboard-kitchen")
      .on("postgres_changes", { event: "*", schema: "public", table: "kitchen_orders", filter: `outlet_id=eq.${outletId}` }, load)
      .subscribe();

    return () => { sb.removeChannel(channel); };
  }, [outletId, orgId]);

  const activeKitchen = kitchen.new + kitchen.preparing + kitchen.ready;

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <Topbar title="Dashboard" subtitle={format(new Date(), "EEEE, MMMM d, yyyy")} />

      <div className="flex-1 overflow-y-auto p-6 space-y-6">

        {/* Kitchen live banner */}
        {activeKitchen > 0 && (
          <Link href="/kitchen" className="flex items-start gap-3 bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/50 rounded-xl p-4 hover:opacity-90 transition-opacity">
            <ChefHat className="size-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="text-sm font-medium text-blue-700 dark:text-blue-400">
                {activeKitchen} active kitchen order{activeKitchen > 1 ? "s" : ""}
              </p>
              <p className="text-xs text-blue-600/70 dark:text-blue-500/70 mt-0.5">
                {kitchen.new} new · {kitchen.preparing} preparing · {kitchen.ready} ready to serve
              </p>
            </div>
            <span className="text-xs text-blue-600 dark:text-blue-400 font-medium shrink-0">View →</span>
          </Link>
        )}

        {/* Inventory expiry alert banner */}
        {(expiry.expired > 0 || expiry.in3Days > 0 || expiry.in5Days > 0) && (
          <Link href="/inventory" className={cn(
            "flex items-start gap-3 rounded-xl p-4 border hover:opacity-90 transition-opacity",
            expiry.expired > 0
              ? "bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-900/50"
              : "bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/50"
          )}>
            <AlertTriangle className={cn(
              "size-4 shrink-0 mt-0.5",
              expiry.expired > 0 ? "text-red-600 dark:text-red-400" : "text-amber-600 dark:text-amber-400"
            )} />
            <div className="flex-1">
              <p className={cn(
                "text-sm font-medium",
                expiry.expired > 0 ? "text-red-700 dark:text-red-400" : "text-amber-700 dark:text-amber-400"
              )}>
                Inventory expiry alert
              </p>
              <p className={cn(
                "text-xs mt-0.5",
                expiry.expired > 0 ? "text-red-600/70 dark:text-red-500/70" : "text-amber-600/70 dark:text-amber-500/70"
              )}>
                {[
                  expiry.expired > 0 && `${expiry.expired} expired`,
                  expiry.in3Days > 0 && `${expiry.in3Days} expiring within 3 days`,
                  expiry.in5Days > 0 && `${expiry.in5Days} expiring within 5 days`,
                ].filter(Boolean).join(" · ")}
              </p>
            </div>
            <span className={cn(
              "text-xs font-medium shrink-0",
              expiry.expired > 0 ? "text-red-600 dark:text-red-400" : "text-amber-600 dark:text-amber-400"
            )}>View →</span>
          </Link>
        )}

        {/* Stat cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Today's Revenue"
            loading={loading}
            value={loading ? "—" : `₹${stats.todayRevenue.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`}
            sub={`${stats.todayOrders} orders today`}
            color="text-emerald-600 dark:text-emerald-400"
            icon={TrendingUp}
          />
          <StatCard
            label="Active Kitchen Orders"
            loading={loading}
            value={loading ? "—" : activeKitchen}
            sub={activeKitchen === 0 ? "All clear" : `${kitchen.ready} ready to serve`}
            color={activeKitchen > 0 ? "text-blue-600 dark:text-blue-400" : undefined}
            icon={ChefHat}
            href="/kitchen"
          />
          <StatCard
            label="Customers"
            loading={loading}
            value={loading ? "—" : stats.totalCustomers}
            sub="Registered in CRM"
            icon={Users}
            href="/customers"
          />
          <StatCard
            label="Menu Items"
            loading={loading}
            value={loading ? "—" : stats.menuItems}
            sub="Across all categories"
            icon={BookOpen}
            href="/menu"
          />
        </div>

        {/* Owner insights: tables, channels, revenue, hourly, top items, payments */}
        <ServiceQueueCard outletId={outletId} />
        <OwnerInsights outletId={outletId} />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Recent orders */}
          <div className="lg:col-span-2 border rounded-xl bg-card overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b">
              <div className="flex items-center gap-2">
                <ShoppingCart className="size-4 text-muted-foreground" />
                <h3 className="text-sm font-semibold">Recent Orders</h3>
              </div>
              <Link href="/orders">
                <Button variant="outline" size="sm" className="h-7 text-xs gap-1.5">
                  View all <ArrowRight className="size-3" />
                </Button>
              </Link>
            </div>
            {loading ? (
              <div className="divide-y">
                {Array.from({ length: 5 }, (_, i) => (
                  <div key={i} className="flex items-center gap-4 px-5 py-3.5">
                    <div className="flex-1 space-y-1.5"><Skeleton className="h-3.5 w-40" /><Skeleton className="h-3 w-24" /></div>
                    <div className="space-y-1.5 flex flex-col items-end"><Skeleton className="h-3.5 w-14" /><Skeleton className="h-3 w-10" /></div>
                  </div>
                ))}
              </div>
            ) : recentOrders.length === 0 ? (
              <div className="py-14 text-center text-sm text-muted-foreground">
                <Clock className="size-8 mx-auto mb-2 opacity-30" />
                No orders yet — open the POS to start taking orders.
              </div>
            ) : (
              <div className="divide-y">
                {recentOrders.map(order => (
                  <div key={order.id} className="flex items-center gap-4 px-5 py-3.5">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-medium">{order.order_number}</span>
                        {order.table_number && <span className="text-xs text-muted-foreground">· {order.table_number}</span>}
                        <Badge variant={order.source === "qr" ? "secondary" : "outline"} className="text-[12px] h-4 px-1.5">
                          {order.source === "qr" ? "QR" : "POS"}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {format(new Date(order.created_at), "h:mm a")} · {order.payment_method ?? "—"}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-semibold tabular-nums">₹{Number(order.total ?? 0).toLocaleString("en-IN")}</p>
                      <p className={cn("text-[12px]",
                        order.status === "completed" ? "text-emerald-600 dark:text-emerald-400" :
                        order.status === "in_progress" ? "text-blue-600 dark:text-blue-400" :
                        "text-muted-foreground"
                      )}>{order.status.replace("_", " ")}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-6">
          {/* Quick links */}
          <div className="border rounded-xl p-5 bg-card">
            <h3 className="text-sm font-semibold mb-4">Quick Actions</h3>
            <div className="space-y-2">
              {[
                { label: "Open POS",           sub: "Manage walk-in orders",        href: "/pos",      icon: ShoppingCart },
                { label: "Kitchen Display",    sub: "Live order queue",             href: "/kitchen",  icon: ChefHat },
                { label: "Table QR Codes",     sub: "Generate & print QR codes",    href: "/tables",   icon: Store },
                { label: "Menu Management",    sub: "Add & edit dishes",            href: "/menu",     icon: BookOpen },
                { label: "Customer CRM",       sub: "Loyalty & customer history",   href: "/customers",icon: Users },
              ].map(item => {
                const Icon = item.icon;
                return (
                  <Link key={item.href} href={item.href}
                    className="flex items-center gap-3 p-3 rounded-lg hover:bg-muted/50 transition-colors">
                    <div className="size-7 rounded-md bg-foreground/10 flex items-center justify-center shrink-0">
                      <Icon className="size-3.5 text-foreground" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium">{item.label}</p>
                      <p className="text-[12px] text-muted-foreground">{item.sub}</p>
                    </div>
                    <ArrowRight className="size-3 text-muted-foreground shrink-0" />
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Items left to sell — stock-based portions vs sales */}
          <SellableItemsCard orgId={orgId} outletId={outletId} />
          </div>
        </div>
      </div>
    </div>
  );
}
