"use client";

import { Bell, Sun, Moon, Menu } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { useSidebar } from "./sidebar-context";

interface TopbarProps {
  title?: string;
  subtitle?: string;
  children?: React.ReactNode;
}

export function Topbar({ title, subtitle, children }: TopbarProps) {
  const { theme, setTheme } = useTheme();
  const { setOpen } = useSidebar();

  return (
    <header className="h-14 shrink-0 flex items-center justify-between px-4 lg:px-6 border-b bg-background/80 backdrop-blur-sm sticky top-0 z-10">
      <div className="flex items-center gap-2.5">
        {/* Hamburger — visible below lg */}
        <Button
          variant="ghost"
          size="icon"
          className="size-8 lg:hidden"
          onClick={() => setOpen(true)}
        >
          <Menu className="size-4" />
        </Button>
        {title && (
          <div>
            <h1 className="text-sm font-semibold text-foreground">{title}</h1>
            {subtitle && <p className="text-xs text-muted-foreground hidden sm:block">{subtitle}</p>}
          </div>
        )}
      </div>

      <div className="flex items-center gap-1.5">
        {/* Alerts placeholder — real alerts from inventory/kitchen come inline per page */}
        <Button variant="ghost" size="icon" className="size-8 relative">
          <Bell className="size-4" />
        </Button>

        {/* Theme toggle */}
        <Button
          variant="ghost"
          size="icon"
          className="size-8"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
        >
          <Sun className="size-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
          <Moon className="absolute size-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
        </Button>

        {children}
      </div>
    </header>
  );
}
