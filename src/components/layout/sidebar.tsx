"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";
import {
  LayoutDashboard, ShoppingCart, Package, BookOpen, BarChart3,
  Truck, Building2, Users, Settings, ChevronDown,
  Store, UtensilsCrossed,
  ChefHat, Star, Megaphone, ClipboardList, Trash2, MessageSquareHeart,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useOrg } from "@/contexts/org-context";
import { ROLE_LABELS, ROLE_COLORS, type Permission } from "@/hooks/use-role";
import { getOutlets } from "@/lib/crud";
import Image from "next/image";

interface NavItem {
  label: string;
  href: string;
  icon: React.ElementType;
  badge?: string;
  permission: Permission;
}

interface NavGroup {
  section: string;
  items: NavItem[];
}

const NAV: NavGroup[] = [
  {
    section: "Workspace",
    items: [
      { label: "Dashboard",      href: "/dashboard", icon: LayoutDashboard, permission: "dashboard" },
      { label: "POS",            href: "/pos",       icon: ShoppingCart,    permission: "pos",    badge: "Live" },
      { label: "Kitchen",        href: "/kitchen",   icon: ChefHat,         permission: "kitchen" },
      { label: "Order History",  href: "/orders",    icon: ClipboardList,   permission: "orders" },
    ],
  },
  {
    section: "Operations",
    items: [
      { label: "Inventory",   href: "/inventory",  icon: Package,  permission: "inventory" },
      { label: "Waste Log",   href: "/waste",       icon: Trash2,   permission: "inventory" },
      { label: "Recipes",     href: "/recipes",     icon: ChefHat,  permission: "menu" },
      { label: "Menu",        href: "/menu",        icon: BookOpen, permission: "menu" },
      { label: "Tables & QR", href: "/tables",      icon: Store,    permission: "tables" },
      { label: "Suppliers",   href: "/suppliers",   icon: Truck,    permission: "suppliers" },
    ],
  },
  {
    section: "Business",
    items: [
      { label: "Reports",   href: "/reports",   icon: BarChart3,  permission: "reports" },
      { label: "Franchise", href: "/franchise", icon: Building2,  permission: "franchise" },
      { label: "Marketing", href: "/marketing", icon: Megaphone,  permission: "marketing" },
    ],
  },
  {
    section: "People",
    items: [
      { label: "Staff",     href: "/staff",     icon: Users, permission: "staff" },
      { label: "Customers", href: "/customers", icon: Star,  permission: "customers" },
      { label: "Reviews",   href: "/reviews",   icon: MessageSquareHeart, permission: "reviews" },
    ],
  },
  {
    section: "System",
    items: [
      { label: "Settings", href: "/settings", icon: Settings, permission: "settings" },
    ],
  },
];

const ALL_PERMISSIONS: Permission[] = [
  "dashboard", "pos", "kitchen", "orders", "inventory", "menu", "tables",
  "suppliers", "reports", "franchise", "marketing", "staff", "customers", "reviews", "settings",
];

const ROLE_ACCESS: Record<string, Permission[]> = {
  owner:               ALL_PERMISSIONS,
  manager:             ALL_PERMISSIONS.filter(p => p !== "settings"),
  cashier:             ["dashboard", "pos", "kitchen", "orders", "tables"],
  chef:                ["kitchen"],
  inventory_manager:   ["dashboard", "inventory", "menu", "suppliers"],
  marketing_manager:   ["dashboard", "orders", "marketing", "customers", "reviews", "reports"],
};

interface OutletRow { id: string; name: string; }

export function Sidebar({ onClose }: { onClose?: () => void }) {
  const pathname = usePathname();
  const { staffName, role, orgId, outletId, orgName, orgLogo } = useOrg();
  const [outlets, setOutlets] = useState<OutletRow[]>([]);
  const [selectedOutletId, setSelectedOutletId] = useState(outletId);
  const [outletOpen, setOutletOpen] = useState(false);

  // Load real outlets from Supabase
  useEffect(() => {
    if (!orgId) return;
    getOutlets(orgId).then(data => {
      setOutlets(data.map(o => ({ id: o.id, name: (o as Record<string, unknown>).name as string })));
    });
  }, [orgId]);

  const currentOutlet = outlets.find(o => o.id === selectedOutletId) ?? outlets[0];

  const allowed = ROLE_ACCESS[role] ?? ROLE_ACCESS.cashier;
  const initials = staffName
    .split(" ")
    .map(w => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <aside className="w-64 lg:w-56 shrink-0 flex flex-col h-full bg-sidebar border-r border-sidebar-border">

      {/* ── Brand: restaurant name + logo ── */}
      <div className="h-14 flex items-center px-4 border-b border-sidebar-border gap-2.5">
        {orgLogo ? (
          <div className="size-8 rounded-lg overflow-hidden shrink-0 border border-border">
            <Image src={orgLogo} alt={orgName} width={32} height={32} className="object-cover w-full h-full" unoptimized />
          </div>
        ) : (
          <div className="size-8 rounded-lg bg-foreground flex items-center justify-center shrink-0">
            <UtensilsCrossed className="size-3.5 text-background" />
          </div>
        )}
        <div className="flex flex-col leading-none min-w-0">
          <span className="text-sm font-semibold text-sidebar-foreground tracking-tight truncate">{orgName}</span>
          <span className="text-[12px] text-muted-foreground capitalize">{ROLE_LABELS[role] ?? role}</span>
        </div>
      </div>

      {/* ── Outlet Switcher (real data) ── */}
      <div className="px-3 py-2 border-b border-sidebar-border">
        <button
          onClick={() => setOutletOpen(!outletOpen)}
          className="w-full flex items-center justify-between rounded-md px-2.5 py-2 text-sm hover:bg-sidebar-accent transition-colors group"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Store className="size-3.5 shrink-0 text-muted-foreground" />
            <span className="truncate text-sidebar-foreground font-medium text-xs">
              {currentOutlet?.name ?? "Loading…"}
            </span>
          </div>
          {outlets.length > 1 && (
            <ChevronDown className={cn("size-3 text-muted-foreground transition-transform shrink-0", outletOpen && "rotate-180")} />
          )}
        </button>
        {outletOpen && outlets.length > 1 && (
          <div className="mt-1 rounded-md border border-sidebar-border bg-sidebar shadow-sm overflow-hidden">
            {outlets.map(outlet => (
              <button
                key={outlet.id}
                onClick={() => { setSelectedOutletId(outlet.id); setOutletOpen(false); }}
                className={cn(
                  "w-full flex items-center gap-2 px-3 py-2 text-xs hover:bg-sidebar-accent transition-colors text-left",
                  selectedOutletId === outlet.id && "bg-sidebar-accent"
                )}
              >
                <div className="size-1.5 rounded-full bg-emerald-500 shrink-0" />
                <span className="truncate text-sidebar-foreground">{outlet.name}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ── Navigation ── */}
      <nav className="flex-1 overflow-y-auto py-2 px-2">
        {NAV.map(group => {
          const visible = group.items.filter(item => allowed.includes(item.permission));
          if (!visible.length) return null;
          return (
            <div key={group.section} className="mb-4">
              <p className="px-2 mb-1 text-[12px] font-semibold uppercase tracking-widest text-muted-foreground/60">
                {group.section}
              </p>
              {visible.map(item => {
                const Icon = item.icon;
                const active = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onClose}
                    className={cn(
                      "flex items-center gap-2.5 px-2.5 py-2 rounded-md text-sm transition-colors mb-0.5",
                      active
                        ? "bg-sidebar-primary text-sidebar-primary-foreground font-medium"
                        : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                    )}
                  >
                    <Icon className="size-3.5 shrink-0" />
                    <span className="flex-1 text-xs">{item.label}</span>
                    {item.badge && (
                      <span className="text-[12px] font-medium bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 px-1.5 py-0.5 rounded">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          );
        })}
      </nav>

      {/* ── User info + "Powered by Restos" ── */}
      <div className="border-t border-sidebar-border p-2 space-y-1">
        <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-md hover:bg-sidebar-accent transition-colors cursor-pointer">
          <div className="size-6 rounded-full bg-foreground/10 flex items-center justify-center text-[12px] font-semibold text-foreground shrink-0">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-sidebar-foreground truncate">{staffName}</p>
            <p className={cn("text-[12px] px-1 py-px rounded-sm inline-block", ROLE_COLORS[role])}>
              {ROLE_LABELS[role] ?? role}
            </p>
          </div>
        </div>

        {/* Powered by Restos */}
        <div className="flex items-center justify-center gap-1.5 py-1.5">
          <UtensilsCrossed className="size-2.5 text-muted-foreground/40" />
          <span className="text-[12px] text-muted-foreground/40 font-medium tracking-wide">Powered by Restos</span>
        </div>
      </div>
    </aside>
  );
}
