"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Sparkles, Trash2 } from "lucide-react";
import { Topbar } from "@/components/layout/topbar";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useOrg } from "@/contexts/org-context";
import { loadFranchiseSample, removeFranchiseSample } from "@/lib/franchise-sample";
import { ACTIVE_PIPELINE, invoiceStatus } from "@/lib/franchise";
import { useFranchiseData, type FranchiseCtx } from "@/components/franchise/use-franchise-data";
import { ModuleState } from "@/components/franchise/module-state";
import { OverviewTab } from "@/components/franchise/overview-tab";
import { PipelineTab } from "@/components/franchise/pipeline-tab";
import { FranchiseesTab } from "@/components/franchise/franchisees-tab";
import { OnboardingTab } from "@/components/franchise/onboarding-tab";
import { RoyaltiesTab } from "@/components/franchise/royalties-tab";
import { AuditsTab } from "@/components/franchise/audits-tab";

export default function FranchisePage() {
  const { orgId, staffName } = useOrg();
  const { data, loading, missing, error, today, reload } = useFranchiseData(orgId);
  const [tab, setTab] = useState("overview");
  const [sampleBusy, setSampleBusy] = useState(false);

  const ctx: FranchiseCtx = useMemo(() => ({ orgId, staffName, data, today, reload }), [orgId, staffName, data, today, reload]);
  const hasSample = data.leads.some(l => l.is_demo) || data.franchisees.some(f => f.is_demo);

  async function loadSample() {
    setSampleBusy(true);
    try {
      await loadFranchiseSample(orgId);
      toast.success("Sample franchise network loaded");
      reload();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not load sample data");
    }
    setSampleBusy(false);
  }
  async function removeSample() {
    if (!confirm("Remove all sample franchise data (leads, franchisees, locations, invoices, audits marked as sample)? Your own records are kept.")) return;
    setSampleBusy(true);
    try {
      await removeFranchiseSample(orgId);
      toast.success("Sample franchise data removed");
      reload();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not remove sample data");
    }
    setSampleBusy(false);
  }

  const counts = {
    pipeline: data.leads.filter(l => ACTIVE_PIPELINE.includes(l.stage)).length,
    onboarding: data.franchisees.filter(f => f.status === "onboarding").length,
    overdue: data.invoices.filter(i => invoiceStatus(i, today) === "overdue").length,
  };
  const badge = (n: number, tone = "bg-muted-foreground/15 text-muted-foreground") =>
    n > 0 ? <span className={`ml-1.5 text-[11px] px-1.5 rounded-full tabular-nums ${tone}`}>{n}</span> : null;

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <Topbar title="Franchise" subtitle="Pipeline, onboarding, royalties & network performance">
        {!loading && !missing && !error && (
          hasSample ? (
            <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs" disabled={sampleBusy} onClick={removeSample}>
              <Trash2 className="size-3" /> {sampleBusy ? "Working…" : "Remove sample data"}
            </Button>
          ) : (
            <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs" disabled={sampleBusy} onClick={loadSample}>
              <Sparkles className="size-3" /> {sampleBusy ? "Loading…" : "Load sample franchise data"}
            </Button>
          )
        )}
      </Topbar>

      <div className="flex-1 overflow-y-auto p-4 lg:p-6">
        <ModuleState loading={loading} missing={missing} error={error} onRetry={reload}>
          <Tabs value={tab} onValueChange={setTab}>
            <div className="overflow-x-auto -mx-1 px-1 mb-3">
              <TabsList className="h-9">
                <TabsTrigger value="overview" className="text-xs">Overview</TabsTrigger>
                <TabsTrigger value="pipeline" className="text-xs">Pipeline{badge(counts.pipeline)}</TabsTrigger>
                <TabsTrigger value="franchisees" className="text-xs">Franchisees{badge(data.franchisees.length)}</TabsTrigger>
                <TabsTrigger value="onboarding" className="text-xs">Onboarding{badge(counts.onboarding)}</TabsTrigger>
                <TabsTrigger value="royalties" className="text-xs">
                  Royalties{badge(counts.overdue, "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400")}
                </TabsTrigger>
                <TabsTrigger value="audits" className="text-xs">Audits</TabsTrigger>
              </TabsList>
            </div>
            <TabsContent value="overview"><OverviewTab ctx={ctx} onLoadSample={loadSample} sampleBusy={sampleBusy} /></TabsContent>
            <TabsContent value="pipeline"><PipelineTab ctx={ctx} /></TabsContent>
            <TabsContent value="franchisees"><FranchiseesTab ctx={ctx} /></TabsContent>
            <TabsContent value="onboarding"><OnboardingTab ctx={ctx} /></TabsContent>
            <TabsContent value="royalties"><RoyaltiesTab ctx={ctx} /></TabsContent>
            <TabsContent value="audits"><AuditsTab ctx={ctx} /></TabsContent>
          </Tabs>
        </ModuleState>
      </div>
    </div>
  );
}
