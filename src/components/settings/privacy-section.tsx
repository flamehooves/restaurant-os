"use client";

// Settings → Privacy (migration 020):
//  - Download your data (owner: the whole business as JSON; others: their own records)
//  - Ask to delete your login / close the business account
//  - Guest requests from the public form, with status and due date (owner, manager)
//  - Erase one guest's personal data by phone (owner, manager)
//  - Retention limits and the terms you accepted

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Download, Loader2, ShieldCheck, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useOrg } from "@/contexts/org-context";
import { RETENTION } from "@/lib/legal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface PrivacyRequest {
  id: string; kind: string; source: string; requester_name: string | null; contact: string; details: string | null;
  status: string; created_at: string; due_at: string; resolution_note: string | null;
}
interface Acceptance { document: string; version: string; accepted_at: string }

const KIND_LABEL: Record<string, string> = {
  access: "See their data", correction: "Correct data", deletion: "Delete data", withdraw_marketing: "Stop marketing",
  data_export: "Data export", account_deletion: "Close account", cancel_subscription: "Cancel plan", other: "Other",
};

// Tables exported for an owner; outlet-scoped ones are filtered by the business's outlets
const ORG_TABLES = ["organizations", "outlets", "staff", "menu_categories", "menu_items", "customers", "loyalty_config", "loyalty_tiers", "ingredients", "recipes", "reviews"];
const OUTLET_TABLES = ["restaurant_tables", "orders", "waste_logs"];

async function fetchAll(table: string, col: string, ids: string[]) {
  const sb = createClient();
  const rows: unknown[] = [];
  for (let page = 0; page < 100; page++) {
    const { data, error } = await sb.from(table).select("*").in(col, ids).range(page * 1000, page * 1000 + 999);
    if (error) return { rows, error: error.message };
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return { rows };
}

function download(name: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function PrivacySection() {
  const { orgId, outletId, staffId, role, orgName, userEmail, planId } = useOrg();
  const isOwner = role === "owner";
  const canManage = role === "owner" || role === "manager";
  const [requests, setRequests] = useState<PrivacyRequest[] | null>(null);
  const [acceptances, setAcceptances] = useState<Acceptance[]>([]);
  const [missing, setMissing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [closeOpen, setCloseOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [erasePhone, setErasePhone] = useState("");
  const [cancelOpen, setCancelOpen] = useState(false);
  const [eraseOpen, setEraseOpen] = useState(false);

  const load = useCallback(async () => {
    const sb = createClient();
    const [r, a] = await Promise.all([
      canManage ? sb.from("privacy_requests").select("*").or(`organization_id.eq.${orgId},user_id.eq.${staffId}`).order("created_at", { ascending: false }).limit(100)
        : sb.from("privacy_requests").select("*").eq("user_id", staffId).order("created_at", { ascending: false }),
      sb.from("legal_acceptances").select("document, version, accepted_at").order("accepted_at", { ascending: false }),
    ]);
    if (r.error) { setMissing(true); setRequests([]); return; }
    setRequests((r.data ?? []) as PrivacyRequest[]);
    setAcceptances((a.data ?? []) as Acceptance[]);
  }, [orgId, staffId, canManage]);

  useEffect(() => {
    if (!orgId) return;
    let live = true;
    void (async () => { if (live) await load(); })();
    return () => { live = false; };
  }, [orgId, load]);

  async function exportData() {
    setExporting(true);
    const sb = createClient();
    const out: Record<string, unknown> = { exported_at: new Date().toISOString(), exported_by: userEmail };
    try {
      if (isOwner) {
        const { data: outlets } = await sb.from("outlets").select("id").eq("organization_id", orgId);
        const outletIds = (outlets ?? []).map(o => o.id as string);
        for (const t of ORG_TABLES) {
          const r = await fetchAll(t, t === "organizations" ? "id" : "organization_id", [orgId]);
          out[t] = r.error ? { error: r.error } : r.rows;
        }
        if (outletIds.length) for (const t of OUTLET_TABLES) {
          const r = await fetchAll(t, "outlet_id", outletIds);
          out[t] = r.error ? { error: r.error } : r.rows;
        }
        const orderIds = ((out.orders as { id: string }[]) ?? []).map(o => o.id);
        const items: unknown[] = [];
        for (let i = 0; i < orderIds.length; i += 200) {
          const r = await fetchAll("order_items", "order_id", orderIds.slice(i, i + 200));
          items.push(...r.rows);
        }
        out.order_items = items;
      } else {
        out.staff = (await sb.from("staff").select("*").eq("id", staffId)).data;
      }
      out.legal_acceptances = (await sb.from("legal_acceptances").select("*")).data;
      download(`restos-${isOwner ? "business" : "my"}-data-${new Date().toISOString().slice(0, 10)}.json`, out);
      toast.success("Your data was downloaded");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Export failed");
    }
    setExporting(false);
  }

  async function requestClose() {
    const { error } = await createClient().from("privacy_requests").insert({
      organization_id: orgId, outlet_id: outletId || null, user_id: staffId, source: "account",
      kind: "account_deletion", contact: userEmail, requester_name: orgName,
      details: isOwner ? `Close the whole business account "${orgName}" and delete its data.` : "Delete my staff login and personal data.",
    });
    setCloseOpen(false); setConfirmText("");
    if (error) { toast.error(missing ? "Run migration 020 first" : error.message); return; }
    toast.success("Request received. We will confirm by email within 30 days.");
    void load();
  }

  async function requestCancel() {
    const { error } = await createClient().from("privacy_requests").insert({
      organization_id: orgId, outlet_id: outletId || null, user_id: staffId, source: "account",
      kind: "cancel_subscription", contact: userEmail, requester_name: orgName,
      details: `Cancel the plan for "${orgName}" at the end of the paid month. Keep the data.`,
    });
    setCancelOpen(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Cancellation recorded. Your plan stays active until the end of the month you paid for.");
    void load();
  }

  async function setStatus(id: string, status: string) {
    const { error } = await createClient().from("privacy_requests")
      .update({ status, resolved_at: status === "done" || status === "rejected" ? new Date().toISOString() : null }).eq("id", id);
    if (error) toast.error(error.message); else void load();
  }

  async function erase() {
    const { data, error } = await createClient().rpc("erase_customer", { p_org: orgId, p_phone: erasePhone });
    setEraseOpen(false);
    if (error) { toast.error(error.message); return; }
    toast.success(`Erased: ${data ?? 0} records changed`);
    setErasePhone("");
  }

  const card = "rounded-xl border bg-card p-5";
  const guestRequests = (requests ?? []).filter(r => r.source === "guest");
  const myRequests = (requests ?? []).filter(r => r.source === "account");

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="text-sm font-semibold flex items-center gap-2"><ShieldCheck className="size-4" /> Privacy and your data</h2>
        <p className="text-xs text-muted-foreground mt-0.5">See the <Link href="/privacy" target="_blank" className="underline">Privacy Policy</Link> and <Link href="/terms" target="_blank" className="underline">Terms</Link>.</p>
      </div>
      {missing && (
        <p className="rounded-xl border border-dashed p-4 text-xs text-muted-foreground">
          Run <code className="font-mono text-foreground">supabase/migrations/020_privacy_compliance.sql</code> to record requests and acceptances. Downloading your data works already.
        </p>
      )}

      <section className={card}>
        <h3 className="text-sm font-medium">Download your data</h3>
        <p className="text-xs text-muted-foreground mt-0.5">
          {isOwner ? "Everything for this business: menu, staff, guests, orders, stock, reviews, as one JSON file." : "Your staff record and the terms you accepted, as a JSON file."}
        </p>
        <Button size="sm" variant="outline" className="mt-3 gap-1.5" onClick={exportData} disabled={exporting}>
          {exporting ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />} {exporting ? "Preparing…" : "Download"}
        </Button>
      </section>

      {canManage && (
        <section className={card}>
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="text-sm font-medium">Guest requests</h3>
            <span className="text-xs text-muted-foreground">Answer within 30 days</span>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">From the <Link href="/privacy/request" target="_blank" className="underline">data request form</Link> (linked on every QR order page).</p>
          {guestRequests.length === 0 ? (
            <p className="mt-3 text-xs text-muted-foreground">No requests.</p>
          ) : (
            <ul className="mt-3 divide-y rounded-lg border">
              {guestRequests.map(r => {
                const overdue = r.status !== "done" && r.status !== "rejected" && new Date(r.due_at) < new Date();
                return (
                  <li key={r.id} className="p-3 text-xs space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{KIND_LABEL[r.kind] ?? r.kind}</span>
                      <span className="text-muted-foreground">{r.requester_name ? `${r.requester_name}, ` : ""}{r.contact}</span>
                      <span className={overdue ? "text-red-600 font-medium ml-auto" : "text-muted-foreground ml-auto"}>
                        {r.status === "done" || r.status === "rejected" ? r.status : `due ${new Date(r.due_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`}
                      </span>
                    </div>
                    {r.details && <p className="text-muted-foreground whitespace-pre-wrap">{r.details}</p>}
                    {r.status !== "done" && r.status !== "rejected" && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {r.status === "open" && <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setStatus(r.id, "in_progress")}>Working on it</Button>}
                        {r.kind === "deletion" && /\d{6,}/.test(r.contact.replace(/\D/g, "")) && (
                          <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => { setErasePhone(r.contact); setEraseOpen(true); }}>Erase this guest</Button>
                        )}
                        <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setStatus(r.id, "done")}>Mark done</Button>
                        <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setStatus(r.id, "rejected")}>Reject</Button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          <div className="mt-5 border-t pt-4">
            <Label htmlFor="erase-phone" className="text-sm font-medium">Erase a guest</Label>
            <p className="text-xs text-muted-foreground mt-0.5">Deletes their loyalty profile and removes their name, phone and email from orders, kitchen tickets and reviews. Bill amounts stay for tax records.</p>
            <div className="mt-2 flex gap-2">
              <Input id="erase-phone" value={erasePhone} onChange={e => setErasePhone(e.target.value)} placeholder="Guest phone number" inputMode="tel" className="h-9 max-w-xs" />
              <Button size="sm" variant="outline" className="h-9 gap-1.5 text-red-600" disabled={erasePhone.replace(/\D/g, "").length < 6} onClick={() => setEraseOpen(true)}>
                <Trash2 className="size-3.5" /> Erase
              </Button>
            </div>
          </div>
        </section>
      )}

      {isOwner && planId !== "tea_free" && planId !== "resto_free" && (
        <section className={card}>
          <h3 className="text-sm font-medium">Cancel plan</h3>
          <p className="text-xs text-muted-foreground mt-0.5">Stops the monthly renewal. Everything keeps working until the end of the month you paid for. No refund for the rest of that month (<Link href="/refunds" target="_blank" className="underline">refund policy</Link>). Your data stays until you close the account.</p>
          {myRequests.some(r => r.kind === "cancel_subscription" && r.status !== "rejected") ? (
            <p className="mt-3 text-xs font-medium">Cancellation recorded. The plan will not renew.</p>
          ) : (
            <Button size="sm" variant="outline" className="mt-3" onClick={() => setCancelOpen(true)} disabled={missing}>Cancel plan</Button>
          )}
        </section>
      )}

      <section className={card}>
        <h3 className="text-sm font-medium">{isOwner ? "Close the business account" : "Delete my login"}</h3>
        <p className="text-xs text-muted-foreground mt-0.5">
          {isOwner
            ? "We delete the business and all its data within 30 days, except bill records the law requires us to keep. Download your data first."
            : "Your login and personal details are removed within 30 days. Orders you took stay with the business without your name."}
        </p>
        {myRequests.filter(r => r.kind === "account_deletion" && r.status !== "rejected").length > 0 ? (
          <p className="mt-3 text-xs font-medium">Requested. We will confirm by email.</p>
        ) : (
          <Button size="sm" variant="outline" className="mt-3 text-red-600" onClick={() => setCloseOpen(true)} disabled={missing}>
            {isOwner ? "Close account" : "Delete my login"}
          </Button>
        )}
      </section>

      <section className={card}>
        <h3 className="text-sm font-medium">How long data is kept</h3>
        <ul className="mt-2 space-y-1.5 text-xs">
          {RETENTION.map(r => <li key={r.what} className="flex gap-3"><span className="w-1/2 text-muted-foreground">{r.what}</span><span className="w-1/2">{r.keep}</span></li>)}
        </ul>
      </section>

      {acceptances.length > 0 && (
        <section className={card}>
          <h3 className="text-sm font-medium">Terms you accepted</h3>
          <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
            {acceptances.map(a => <li key={a.document + a.version}>{a.document === "terms" ? "Terms of Service" : "Privacy Policy"} version {a.version}, on {new Date(a.accepted_at).toLocaleString("en-IN")}</li>)}
          </ul>
        </section>
      )}

      <AlertDialog open={closeOpen} onOpenChange={setCloseOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{isOwner ? `Close ${orgName}?` : "Delete your login?"}</AlertDialogTitle>
            <AlertDialogDescription>
              {isOwner ? <>This asks us to delete the business and all its data, and stops any renewal. It cannot be undone after we act on it. Type <strong>{orgName}</strong> to confirm.</> : "This asks us to remove your login and personal details."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {isOwner && <Input value={confirmText} onChange={e => setConfirmText(e.target.value)} aria-label="Business name" />}
          <AlertDialogFooter>
            <AlertDialogCancel>Keep my account</AlertDialogCancel>
            <AlertDialogAction onClick={requestClose} disabled={isOwner && confirmText.trim() !== orgName.trim()} className="bg-red-600 hover:bg-red-700">
              Send request
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel your plan?</AlertDialogTitle>
            <AlertDialogDescription>It will not renew. You keep full access until the end of the month you paid for.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep plan</AlertDialogCancel>
            <AlertDialogAction onClick={requestCancel}>Cancel plan</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={eraseOpen} onOpenChange={setEraseOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Erase guest {erasePhone}?</AlertDialogTitle>
            <AlertDialogDescription>Their loyalty points, name, phone and email are removed from this business for good. This cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={erase} className="bg-red-600 hover:bg-red-700">Erase</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
