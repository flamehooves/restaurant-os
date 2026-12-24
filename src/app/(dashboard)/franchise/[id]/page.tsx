"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Handshake } from "lucide-react";
import { Topbar } from "@/components/layout/topbar";
import { useOrg } from "@/contexts/org-context";
import { useFranchiseData, type FranchiseCtx } from "@/components/franchise/use-franchise-data";
import { ModuleState } from "@/components/franchise/module-state";
import { FranchiseeDetail } from "@/components/franchise/franchisee-detail";
import { EmptyState } from "@/components/franchise/ui";

export default function FranchiseeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { orgId, staffName } = useOrg();
  const { data, loading, missing, error, today, reload } = useFranchiseData(orgId);
  const ctx: FranchiseCtx = useMemo(() => ({ orgId, staffName, data, today, reload }), [orgId, staffName, data, today, reload]);
  const franchisee = data.franchisees.find(f => f.id === id);

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <Topbar title={franchisee?.legal_name ?? "Franchisee"} subtitle="Franchise partner profile" />
      <div className="flex-1 overflow-y-auto p-4 lg:p-6">
        <ModuleState loading={loading} missing={missing} error={error} onRetry={reload}>
          {franchisee ? <FranchiseeDetail ctx={ctx} franchisee={franchisee} /> : (
            <div className="border rounded-xl bg-card">
              <EmptyState icon={Handshake} title="Franchisee not found"
                text="It may have been deleted, or the sample data was removed."
                action={<Link href="/franchise" className="text-xs underline">Back to Franchise</Link>} />
            </div>
          )}
        </ModuleState>
      </div>
    </div>
  );
}
