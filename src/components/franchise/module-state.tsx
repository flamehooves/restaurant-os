"use client";

import { Database, AlertTriangle } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "./ui";

/** Loading / migration-missing / error states shared by the franchise pages. */
export function ModuleState({ loading, missing, error, onRetry, children }: {
  loading: boolean; missing: boolean; error: string | null; onRetry: () => void; children: React.ReactNode;
}) {
  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
          {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-[88px] rounded-xl" />)}
        </div>
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
          <Skeleton className="h-[290px] rounded-xl xl:col-span-2" />
          <Skeleton className="h-[290px] rounded-xl" />
        </div>
      </div>
    );
  }
  if (missing) {
    return (
      <div className="border rounded-xl bg-card">
        <EmptyState icon={Database} title="Franchise tables not set up yet"
          text="Open the Supabase SQL Editor and run supabase/migrations/014_franchise.sql (leads, interviews, franchisees, locations, agreements, onboarding, sales reports, royalty invoices, audits). Then reload this page."
          action={<button onClick={onRetry} className="h-8 px-3 rounded-md border text-xs font-medium hover:bg-muted">I’ve run it — reload</button>} />
      </div>
    );
  }
  if (error) {
    return (
      <div className="border rounded-xl bg-card">
        <EmptyState icon={AlertTriangle} title="Couldn’t load franchise data" text={error}
          action={<button onClick={onRetry} className="h-8 px-3 rounded-md border text-xs font-medium hover:bg-muted">Try again</button>} />
      </div>
    );
  }
  return <>{children}</>;
}
