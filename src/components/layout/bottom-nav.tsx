"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { cn } from "@/lib/utils";
import { useOrg } from "@/contexts/org-context";
import { useRole } from "@/hooks/use-role";
import { bottomTabs, isActive } from "@/lib/nav";
import { useSidebar } from "./sidebar-context";

/** Mobile / tablet tab bar (hidden on lg+, where the sidebar is static). "More" opens the full menu drawer. */
export function BottomNav() {
  const pathname = usePathname();
  const { businessType } = useOrg();
  const { permissions } = useRole();
  const { setOpen } = useSidebar();
  const tabs = bottomTabs(permissions, businessType);

  return (
    <nav
      aria-label="Main"
      className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t bg-background/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid h-16" style={{ gridTemplateColumns: `repeat(${tabs.length + 1}, minmax(0, 1fr))` }}>
        {tabs.map(t => {
          const active = isActive(pathname, t.href);
          const Icon = t.icon;
          const label = t.short ?? t.label;
          return (
            <Link
              key={t.href}
              href={t.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "press-squash relative flex flex-col items-center justify-center gap-1 text-[12px] font-medium transition-colors",
                active ? "text-foreground" : "text-muted-foreground"
              )}
            >
              <span className={cn(
                "flex items-center justify-center h-7 w-12 rounded-full transition-colors",
                active && "bg-foreground text-background"
              )}>
                <Icon className="size-[18px]" />
              </span>
              {businessType === "tea_shop" && t.href === "/pos" ? "Counter" : businessType === "tea_shop" && t.href === "/station" ? "Tea Master" : label}
            </Link>
          );
        })}
        <button
          onClick={() => setOpen(true)}
          className="press-squash flex flex-col items-center justify-center gap-1 text-[12px] font-medium text-muted-foreground"
        >
          <span className="flex items-center justify-center h-7 w-12 rounded-full"><Menu className="size-[18px]" /></span>
          More
        </button>
      </div>
    </nav>
  );
}
