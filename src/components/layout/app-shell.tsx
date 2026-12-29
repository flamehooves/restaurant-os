"use client";

import { SidebarProvider, useSidebar } from "./sidebar-context";
import { Sidebar } from "./sidebar";
import { BottomNav } from "./bottom-nav";
import { RoleGuard } from "./role-guard";
import { cn } from "@/lib/utils";
import { useEffect, useSyncExternalStore } from "react";
import { TermsGate } from "@/components/legal/terms-gate";

/** true on screens where the sidebar is a slide-in drawer (below lg) */
function useIsDrawer() {
  return useSyncExternalStore(
    cb => { const m = window.matchMedia("(max-width: 1023.98px)"); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); },
    () => window.matchMedia("(max-width: 1023.98px)").matches,
    () => false,
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  const { open, setOpen } = useSidebar();
  const isDrawer = useIsDrawer();
  // Esc closes the drawer
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  return (
    <div className="flex h-dvh overflow-hidden bg-background">
      {/* Backdrop — mobile/tablet only */}
      {open && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Sidebar — drawer on <lg, static on lg+ */}
      <div
        // A closed drawer is off screen: keep keyboard and screen readers out of it
        inert={isDrawer && !open ? true : undefined}
        role={isDrawer ? "dialog" : undefined}
        aria-modal={isDrawer && open ? true : undefined}
        aria-label={isDrawer ? "Menu" : undefined}
        className={cn(
          "fixed inset-y-0 left-0 z-50 lg:static lg:z-auto lg:translate-x-0 transition-transform duration-200 ease-in-out",
          open ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
      >
        <Sidebar onClose={() => setOpen(false)} />
      </div>

      {/* Bottom padding leaves room for the mobile tab bar */}
      <main id="main" tabIndex={-1} className="outline-none flex-1 flex flex-col overflow-hidden min-w-0 pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0">
        {children}
      </main>
      <BottomNav />
      <RoleGuard />
      <TermsGate />
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <SidebarProvider>
      <Shell>{children}</Shell>
    </SidebarProvider>
  );
}
