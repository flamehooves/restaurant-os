"use client";

import { useState, useEffect, useMemo } from "react";
import { Topbar } from "@/components/layout/topbar";
import { useOrg } from "@/contexts/org-context";
import {
  getCustomers,
  createCustomer,
  updateCustomer,
  deleteCustomer,
  getReferralEvents,
  createReferralEvent,
  completeReferralEvent,
  adjustCustomerPoints,
  type ReferralEvent,
} from "@/lib/crud";
import { cn } from "@/lib/utils";
import { SearchExpand } from "@/components/ui/search-expand";
import {
  Search,
  Users,
  Star,
  Gift,
  Phone,
  Mail,
  Plus,
  X,
  Trash2,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { format } from "date-fns";

interface Customer {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  loyalty_points: number;
  total_spend: number;
  visit_count: number;
  tier: string;
  cashback_balance: number;
  referral_code: string | null;
  referral_count: number;
  joined_at: string;
  last_visit_at: string;
  tags: string[] | null;
}

const TIER_CONFIG: Record<string, { label: string; color: string; bg: string; icon: string }> = {
  bronze:   { label: "Bronze",   color: "text-amber-700 dark:text-amber-600",   bg: "bg-amber-100 dark:bg-amber-900/30",   icon: "🥉" },
  silver:   { label: "Silver",   color: "text-slate-500 dark:text-slate-400",   bg: "bg-slate-100 dark:bg-slate-800/50",   icon: "🥈" },
  gold:     { label: "Gold",     color: "text-yellow-600 dark:text-yellow-400", bg: "bg-yellow-100 dark:bg-yellow-900/30", icon: "🥇" },
  platinum: { label: "Platinum", color: "text-violet-600 dark:text-violet-400", bg: "bg-violet-100 dark:bg-violet-900/30", icon: "💎" },
};

function Avatar({ name, size = "sm" }: { name: string; size?: "sm" | "md" }) {
  const initials = name.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();
  return (
    <div className={cn(
      "rounded-full bg-muted border flex items-center justify-center font-semibold shrink-0",
      size === "sm" ? "size-8 text-[13px]" : "size-12 text-sm"
    )}>
      {initials}
    </div>
  );
}

// ─── Tab type ───────────────────────────────────────────────────
type Tab = "customers" | "referral";

export default function CustomersPage() {
  const { orgId } = useOrg();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading]     = useState(true);
  const [search, setSearch]       = useState("");
  const [tierFilter, setTierFilter] = useState("all");
  const [selected, setSelected]   = useState<Customer | null>(null);
  const [showAdd, setShowAdd]     = useState(false);
  const [addForm, setAddForm]     = useState({ name: "", phone: "", email: "" });
  const [adding, setAdding]       = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>("customers");

  async function load() {
    const data = await getCustomers(orgId);
    setCustomers(data as Customer[]);
    setLoading(false);
  }

  useEffect(() => { load(); }, [orgId]);

  // Keep selected in sync when customers reload
  useEffect(() => {
    if (selected) {
      const fresh = customers.find(c => c.id === selected.id);
      if (fresh) setSelected(fresh);
    }
  }, [customers]);

  const filtered = useMemo(() => customers
    .filter(c => {
      const q = search.toLowerCase();
      const matchSearch = c.name.toLowerCase().includes(q) || c.phone.includes(q) || (c.email ?? "").toLowerCase().includes(q);
      const matchTier = tierFilter === "all" || c.tier === tierFilter;
      return matchSearch && matchTier;
    })
    .sort((a, b) => b.loyalty_points - a.loyalty_points),
  [customers, search, tierFilter]);

  const stats = useMemo(() => ({
    total:        customers.length,
    platinum:     customers.filter(c => c.tier === "platinum").length,
    gold:         customers.filter(c => c.tier === "gold").length,
    totalPoints:  customers.reduce((s, c) => s + (c.loyalty_points ?? 0), 0),
  }), [customers]);

  async function handleAdd() {
    if (!addForm.name.trim() || !addForm.phone.trim()) { toast.error("Name and phone are required"); return; }
    setAdding(true);
    const { error } = await createCustomer(orgId, {
      name: addForm.name.trim(),
      phone: addForm.phone.trim(),
      email: addForm.email.trim() || undefined,
    });
    if (error) toast.error("Failed: " + error.message);
    else { toast.success(`${addForm.name} added`); setAddForm({ name: "", phone: "", email: "" }); setShowAdd(false); await load(); }
    setAdding(false);
  }

  async function handleDelete(id: string, name: string) {
    if (!confirm(`Delete ${name}? This cannot be undone.`)) return;
    const err = await deleteCustomer(id);
    if (err) toast.error("Delete failed");
    else { toast.success("Customer deleted"); setSelected(null); load(); }
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <Topbar title="Customers" subtitle={loading ? "Loading…" : `${stats.total} registered customers`}>
        <Button size="sm" className="h-8 gap-1.5 text-xs" onClick={() => setShowAdd(true)}>
          <Users className="size-3" /> Add Customer
        </Button>
      </Topbar>

      <div className="flex flex-1 overflow-hidden">
        {/* Main panel */}
        <div className={cn("flex flex-col overflow-hidden transition-all", selected ? "w-80 shrink-0 border-r" : "flex-1")}>

          {/* Tab switcher */}
          <div className="flex gap-1 px-5 pt-4 pb-0 shrink-0">
            {(["customers", "referral"] as const).map(tab => (
              <button
                key={tab}
                onClick={() => { setActiveTab(tab); setSelected(null); }}
                className={cn(
                  "px-4 py-2 rounded-t-lg text-xs font-medium border-b-2 transition-colors capitalize",
                  activeTab === tab
                    ? "border-foreground text-foreground bg-background"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                {tab === "customers" ? "Customers" : "Referral Program"}
              </button>
            ))}
          </div>

          <div className="border-t flex-1 overflow-hidden flex flex-col">
            {activeTab === "customers" ? (
              <>
                {!selected && !loading && customers.length > 0 && (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 p-5 pb-0">
                    {[
                      { label: "Total Customers",   value: stats.total },
                      { label: "Platinum Members",  value: stats.platinum, color: "text-violet-600 dark:text-violet-400" },
                      { label: "Gold Members",      value: stats.gold,     color: "text-yellow-600 dark:text-yellow-400" },
                      { label: "Total Points",      value: stats.totalPoints.toLocaleString("en-IN"), color: "text-emerald-600 dark:text-emerald-400" },
                    ].map(s => (
                      <div key={s.label} className="border rounded-xl p-4 bg-card">
                        <div className="text-xs text-muted-foreground mb-1">{s.label}</div>
                        <div className={cn("text-2xl font-bold", s.color ?? "text-foreground")}>{s.value}</div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-2 p-4 pb-3 flex-wrap">
                  <SearchExpand value={search} onChange={setSearch} placeholder="Name, phone, email…" collapsedWidth="12rem" expandedWidth="22rem" />
                  <div className="flex gap-1 flex-wrap">
                    {(["all", "platinum", "gold", "silver", "bronze"] as const).map(t => (
                      <button key={t}
                        onClick={() => setTierFilter(t)}
                        aria-pressed={tierFilter === t}
                        className={cn("px-2.5 py-1 rounded-md text-xs font-medium transition-colors capitalize",
                          tierFilter === t ? "bg-foreground text-background" : "bg-muted text-muted-foreground hover:text-foreground")}
                      >{t}</button>
                    ))}
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto">
                  {loading ? (
                    <div className="flex items-center justify-center py-20 text-xs text-muted-foreground">Loading customers…</div>
                  ) : filtered.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-24 text-center px-6">
                      <div className="size-14 rounded-2xl bg-muted flex items-center justify-center mb-4">
                        <Users className="size-6 text-muted-foreground" />
                      </div>
                      <p className="text-sm font-medium mb-1">{customers.length === 0 ? "No customers yet" : "No results"}</p>
                      <p className="text-xs text-muted-foreground mb-4">
                        {customers.length === 0
                          ? "Customers are added when orders are placed via POS or QR. You can also add them manually."
                          : "Try a different search or filter."}
                      </p>
                      {customers.length === 0 && (
                        <Button size="sm" className="h-8 gap-1.5 text-xs" onClick={() => setShowAdd(true)}>
                          <Plus className="size-3" /> Add Customer
                        </Button>
                      )}
                    </div>
                  ) : (
                    <table className="w-full text-sm">
                      <thead className="sticky top-0 bg-background">
                        <tr className="border-b bg-muted/30">
                          <th className="text-left px-5 py-2.5 text-xs font-medium text-muted-foreground">Customer</th>
                          {!selected && <>
                            <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground hidden md:table-cell">Tier</th>
                            <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground">Points</th>
                            <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground hidden lg:table-cell">Spend</th>
                            <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground hidden lg:table-cell">Visits</th>
                            <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground hidden md:table-cell">Last Visit</th>
                          </>}
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {filtered.map(c => {
                          const tier = TIER_CONFIG[c.tier] ?? TIER_CONFIG.bronze;
                          return (
                            <tr key={c.id}
                              className={cn("hover:bg-muted/20 transition-colors cursor-pointer", selected?.id === c.id && "bg-muted/30")}
                              onClick={() => setSelected(selected?.id === c.id ? null : c)}
                            >
                              <td className="px-5 py-3">
                                <div className="flex items-center gap-2.5">
                                  <Avatar name={c.name} />
                                  <div>
                                    <p className="text-xs font-medium">{c.name}</p>
                                    <p className="text-[12px] text-muted-foreground">{c.phone}</p>
                                  </div>
                                </div>
                              </td>
                              {!selected && <>
                                <td className="px-4 py-3 hidden md:table-cell">
                                  <span className={cn("text-[12px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap", tier.bg, tier.color)}>
                                    {tier.icon} {tier.label}
                                  </span>
                                </td>
                                <td className="px-4 py-3 text-right text-xs font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                  {(c.loyalty_points ?? 0).toLocaleString("en-IN")}
                                </td>
                                <td className="px-4 py-3 text-right text-xs tabular-nums hidden lg:table-cell">
                                  ₹{(c.total_spend ?? 0).toLocaleString("en-IN")}
                                </td>
                                <td className="px-4 py-3 text-right text-xs text-muted-foreground hidden lg:table-cell">
                                  {c.visit_count ?? 0}
                                </td>
                                <td className="px-4 py-3 text-right text-xs text-muted-foreground hidden md:table-cell">
                                  {c.last_visit_at ? format(new Date(c.last_visit_at), "MMM d") : "—"}
                                </td>
                              </>}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              </>
            ) : (
              <ReferralProgramTab
                orgId={orgId}
                customers={customers}
                onCustomersReload={load}
              />
            )}
          </div>
        </div>

        {/* Detail panel */}
        {selected && activeTab === "customers" && (
          <div className="flex-1 overflow-y-auto p-6">
            <CustomerDetail
              customer={selected}
              orgId={orgId}
              onClose={() => setSelected(null)}
              onDelete={handleDelete}
              onReload={load}
            />
          </div>
        )}
      </div>

      {/* Add Customer panel */}
      {showAdd && (
        <>
          <div className="fixed inset-0 z-40 bg-black/20" onClick={() => setShowAdd(false)} />
          <div className="fixed right-0 top-0 h-full w-80 z-50 bg-background border-l flex flex-col shadow-xl">
            <div className="flex items-center justify-between px-4 py-3 border-b shrink-0">
              <h3 className="text-sm font-semibold">Add Customer</h3>
              <button onClick={() => setShowAdd(false)} aria-label="Close" className="text-muted-foreground hover:text-foreground"><X className="size-4" aria-hidden="true" /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Full Name *</Label>
                <Input autoFocus value={addForm.name} onChange={e => setAddForm(p => ({ ...p, name: e.target.value }))}
                  placeholder="Priya Sharma" className="h-9 text-sm" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Phone *</Label>
                <Input value={addForm.phone} onChange={e => setAddForm(p => ({ ...p, phone: e.target.value }))}
                  onKeyDown={e => e.key === "Enter" && handleAdd()}
                  placeholder="9876543210" className="h-9 text-sm" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Email</Label>
                <Input type="email" value={addForm.email} onChange={e => setAddForm(p => ({ ...p, email: e.target.value }))}
                  placeholder="priya@email.com" className="h-9 text-sm" />
              </div>
            </div>
            <div className="p-4 border-t shrink-0 flex gap-2">
              <Button size="sm" className="flex-1 h-8 text-xs" onClick={handleAdd} disabled={adding}>
                {adding ? "Adding…" : "Add Customer"}
              </Button>
              <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => setShowAdd(false)}>Cancel</Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// ─── Referral Program Tab ───────────────────────────────────────
function ReferralProgramTab({
  orgId,
  customers,
  onCustomersReload,
}: {
  orgId: string;
  customers: Customer[];
  onCustomersReload: () => Promise<void>;
}) {
  const [events, setEvents] = useState<ReferralEvent[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [showLogForm, setShowLogForm] = useState(false);

  async function loadEvents() {
    setLoadingEvents(true);
    const data = await getReferralEvents(orgId);
    setEvents(data);
    setLoadingEvents(false);
  }

  useEffect(() => { loadEvents(); }, [orgId]);

  const stats = useMemo(() => ({
    total: events.length,
    completed: events.filter(e => e.status === "completed").length,
    pending: events.filter(e => e.status === "pending").length,
    pointsAwarded: events
      .filter(e => e.status === "completed")
      .reduce((s, e) => s + (e.referrer_bonus_pts ?? 0) + (e.referred_bonus_pts ?? 0), 0),
  }), [events]);

  return (
    <div className="flex-1 overflow-y-auto p-5 space-y-5">
      {/* Stats row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: "Total Referrals",  value: stats.total },
          { label: "Completed",        value: stats.completed, color: "text-emerald-600 dark:text-emerald-400" },
          { label: "Pending",          value: stats.pending,   color: "text-amber-600 dark:text-amber-400" },
          { label: "Points Awarded",   value: stats.pointsAwarded.toLocaleString("en-IN"), color: "text-violet-600 dark:text-violet-400" },
        ].map(s => (
          <div key={s.label} className="border rounded-xl p-4 bg-card">
            <div className="text-xs text-muted-foreground mb-1">{s.label}</div>
            <div className={cn("text-2xl font-bold", s.color ?? "text-foreground")}>{s.value}</div>
          </div>
        ))}
      </div>

      {/* How it works */}
      <div className="border rounded-xl p-4 bg-muted/30 flex items-start gap-3">
        <Gift className="size-4 text-muted-foreground shrink-0 mt-0.5" />
        <div>
          <p className="text-xs font-semibold mb-1">How it works</p>
          <p className="text-xs text-muted-foreground">
            Each customer gets a unique referral code. When a new customer signs up using that code, both earn bonus points. Log referrals manually below or they are tracked automatically when a referral code is used at the POS or QR ordering.
          </p>
        </div>
      </div>

      {/* Log Referral button */}
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Referral Events</h3>
        <Button size="sm" className="h-8 gap-1.5 text-xs" onClick={() => setShowLogForm(true)}>
          <Plus className="size-3" /> Log Referral
        </Button>
      </div>

      {/* Events table */}
      {loadingEvents ? (
        <div className="text-xs text-muted-foreground py-8 text-center">Loading events…</div>
      ) : events.length === 0 ? (
        <div className="border rounded-xl p-8 text-center">
          <Gift className="size-8 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm font-medium mb-1">No referral events yet</p>
          <p className="text-xs text-muted-foreground">Use the Log Referral button to record a referral manually.</p>
        </div>
      ) : (
        <div className="border rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/30">
                <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Referrer</th>
                <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Referred</th>
                <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground hidden md:table-cell">Code</th>
                <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Status</th>
                <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground hidden lg:table-cell">Pts Awarded</th>
                <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {events.map(ev => (
                <tr key={ev.id} className="hover:bg-muted/10">
                  <td className="px-4 py-3 text-xs font-medium">
                    {ev.referrer?.name ?? "—"}
                    <p className="text-[12px] text-muted-foreground font-normal">{ev.referrer?.phone}</p>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {ev.referred?.name ?? <span className="text-muted-foreground italic">Pending</span>}
                    {ev.referred?.phone && <p className="text-[12px] text-muted-foreground">{ev.referred.phone}</p>}
                  </td>
                  <td className="px-4 py-3 text-xs font-mono hidden md:table-cell">{ev.referral_code}</td>
                  <td className="px-4 py-3">
                    <span className={cn(
                      "text-[12px] font-semibold px-2 py-0.5 rounded-full",
                      ev.status === "completed" ? "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400" :
                      ev.status === "pending"   ? "bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400" :
                                                  "bg-muted text-muted-foreground"
                    )}>
                      {ev.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right text-xs tabular-nums hidden lg:table-cell">
                    {ev.status === "completed" ? (ev.referrer_bonus_pts + ev.referred_bonus_pts).toLocaleString("en-IN") : "—"}
                  </td>
                  <td className="px-4 py-3 text-right text-xs text-muted-foreground">
                    {format(new Date(ev.created_at), "MMM d")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Log Referral form */}
      {showLogForm && (
        <LogReferralForm
          orgId={orgId}
          customers={customers}
          onClose={() => setShowLogForm(false)}
          onSaved={async () => {
            setShowLogForm(false);
            await loadEvents();
            await onCustomersReload();
          }}
        />
      )}
    </div>
  );
}

// ─── Log Referral Form ─────────────────────────────────────────
function LogReferralForm({
  orgId,
  customers,
  onClose,
  onSaved,
}: {
  orgId: string;
  customers: Customer[];
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [referrerSearch, setReferrerSearch] = useState("");
  const [referrer, setReferrer] = useState<Customer | null>(null);
  const [referredName, setReferredName] = useState("");
  const [referredPhone, setReferredPhone] = useState("");
  const [referrerPts, setReferrerPts] = useState(100);
  const [referredPts, setReferredPts] = useState(50);
  const [saving, setSaving] = useState(false);

  const referrerResults = useMemo(() => {
    if (!referrerSearch.trim()) return [];
    const q = referrerSearch.toLowerCase();
    return customers
      .filter(c => c.name.toLowerCase().includes(q) || c.phone.includes(q))
      .slice(0, 5);
  }, [referrerSearch, customers]);

  async function handleSave() {
    if (!referrer) { toast.error("Select a referrer"); return; }
    if (!referredName.trim() || !referredPhone.trim()) { toast.error("Referred customer name and phone required"); return; }
    setSaving(true);

    // Find or create referred customer
    let referredId: string;
    const existing = customers.find(c => c.phone === referredPhone.trim());
    if (existing) {
      referredId = existing.id;
    } else {
      const { data: newCustomer, error: createErr } = await createCustomer(orgId, {
        name: referredName.trim(),
        phone: referredPhone.trim(),
      });
      if (createErr || !newCustomer) {
        toast.error("Failed to create referred customer: " + createErr?.message);
        setSaving(false);
        return;
      }
      referredId = newCustomer.id;
      // Award referred bonus pts
      if (referredPts > 0) {
        await adjustCustomerPoints(referredId, referredPts);
      }
    }

    // Create the referral event as completed
    const code = referrer.referral_code ?? referrer.id.slice(0, 8).toUpperCase();
    const { data: ev, error: evErr } = await createReferralEvent({
      organization_id: orgId,
      referrer_id: referrer.id,
      referral_code: code,
      referrer_bonus_pts: referrerPts,
      referred_bonus_pts: referredPts,
      referred_id: referredId,
      status: "completed",
      completed_at: new Date().toISOString(),
    });

    if (evErr || !ev) {
      toast.error("Failed to log referral: " + evErr?.message);
      setSaving(false);
      return;
    }

    // Award referrer pts and increment count
    await completeReferralEvent(ev.id, referrer.id, referredId, referrerPts);

    toast.success(`Referral logged — ${referrer.name} referred ${referredName.trim()}`);
    await onSaved();
    setSaving(false);
  }

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/20" onClick={onClose} />
      <div className="fixed right-0 top-0 h-full w-96 z-50 bg-background border-l flex flex-col shadow-xl">
        <div className="flex items-center justify-between px-4 py-3 border-b shrink-0">
          <h3 className="text-sm font-semibold">Log Referral</h3>
          <button onClick={onClose} aria-label="Close" className="text-muted-foreground hover:text-foreground"><X className="size-4" aria-hidden="true" /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Referrer */}
          <div className="space-y-1.5">
            <Label className="text-xs">Referrer (existing customer) *</Label>
            {referrer ? (
              <div className="flex items-center gap-2 border rounded-lg px-3 py-2">
                <Avatar name={referrer.name} />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium">{referrer.name}</p>
                  <p className="text-[12px] text-muted-foreground">{referrer.phone}</p>
                </div>
                <button onClick={() => { setReferrer(null); setReferrerSearch(""); }}
                  aria-label={`Clear referrer ${referrer.name}`}
                  className="text-muted-foreground hover:text-foreground shrink-0">
                  <X className="size-3.5" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
                <Input
                  value={referrerSearch}
                  onChange={e => setReferrerSearch(e.target.value)}
                  onKeyDown={e => { if (e.key === "Escape" && referrerSearch) { e.preventDefault(); setReferrerSearch(""); } }}
                  aria-label="Search referrer by name or phone"
                  aria-expanded={referrerResults.length > 0}
                  aria-controls="referrer-results"
                  role="combobox"
                  aria-autocomplete="list"
                  placeholder="Search by name or phone…"
                  className="pl-8 h-9 text-sm"
                />
                {referrerResults.length > 0 && (
                  <div id="referrer-results" className="absolute top-full left-0 right-0 z-10 bg-background border rounded-lg shadow-md mt-1 divide-y">
                    {referrerResults.map(c => (
                      <button key={c.id} onClick={() => { setReferrer(c); setReferrerSearch(""); }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-muted/50 text-left">
                        <Avatar name={c.name} />
                        <div>
                          <p className="text-xs font-medium">{c.name}</p>
                          <p className="text-[12px] text-muted-foreground">{c.phone}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {referrer?.referral_code && (
            <div className="text-xs text-muted-foreground border rounded-lg px-3 py-2 bg-muted/30">
              Referral code: <span className="font-mono font-semibold text-foreground">{referrer.referral_code}</span>
            </div>
          )}

          <Separator />

          {/* Referred */}
          <div className="space-y-1.5">
            <Label className="text-xs">Referred Customer *</Label>
            <Input
              value={referredName}
              onChange={e => setReferredName(e.target.value)}
              placeholder="Full name"
              className="h-9 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Phone *</Label>
            <Input
              value={referredPhone}
              onChange={e => setReferredPhone(e.target.value)}
              placeholder="9876543210"
              className="h-9 text-sm"
            />
            <p className="text-[12px] text-muted-foreground">If this phone exists, no new customer will be created.</p>
          </div>

          <Separator />

          {/* Bonus points */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Referrer Bonus Pts</Label>
              <Input
                type="number"
                min={0}
                value={referrerPts}
                onChange={e => setReferrerPts(Number(e.target.value))}
                className="h-9 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Referred Bonus Pts</Label>
              <Input
                type="number"
                min={0}
                value={referredPts}
                onChange={e => setReferredPts(Number(e.target.value))}
                className="h-9 text-sm"
              />
            </div>
          </div>
        </div>
        <div className="p-4 border-t shrink-0 flex gap-2">
          <Button size="sm" className="flex-1 h-8 text-xs" onClick={handleSave} disabled={saving}>
            {saving ? "Saving…" : "Save Referral"}
          </Button>
          <Button size="sm" variant="outline" className="h-8 text-xs" onClick={onClose}>Cancel</Button>
        </div>
      </div>
    </>
  );
}

// ─── Customer Detail ────────────────────────────────────────────
function CustomerDetail({
  customer: c,
  orgId,
  onClose,
  onDelete,
  onReload,
}: {
  customer: Customer;
  orgId: string;
  onClose: () => void;
  onDelete: (id: string, name: string) => void;
  onReload: () => Promise<void>;
}) {
  const tier = TIER_CONFIG[c.tier] ?? TIER_CONFIG.bronze;
  const TIER_ORDER = ["bronze", "silver", "gold", "platinum"];
  const tierIdx = TIER_ORDER.indexOf(c.tier);
  const nextTierName = TIER_ORDER[tierIdx + 1];
  const TIER_THRESHOLDS: Record<string, number> = { bronze: 0, silver: 1000, gold: 5000, platinum: 15000 };
  const currentMin = TIER_THRESHOLDS[c.tier] ?? 0;
  const nextMin = nextTierName ? TIER_THRESHOLDS[nextTierName] : null;
  const progress = nextMin ? Math.min(((c.loyalty_points - currentMin) / (nextMin - currentMin)) * 100, 100) : 100;

  // Copy referral code
  const [copied, setCopied] = useState(false);
  function copyCode() {
    if (!c.referral_code) return;
    navigator.clipboard.writeText(c.referral_code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  // Adjust points inline form
  const [showAdjust, setShowAdjust] = useState(false);
  const [adjustDelta, setAdjustDelta] = useState("");
  const [adjustReason, setAdjustReason] = useState("");
  const [adjusting, setAdjusting] = useState(false);

  async function handleAdjust() {
    const delta = parseInt(adjustDelta, 10);
    if (isNaN(delta) || delta === 0) { toast.error("Enter a non-zero number"); return; }
    setAdjusting(true);
    const err = await adjustCustomerPoints(c.id, delta);
    if (err) toast.error("Failed: " + err.message);
    else {
      toast.success(`${delta > 0 ? "+" : ""}${delta} pts — ${adjustReason || "manual adjustment"}`);
      setShowAdjust(false);
      setAdjustDelta("");
      setAdjustReason("");
      await onReload();
    }
    setAdjusting(false);
  }

  // Referral events for this customer
  const [referralEvents, setReferralEvents] = useState<ReferralEvent[]>([]);
  const [loadingReferrals, setLoadingReferrals] = useState(false);
  const [showReferrals, setShowReferrals] = useState(false);

  async function loadReferrals() {
    setLoadingReferrals(true);
    const all = await getReferralEvents(orgId);
    setReferralEvents(all.filter(ev => ev.referrer_id === c.id));
    setLoadingReferrals(false);
  }

  useEffect(() => {
    if (c.referral_code || c.referral_count > 0) {
      loadReferrals();
    }
  }, [c.id]);

  return (
    <div className="max-w-lg space-y-5">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <Avatar name={c.name} size="md" />
          <div>
            <h2 className="text-sm font-semibold">{c.name}</h2>
            <span className={cn("text-[12px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap", tier.bg, tier.color)}>
              {tier.icon} {tier.label}
            </span>
          </div>
        </div>
        <button onClick={onClose} className="text-xs text-muted-foreground hover:text-foreground">✕ Close</button>
      </div>

      <div className="border rounded-xl p-4 bg-card space-y-2">
        <div className="flex items-center gap-2 text-xs"><Phone className="size-3.5 text-muted-foreground" /><span>{c.phone}</span></div>
        {c.email && <div className="flex items-center gap-2 text-xs"><Mail className="size-3.5 text-muted-foreground" /><span>{c.email}</span></div>}
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Star className="size-3.5" />
          <span>
            Member since {c.joined_at ? format(new Date(c.joined_at), "MMM yyyy") : "—"} · Last visit {c.last_visit_at ? format(new Date(c.last_visit_at), "MMM d, yyyy") : "—"}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Points Balance", value: (c.loyalty_points ?? 0).toLocaleString("en-IN"), color: "text-emerald-600 dark:text-emerald-400" },
          { label: "Cashback Wallet", value: `₹${c.cashback_balance ?? 0}`, color: "text-amber-600 dark:text-amber-400" },
          { label: "Total Spend", value: `₹${((c.total_spend ?? 0) / 1000).toFixed(1)}k` },
        ].map(s => (
          <div key={s.label} className="border rounded-xl p-3 bg-card text-center">
            <div className={cn("text-lg font-bold", s.color ?? "text-foreground")}>{s.value}</div>
            <div className="text-[12px] text-muted-foreground mt-0.5">{s.label}</div>
          </div>
        ))}
      </div>

      {nextTierName && (
        <div className="border rounded-xl p-4 bg-card">
          <div className="flex justify-between text-xs mb-2">
            <span className="font-medium capitalize">{c.tier} → {nextTierName}</span>
            <span className="text-muted-foreground">{((nextMin ?? 0) - c.loyalty_points).toLocaleString("en-IN")} pts to go</span>
          </div>
          <div className="h-2 bg-muted rounded-full overflow-hidden">
            <div className="h-full bg-foreground rounded-full transition-all" style={{ width: `${progress}%` }} />
          </div>
        </div>
      )}

      {/* Referral section */}
      {c.referral_code && (
        <div className="border rounded-xl p-4 bg-card space-y-3">
          <div className="flex items-center gap-2">
            <Gift className="size-3.5 text-muted-foreground" />
            <span className="text-xs font-semibold">Referral</span>
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[12px] text-muted-foreground mb-0.5">Code</p>
              <div className="flex items-center gap-2">
                <p className="text-sm font-mono font-bold">{c.referral_code}</p>
                <button
                  onClick={copyCode}
                  className="text-muted-foreground hover:text-foreground transition-colors"
                  title="Copy code"
                  aria-label={copied ? "Referral code copied" : "Copy referral code"}
                >
                  {copied ? <Check className="size-3.5 text-emerald-500" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
                </button>
              </div>
            </div>
            <div className="text-right">
              <p className="text-[12px] text-muted-foreground mb-0.5">Referred</p>
              <p className="text-sm font-bold">{c.referral_count ?? 0}</p>
            </div>
          </div>

          {/* Mini referral list */}
          {(c.referral_count > 0 || referralEvents.length > 0) && (
            <div>
              <button
                onClick={() => setShowReferrals(v => !v)}
                className="flex items-center gap-1 text-[12px] text-muted-foreground hover:text-foreground transition-colors"
              >
                {showReferrals ? <ChevronUp className="size-3" /> : <ChevronDown className="size-3" />}
                {showReferrals ? "Hide" : "Show"} referral history
              </button>
              {showReferrals && (
                <div className="mt-2 space-y-1">
                  {loadingReferrals ? (
                    <p className="text-[12px] text-muted-foreground">Loading…</p>
                  ) : referralEvents.length === 0 ? (
                    <p className="text-[12px] text-muted-foreground">No recorded referral events yet.</p>
                  ) : (
                    referralEvents.map(ev => (
                      <div key={ev.id} className="flex items-center justify-between text-[12px] py-1 border-t">
                        <span className="text-muted-foreground">
                          {ev.referred?.name ?? "Unknown"} · {ev.referred?.phone}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className={cn(
                            "px-1.5 py-0.5 rounded-full font-semibold",
                            ev.status === "completed" ? "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400" :
                            "bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400"
                          )}>
                            {ev.status}
                          </span>
                          <span className="text-muted-foreground">
                            {ev.created_at ? format(new Date(ev.created_at), "MMM d") : ""}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <Separator />

      {/* Adjust Points */}
      {showAdjust ? (
        <div className="border rounded-xl p-4 bg-card space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold">Adjust Points</p>
            <button onClick={() => setShowAdjust(false)} aria-label="Close adjust points" className="text-muted-foreground hover:text-foreground">
              <X className="size-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Delta (+ to add, − to subtract)</Label>
            <Input
              type="number"
              value={adjustDelta}
              onChange={e => setAdjustDelta(e.target.value)}
              placeholder="e.g. 100 or -50"
              className="h-9 text-sm"
              autoFocus
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Reason (optional)</Label>
            <Input
              value={adjustReason}
              onChange={e => setAdjustReason(e.target.value)}
              placeholder="Goodwill adjustment, correction…"
              className="h-9 text-sm"
              onKeyDown={e => e.key === "Enter" && handleAdjust()}
            />
          </div>
          <div className="flex gap-2">
            <Button size="sm" className="flex-1 h-8 text-xs" onClick={handleAdjust} disabled={adjusting}>
              {adjusting ? "Saving…" : "Apply"}
            </Button>
            <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => setShowAdjust(false)}>Cancel</Button>
          </div>
        </div>
      ) : (
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="flex-1 h-8 text-xs" onClick={() => setShowAdjust(true)}>
            Adjust Points
          </Button>
          <Button variant="outline" size="sm"
            className="h-8 text-xs text-destructive hover:text-destructive"
            onClick={() => onDelete(c.id, c.name)}>
            <Trash2 className="size-3 mr-1" /> Delete
          </Button>
        </div>
      )}
    </div>
  );
}
