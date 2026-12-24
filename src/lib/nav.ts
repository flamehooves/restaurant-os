// Single source of truth for navigation — used by the sidebar (desktop / drawer)
// and the bottom tab bar (mobile). Filters by role permission and business type.

import {
  LayoutDashboard, ShoppingCart, Package, BookOpen, BarChart3,
  Truck, Building2, Users, Settings, Store, ChefHat, Star, Megaphone,
  ClipboardList, Trash2, MessageSquareHeart, NotebookPen, Flame, Tv,
} from "lucide-react";
import type { Permission } from "@/hooks/use-role";

export type BusinessType = "restaurant" | "tea_shop";

export interface NavItem {
  label: string;
  /** Shorter label for the bottom tab bar */
  short?: string;
  href: string;
  icon: React.ElementType;
  badge?: string;
  permission: Permission;
  /** Only show for these business types (default: all) */
  only?: BusinessType[];
  /** Label override per business type */
  labelFor?: Partial<Record<BusinessType, string>>;
  /** Opens full-screen (outside the app shell) */
  fullscreen?: boolean;
}

export interface NavGroup { section: string; items: NavItem[]; }

export const NAV: NavGroup[] = [
  {
    section: "Workspace",
    items: [
      { label: "Dashboard",     short: "Home",    href: "/dashboard", icon: LayoutDashboard, permission: "dashboard" },
      { label: "POS",           short: "POS",     href: "/pos",       icon: ShoppingCart,    permission: "pos", badge: "Live", labelFor: { tea_shop: "Counter" } },
      { label: "Take Orders",   short: "Orders",  href: "/waiter",    icon: NotebookPen,     permission: "waiter", only: ["restaurant"] },
      { label: "Kitchen",       short: "Kitchen", href: "/kitchen",   icon: ChefHat,         permission: "kitchen", only: ["restaurant"] },
      { label: "Stations",      short: "Station", href: "/station",   icon: Flame,           permission: "station", fullscreen: true, labelFor: { tea_shop: "Tea Master" } },
      { label: "TV Display",    short: "TV",      href: "/display",   icon: Tv,              permission: "display", fullscreen: true },
      { label: "Order History", short: "History", href: "/orders",    icon: ClipboardList,   permission: "orders" },
    ],
  },
  {
    section: "Operations",
    items: [
      { label: "Stock & Recipes", short: "Stock", href: "/stock", icon: Package, permission: "inventory", only: ["tea_shop"] },
      { label: "Inventory",   href: "/inventory", icon: Package,  permission: "inventory", only: ["restaurant"] },
      { label: "Waste Log",   href: "/waste",     icon: Trash2,   permission: "inventory", only: ["restaurant"] },
      { label: "Recipes",     href: "/recipes",   icon: ChefHat,  permission: "menu", only: ["restaurant"] },
      { label: "Menu",        href: "/menu",      icon: BookOpen, permission: "menu" },
      { label: "Tables & QR", href: "/tables",    icon: Store,    permission: "tables", only: ["restaurant"] },
      { label: "Suppliers",   href: "/suppliers", icon: Truck,    permission: "suppliers", only: ["restaurant"] },
    ],
  },
  {
    section: "Business",
    items: [
      { label: "Reports",   href: "/reports",   icon: BarChart3, permission: "reports", only: ["restaurant"] },
      { label: "Franchise", href: "/franchise", icon: Building2, permission: "franchise", only: ["restaurant"] },
      { label: "Marketing", href: "/marketing", icon: Megaphone, permission: "marketing", only: ["restaurant"] },
    ],
  },
  {
    section: "People",
    items: [
      { label: "Staff",     href: "/staff",     icon: Users, permission: "staff", only: ["restaurant"] },
      { label: "Customers", href: "/customers", icon: Star,  permission: "customers", only: ["restaurant"] },
      { label: "Reviews",   href: "/reviews",   icon: MessageSquareHeart, permission: "reviews", only: ["restaurant"] },
    ],
  },
  {
    section: "System",
    items: [{ label: "Settings", href: "/settings", icon: Settings, permission: "settings" }],
  },
];

export function navLabel(item: NavItem, bt: BusinessType) {
  return item.labelFor?.[bt] ?? item.label;
}

export function visibleNav(permissions: Permission[], bt: BusinessType): NavGroup[] {
  return NAV
    .map(g => ({ ...g, items: g.items.filter(i => permissions.includes(i.permission) && (!i.only || i.only.includes(bt))) }))
    .filter(g => g.items.length > 0);
}

/** Up to 4 tabs for the mobile bottom bar, in priority order; the rest live under "More" */
export function bottomTabs(permissions: Permission[], bt: BusinessType): NavItem[] {
  const all = visibleNav(permissions, bt).flatMap(g => g.items);
  const priority = ["/pos", "/waiter", "/station", "/kitchen", "/dashboard", "/stock", "/orders", "/tables", "/display", "/menu", "/inventory"];
  return priority.map(h => all.find(i => i.href === h)).filter((i): i is NavItem => !!i).slice(0, 4);
}

export function isActive(pathname: string, href: string) {
  return pathname === href || (href !== "/dashboard" && pathname.startsWith(href + "/")) || (href !== "/dashboard" && pathname === href);
}
