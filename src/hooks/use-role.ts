import { useOrg } from "@/contexts/org-context";

export type StaffRole =
  | "owner"
  | "manager"
  | "cashier"
  | "chef"
  | "inventory_manager"
  | "marketing_manager";

export type Permission =
  | "dashboard"
  | "pos"
  | "kitchen"
  | "orders"
  | "inventory"
  | "menu"
  | "tables"
  | "suppliers"
  | "reports"
  | "franchise"
  | "marketing"
  | "staff"
  | "customers"
  | "reviews"
  | "settings";

export const ROLE_LABELS: Record<string, string> = {
  owner: "Owner",
  manager: "Manager",
  cashier: "Cashier",
  chef: "Chef",
  inventory_manager: "Inventory Manager",
  marketing_manager: "Marketing Manager",
};

export const ROLE_COLORS: Record<string, string> = {
  owner: "bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-400",
  manager: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  cashier: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
  chef: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400",
  inventory_manager: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  marketing_manager: "bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-400",
};

const ROLE_ACCESS: Record<string, Permission[]> = {
  owner: [
    "dashboard", "pos", "kitchen", "orders", "inventory", "menu", "tables",
    "suppliers", "reports", "franchise", "marketing", "staff", "customers", "reviews", "settings",
  ],
  manager: [
    "dashboard", "pos", "kitchen", "orders", "inventory", "menu", "tables",
    "suppliers", "reports", "marketing", "staff", "customers", "reviews",
  ],
  cashier: ["dashboard", "pos", "kitchen", "orders", "tables"],
  chef: ["kitchen"],
  inventory_manager: ["dashboard", "inventory", "menu", "suppliers"],
  marketing_manager: ["dashboard", "orders", "marketing", "customers", "reviews", "reports"],
};

export function useRole() {
  const { role } = useOrg();
  const permissions = ROLE_ACCESS[role] ?? ROLE_ACCESS.cashier;

  return {
    role: role as StaffRole,
    can: (p: Permission) => permissions.includes(p),
    permissions,
  };
}
