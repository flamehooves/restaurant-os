"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useOrg } from "@/contexts/org-context";
import { ROLE_HOME, useRole } from "@/hooks/use-role";
import { NAV, visibleNav } from "@/lib/nav";

/**
 * Sends staff to the screens their role allows: a server opening /dashboard lands on /waiter,
 * the tea master on /station. Pages not in the nav (detail routes) are left alone.
 */
export function RoleGuard() {
  const pathname = usePathname();
  const router = useRouter();
  const { role, businessType } = useOrg();
  const { permissions } = useRole();

  useEffect(() => {
    const item = NAV.flatMap(g => g.items)
      .filter(i => pathname === i.href || pathname.startsWith(i.href + "/"))
      .sort((a, b) => b.href.length - a.href.length)[0];
    if (!item) return;
    const allowed = visibleNav(permissions, businessType).some(g => g.items.some(i => i.href === item.href));
    if (allowed) return;
    const home = ROLE_HOME[role] ?? visibleNav(permissions, businessType)[0]?.items[0]?.href ?? "/dashboard";
    if (home !== pathname) router.replace(home);
  }, [pathname, permissions, businessType, role, router]);

  return null;
}
