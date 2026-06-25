"use client";

import { Topbar } from "@/components/layout/topbar";
import { Building2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export default function FranchisePage() {
  return (
    <div className="flex flex-col h-full overflow-hidden">
      <Topbar title="Franchise" subtitle="Multi-outlet management">
        <Button size="sm" className="h-8 gap-1.5 text-xs" onClick={() => toast.info("Franchise module coming soon")}>
          <Plus className="size-3" /> Add Location
        </Button>
      </Topbar>

      <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
        <div className="size-16 rounded-2xl bg-muted flex items-center justify-center mb-5">
          <Building2 className="size-7 text-muted-foreground" />
        </div>
        <h2 className="text-base font-semibold mb-2">Franchise module coming soon</h2>
        <p className="text-sm text-muted-foreground max-w-sm">
          Manage multiple franchise locations, track royalty payments, compare outlet performance, and handle franchisee agreements. Coming soon.
        </p>
      </div>
    </div>
  );
}
