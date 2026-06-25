"use client";

import { Topbar } from "@/components/layout/topbar";
import { Truck, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export default function SuppliersPage() {
  return (
    <div className="flex flex-col h-full overflow-hidden">
      <Topbar title="Suppliers" subtitle="Vendor & purchase orders">
        <Button size="sm" className="h-8 gap-1.5 text-xs" onClick={() => toast.info("Suppliers module coming soon")}>
          <Plus className="size-3" /> Add Supplier
        </Button>
      </Topbar>

      <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
        <div className="size-16 rounded-2xl bg-muted flex items-center justify-center mb-5">
          <Truck className="size-7 text-muted-foreground" />
        </div>
        <h2 className="text-base font-semibold mb-2">Suppliers module coming soon</h2>
        <p className="text-sm text-muted-foreground max-w-sm">
          Manage vendors, raise purchase orders, track deliveries, and compare supplier pricing. This module is currently in development.
        </p>
      </div>
    </div>
  );
}
