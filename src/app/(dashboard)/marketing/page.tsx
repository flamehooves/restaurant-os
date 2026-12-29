"use client";

import { useState, useEffect, useMemo } from "react";
import { Topbar } from "@/components/layout/topbar";
import { useOrg } from "@/contexts/org-context";
import {
  getCampaigns,
  createCampaign,
  updateCampaign,
  deleteCampaign,
} from "@/lib/crud";
import type { CampaignPayload } from "@/lib/crud";
import { cn } from "@/lib/utils";
import {
  Megaphone,
  Plus,
  Tag,
  Calendar,
  Users2,
  TrendingUp,
  Copy,
  ToggleLeft,
  ToggleRight,
  Pencil,
  Trash2,
  X,
  Check,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { format } from "date-fns";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Campaign {
  id: string;
  organization_id: string;
  name: string;
  type: string;
  status: string;
  description: string | null;
  promo_code: string | null;
  discount_type: string;
  discount_value: number;
  min_order_value: number;
  max_uses: number | null;
  current_uses: number;
  budget: number | null;
  spent: number;
  target_audience: string;
  start_date: string | null;
  end_date: string | null;
  days_of_week: number[] | null;
  influencer_name: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const TYPE_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  promo_code: {
    label: "Promo Code",
    color: "text-blue-700 dark:text-blue-400",
    bg: "bg-blue-100 dark:bg-blue-900/30",
  },
  day_wise: {
    label: "Day-wise",
    color: "text-emerald-700 dark:text-emerald-400",
    bg: "bg-emerald-100 dark:bg-emerald-900/30",
  },
  influencer: {
    label: "Influencer",
    color: "text-purple-700 dark:text-purple-400",
    bg: "bg-purple-100 dark:bg-purple-900/30",
  },
};

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  active: {
    label: "Active",
    color: "text-green-700 dark:text-green-400",
    bg: "bg-green-100 dark:bg-green-900/30",
  },
  paused: {
    label: "Paused",
    color: "text-amber-700 dark:text-amber-500",
    bg: "bg-amber-100 dark:bg-amber-900/30",
  },
  ended: {
    label: "Ended",
    color: "text-muted-foreground",
    bg: "bg-muted",
  },
  draft: {
    label: "Draft",
    color: "text-slate-600 dark:text-slate-400",
    bg: "bg-slate-100 dark:bg-slate-800/50",
  },
};

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const FILTER_PILLS = [
  { key: "all", label: "All" },
  { key: "promo_code", label: "Promo Code" },
  { key: "day_wise", label: "Day-wise" },
  { key: "influencer", label: "Influencer" },
  { key: "active", label: "Active" },
  { key: "ended", label: "Ended" },
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

function genCode(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  return Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
}

function fmtDiscount(c: Campaign): string {
  if (c.discount_type === "percentage") return `${c.discount_value}% off`;
  return `₹${c.discount_value} off`;
}

function fmtDate(d: string | null) {
  if (!d) return "—";
  return format(new Date(d), "MMM d, yyyy");
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function TypeBadge({ type }: { type: string }) {
  const cfg = TYPE_CONFIG[type] ?? TYPE_CONFIG.promo_code;
  return (
    <span className={cn("text-[12px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap", cfg.bg, cfg.color)}>
      {cfg.label}
    </span>
  );
}

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.draft;
  return (
    <span className={cn("text-[12px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap", cfg.bg, cfg.color)}>
      {cfg.label}
    </span>
  );
}

// ─── New Campaign Panel ───────────────────────────────────────────────────────

interface PanelProps {
  onClose: () => void;
  onSaved: () => void;
  editing?: Campaign | null;
}

const BLANK_FORM: CampaignPayload = {
  name: "",
  type: "promo_code",
  status: "active",
  description: "",
  promo_code: "",
  discount_type: "percentage",
  discount_value: 10,
  min_order_value: 0,
  max_uses: null,
  budget: null,
  target_audience: "all",
  start_date: null,
  end_date: null,
  days_of_week: null,
  influencer_name: "",
  notes: "",
};

function CampaignPanel({ onClose, onSaved, editing }: PanelProps) {
  const { orgId } = useOrg();
  const [form, setForm] = useState<CampaignPayload>(
    editing
      ? {
          name: editing.name,
          type: editing.type,
          status: editing.status,
          description: editing.description ?? "",
          promo_code: editing.promo_code ?? "",
          discount_type: editing.discount_type,
          discount_value: editing.discount_value,
          min_order_value: editing.min_order_value,
          max_uses: editing.max_uses,
          budget: editing.budget,
          target_audience: editing.target_audience,
          start_date: editing.start_date,
          end_date: editing.end_date,
          days_of_week: editing.days_of_week,
          influencer_name: editing.influencer_name ?? "",
          notes: editing.notes ?? "",
        }
      : { ...BLANK_FORM }
  );
  const [saving, setSaving] = useState(false);

  function setF<K extends keyof CampaignPayload>(k: K, v: CampaignPayload[K]) {
    setForm(p => ({ ...p, [k]: v }));
  }

  function toggleDay(d: number) {
    const cur = form.days_of_week ?? [];
    setF("days_of_week", cur.includes(d) ? cur.filter(x => x !== d) : [...cur, d]);
  }

  async function handleSave() {
    if (!form.name.trim()) { toast.error("Campaign name is required"); return; }
    if (form.type !== "day_wise" && !form.promo_code?.trim()) { toast.error("Promo code is required"); return; }
    if (form.type === "day_wise" && (!form.days_of_week || form.days_of_week.length === 0)) {
      toast.error("Select at least one day"); return;
    }
    setSaving(true);
    const payload: CampaignPayload = {
      ...form,
      promo_code: form.type === "day_wise" ? undefined : form.promo_code || undefined,
      influencer_name: form.type === "influencer" ? form.influencer_name : undefined,
      days_of_week: form.type === "day_wise" ? (form.days_of_week ?? []) : null,
    };
    if (editing) {
      const err = await updateCampaign(editing.id, payload);
      if (err) toast.error("Update failed: " + err.message);
      else { toast.success("Campaign updated"); onSaved(); }
    } else {
      const { error } = await createCampaign(orgId, { ...payload, status: "active" });
      if (error) toast.error("Create failed: " + error.message);
      else { toast.success("Campaign created"); onSaved(); }
    }
    setSaving(false);
  }

  const type = form.type;

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/20" onClick={onClose} />
      <div className="fixed right-0 top-0 h-full w-96 z-50 bg-background border-l flex flex-col shadow-xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b shrink-0">
          <h3 className="text-sm font-semibold">{editing ? "Edit Campaign" : "New Campaign"}</h3>
          <button onClick={onClose} aria-label="Close" className="text-muted-foreground hover:text-foreground">
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Type selector */}
          {!editing && (
            <div className="space-y-2">
              <Label className="text-xs">Campaign Type</Label>
              <div className="grid grid-cols-3 gap-2">
                {(["promo_code", "day_wise", "influencer"] as const).map(t => {
                  const cfg = TYPE_CONFIG[t];
                  return (
                    <button
                      key={t}
                      onClick={() => setF("type", t)}
                      className={cn(
                        "flex flex-col items-center gap-1.5 rounded-xl border p-3 text-center transition-colors",
                        form.type === t
                          ? "border-foreground bg-foreground/5"
                          : "border-border hover:border-foreground/30"
                      )}
                    >
                      {t === "promo_code" && <Tag className="size-4" />}
                      {t === "day_wise" && <Calendar className="size-4" />}
                      {t === "influencer" && <Users2 className="size-4" />}
                      <span className="text-[12px] font-medium leading-tight">{cfg.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Name */}
          <div className="space-y-1.5">
            <Label className="text-xs">Campaign Name *</Label>
            <Input
              autoFocus
              value={form.name}
              onChange={e => setF("name", e.target.value)}
              placeholder={type === "influencer" ? "Influencer Summer Drop" : type === "day_wise" ? "Weekend Special" : "Summer Sale 20%"}
              className="h-9 text-sm"
            />
          </div>

          {/* Promo code (promo_code + influencer) */}
          {type !== "day_wise" && (
            <div className="space-y-1.5">
              <Label className="text-xs">Promo Code *</Label>
              <div className="flex gap-2">
                <Input
                  value={form.promo_code ?? ""}
                  onChange={e => setF("promo_code", e.target.value.toUpperCase())}
                  placeholder="SUMMER20"
                  className="h-9 text-sm font-mono uppercase flex-1"
                  maxLength={20}
                />
                <Button
                  size="sm"
                  variant="outline"
                  className="h-9 px-2.5 shrink-0"
                  onClick={() => setF("promo_code", genCode())}
                  title="Auto-generate"
                  aria-label="Generate promo code"
                >
                  <Zap className="size-3.5" aria-hidden="true" />
                </Button>
              </div>
            </div>
          )}

          {/* Days of week (day_wise only) */}
          {type === "day_wise" && (
            <div className="space-y-1.5">
              <Label className="text-xs">Days of Week *</Label>
              <div className="flex gap-1.5 flex-wrap">
                {DAYS.map((d, i) => (
                  <button
                    key={d}
                    onClick={() => toggleDay(i)}
                    aria-pressed={(form.days_of_week ?? []).includes(i)}
                    className={cn(
                      "size-9 rounded-lg text-xs font-medium border transition-colors",
                      (form.days_of_week ?? []).includes(i)
                        ? "bg-foreground text-background border-foreground"
                        : "bg-muted text-muted-foreground border-border hover:text-foreground"
                    )}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Influencer name */}
          {type === "influencer" && (
            <div className="space-y-1.5">
              <Label className="text-xs">Influencer Name</Label>
              <Input
                value={form.influencer_name ?? ""}
                onChange={e => setF("influencer_name", e.target.value)}
                placeholder="@foodie_priya"
                className="h-9 text-sm"
              />
            </div>
          )}

          {/* Discount */}
          <div className="space-y-1.5">
            <Label className="text-xs">Discount</Label>
            <div className="flex gap-2">
              <select
                value={form.discount_type}
                onChange={e => setF("discount_type", e.target.value)}
                className="h-9 rounded-md border border-input bg-background px-3 text-sm flex-1"
              >
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed (₹)</option>
              </select>
              <Input
                type="number"
                min={0}
                value={form.discount_value ?? ""}
                onChange={e => setF("discount_value", Number(e.target.value))}
                placeholder="10"
                className="h-9 text-sm w-20"
              />
            </div>
          </div>

          {/* Min order (promo_code + day_wise) */}
          {type !== "influencer" && (
            <div className="space-y-1.5">
              <Label className="text-xs">Min Order Value (₹)</Label>
              <Input
                type="number"
                min={0}
                value={form.min_order_value ?? ""}
                onChange={e => setF("min_order_value", Number(e.target.value))}
                placeholder="0"
                className="h-9 text-sm"
              />
            </div>
          )}

          {/* Max uses (promo_code + influencer) */}
          {type !== "day_wise" && (
            <div className="space-y-1.5">
              <Label className="text-xs">Max Uses <span className="text-muted-foreground font-normal">(leave blank for unlimited)</span></Label>
              <Input
                type="number"
                min={1}
                value={form.max_uses ?? ""}
                onChange={e => setF("max_uses", e.target.value ? Number(e.target.value) : null)}
                placeholder="Unlimited"
                className="h-9 text-sm"
              />
            </div>
          )}

          {/* Dates (promo_code + day_wise) */}
          {type !== "influencer" && (
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label className="text-xs">Start Date</Label>
                <Input
                  type="date"
                  value={form.start_date ?? ""}
                  onChange={e => setF("start_date", e.target.value || null)}
                  className="h-9 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">End Date</Label>
                <Input
                  type="date"
                  value={form.end_date ?? ""}
                  onChange={e => setF("end_date", e.target.value || null)}
                  className="h-9 text-sm"
                />
              </div>
            </div>
          )}

          {/* Target audience (promo_code + day_wise) */}
          {type !== "influencer" && (
            <div className="space-y-1.5">
              <Label className="text-xs">Target Audience</Label>
              <select
                value={form.target_audience}
                onChange={e => setF("target_audience", e.target.value)}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="all">All Customers</option>
                <option value="new">New Customers</option>
                <option value="returning">Returning Customers</option>
                <option value="tier_gold">Gold Tier</option>
                <option value="tier_platinum">Platinum Tier</option>
              </select>
            </div>
          )}

          {/* Budget */}
          <div className="space-y-1.5">
            <Label className="text-xs">Budget (₹) <span className="text-muted-foreground font-normal">(optional)</span></Label>
            <Input
              type="number"
              min={0}
              value={form.budget ?? ""}
              onChange={e => setF("budget", e.target.value ? Number(e.target.value) : null)}
              placeholder="No limit"
              className="h-9 text-sm"
            />
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <Label className="text-xs">Description</Label>
            <textarea
              value={form.description ?? ""}
              onChange={e => setF("description", e.target.value)}
              placeholder="What is this campaign about?"
              rows={2}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm resize-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
          </div>

          {/* Notes (influencer) */}
          {type === "influencer" && (
            <div className="space-y-1.5">
              <Label className="text-xs">Notes</Label>
              <textarea
                value={form.notes ?? ""}
                onChange={e => setF("notes", e.target.value)}
                placeholder="Collaboration details, deliverables…"
                rows={2}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm resize-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t shrink-0 flex gap-2">
          <Button size="sm" className="flex-1 h-9 text-xs" onClick={handleSave} disabled={saving}>
            {saving ? "Saving…" : editing ? "Save Changes" : "Create Campaign"}
          </Button>
          <Button size="sm" variant="outline" className="h-9 text-xs" onClick={onClose}>Cancel</Button>
        </div>
      </div>
    </>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function MarketingPage() {
  const { orgId } = useOrg();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [showPanel, setShowPanel] = useState(false);
  const [editTarget, setEditTarget] = useState<Campaign | null>(null);

  async function load() {
    const data = await getCampaigns(orgId);
    setCampaigns(data as Campaign[]);
    setLoading(false);
  }

  useEffect(() => { load(); }, [orgId]);

  // Stats
  const stats = useMemo(() => {
    const active = campaigns.filter(c => c.status === "active");
    const totalUses = campaigns.reduce((s, c) => s + (c.current_uses ?? 0), 0);
    const totalDiscount = campaigns.reduce((s, c) => s + Number(c.spent ?? 0), 0);
    const totalBudget = campaigns.reduce((s, c) => s + Number(c.budget ?? 0), 0);
    const totalSpent = campaigns.reduce((s, c) => s + Number(c.spent ?? 0), 0);
    const saved = totalBudget - totalSpent;
    return { active: active.length, totalUses, totalDiscount, saved: Math.max(0, saved) };
  }, [campaigns]);

  // Filtered list
  const filtered = useMemo(() => {
    return campaigns.filter(c => {
      if (filter === "all") return true;
      if (filter === "active" || filter === "ended") return c.status === filter;
      return c.type === filter;
    });
  }, [campaigns, filter]);

  async function handleToggleStatus(c: Campaign) {
    const next = c.status === "active" ? "paused" : "active";
    const err = await updateCampaign(c.id, { status: next });
    if (err) toast.error("Failed to update status");
    else {
      toast.success(`Campaign ${next === "active" ? "activated" : "paused"}`);
      load();
    }
  }

  async function handleDelete(c: Campaign) {
    if (!confirm(`Delete "${c.name}"? This cannot be undone.`)) return;
    const err = await deleteCampaign(c.id);
    if (err) toast.error("Delete failed");
    else { toast.success("Campaign deleted"); load(); }
  }

  function handleEdit(c: Campaign) {
    setEditTarget(c);
    setShowPanel(true);
  }

  function handleNew() {
    setEditTarget(null);
    setShowPanel(true);
  }

  function handlePanelClose() {
    setShowPanel(false);
    setEditTarget(null);
  }

  async function handlePanelSaved() {
    setShowPanel(false);
    setEditTarget(null);
    await load();
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <Topbar title="Marketing" subtitle={loading ? "Loading…" : `${campaigns.length} campaign${campaigns.length !== 1 ? "s" : ""}`}>
        <Button size="sm" className="h-8 gap-1.5 text-xs" onClick={handleNew}>
          <Plus className="size-3" /> New Campaign
        </Button>
      </Topbar>

      <div className="flex-1 overflow-y-auto">
        {/* Stats bar */}
        {!loading && campaigns.length > 0 && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 p-5 pb-0">
            {[
              { label: "Active Campaigns",      value: stats.active,                         icon: Megaphone,   color: "text-green-600 dark:text-green-400" },
              { label: "Total Redemptions",      value: stats.totalUses.toLocaleString("en-IN"), icon: Tag,     color: "text-blue-600 dark:text-blue-400" },
              { label: "Total Discount Given",   value: `₹${stats.totalDiscount.toLocaleString("en-IN")}`, icon: TrendingUp, color: "text-amber-600 dark:text-amber-400" },
              { label: "Remaining Budget",       value: `₹${stats.saved.toLocaleString("en-IN")}`,         icon: Check,  color: "text-emerald-600 dark:text-emerald-400" },
            ].map(s => (
              <div key={s.label} className="border rounded-xl p-4 bg-card">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs text-muted-foreground">{s.label}</p>
                  <s.icon className={cn("size-4", s.color)} />
                </div>
                <p className={cn("text-2xl font-bold tabular-nums", s.color)}>{s.value}</p>
              </div>
            ))}
          </div>
        )}

        {/* Filter pills */}
        <div className="flex items-center gap-1.5 px-5 py-4 flex-wrap">
          {FILTER_PILLS.map(p => (
            <button
              key={p.key}
              onClick={() => setFilter(p.key)}
              className={cn(
                "px-3 py-1 rounded-full text-xs font-medium transition-colors",
                filter === p.key
                  ? "bg-foreground text-background"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              )}
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* Content */}
        {loading ? (
          <div className="flex items-center justify-center py-20 text-xs text-muted-foreground">Loading campaigns…</div>
        ) : campaigns.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center px-6">
            <div className="size-16 rounded-2xl bg-muted flex items-center justify-center mb-5">
              <Megaphone className="size-7 text-muted-foreground" />
            </div>
            <h2 className="text-base font-semibold mb-2">No campaigns yet</h2>
            <p className="text-sm text-muted-foreground max-w-sm mb-5">
              Create promo codes, day-wise discounts, or influencer campaigns to attract and retain customers.
            </p>
            <Button size="sm" className="h-8 gap-1.5 text-xs" onClick={handleNew}>
              <Plus className="size-3" /> New Campaign
            </Button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center px-6">
            <p className="text-sm font-medium mb-1">No results</p>
            <p className="text-xs text-muted-foreground">Try a different filter.</p>
          </div>
        ) : (
          <div className="px-5 pb-8">
            <div className="border rounded-xl overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-muted/40 border-b">
                    <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Campaign</th>
                    <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground hidden md:table-cell">Type</th>
                    <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Status</th>
                    <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground hidden lg:table-cell">Code / Days</th>
                    <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground hidden md:table-cell">Discount</th>
                    <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground hidden lg:table-cell">Uses</th>
                    <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground hidden xl:table-cell">Dates</th>
                    <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filtered.map(c => (
                    <CampaignRow
                      key={c.id}
                      campaign={c}
                      onToggle={handleToggleStatus}
                      onEdit={handleEdit}
                      onDelete={handleDelete}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {showPanel && (
        <CampaignPanel
          onClose={handlePanelClose}
          onSaved={handlePanelSaved}
          editing={editTarget}
        />
      )}
    </div>
  );
}

// ─── Campaign Row ─────────────────────────────────────────────────────────────

function CampaignRow({
  campaign: c,
  onToggle,
  onEdit,
  onDelete,
}: {
  campaign: Campaign;
  onToggle: (c: Campaign) => void;
  onEdit: (c: Campaign) => void;
  onDelete: (c: Campaign) => void;
}) {
  function copyCode() {
    if (!c.promo_code) return;
    navigator.clipboard.writeText(c.promo_code);
    toast.success("Code copied");
  }

  const isActive = c.status === "active";
  const isEnded = c.status === "ended";

  return (
    <tr className="hover:bg-muted/20 transition-colors">
      {/* Name + description */}
      <td className="px-4 py-3 max-w-[200px]">
        <p className="text-xs font-semibold truncate">{c.name}</p>
        {c.type === "influencer" && c.influencer_name && (
          <p className="text-[12px] text-muted-foreground truncate">{c.influencer_name}</p>
        )}
        {c.description && (
          <p className="text-[12px] text-muted-foreground truncate hidden sm:block">{c.description}</p>
        )}
      </td>

      {/* Type badge */}
      <td className="px-4 py-3 hidden md:table-cell">
        <TypeBadge type={c.type} />
      </td>

      {/* Status badge */}
      <td className="px-4 py-3">
        <StatusBadge status={c.status} />
      </td>

      {/* Code / Days */}
      <td className="px-4 py-3 hidden lg:table-cell">
        {c.type === "day_wise" ? (
          <div className="flex gap-0.5 flex-wrap">
            {DAYS.map((d, i) => (
              <span
                key={d}
                className={cn(
                  "text-[11px] font-medium px-1 py-0.5 rounded",
                  (c.days_of_week ?? []).includes(i)
                    ? "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400"
                    : "bg-muted text-muted-foreground/40"
                )}
              >
                {d}
              </span>
            ))}
          </div>
        ) : c.promo_code ? (
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-xs font-semibold">{c.promo_code}</span>
            <button onClick={copyCode} aria-label={`Copy promo code ${c.promo_code}`} className="text-muted-foreground hover:text-foreground transition-colors">
              <Copy className="size-3" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        )}
      </td>

      {/* Discount */}
      <td className="px-4 py-3 hidden md:table-cell">
        <span className="text-xs font-medium">{fmtDiscount(c)}</span>
        {c.min_order_value > 0 && (
          <p className="text-[12px] text-muted-foreground">min ₹{c.min_order_value}</p>
        )}
      </td>

      {/* Uses */}
      <td className="px-4 py-3 text-right hidden lg:table-cell">
        <span className="text-xs tabular-nums font-medium">{c.current_uses ?? 0}</span>
        {c.max_uses != null && (
          <span className="text-xs text-muted-foreground">/{c.max_uses}</span>
        )}
      </td>

      {/* Dates */}
      <td className="px-4 py-3 hidden xl:table-cell">
        <p className="text-[12px] text-muted-foreground whitespace-nowrap">
          {fmtDate(c.start_date)} → {fmtDate(c.end_date)}
        </p>
      </td>

      {/* Actions */}
      <td className="px-4 py-3">
        <div className="flex items-center justify-end gap-1">
          {/* Toggle active/paused */}
          {!isEnded && (
            <button
              onClick={() => onToggle(c)}
              title={isActive ? "Pause" : "Activate"}
              aria-label={`${isActive ? "Pause" : "Activate"} ${c.name}`}
              className={cn(
                "transition-colors",
                isActive
                  ? "text-green-600 dark:text-green-400 hover:text-amber-600"
                  : "text-muted-foreground hover:text-green-600"
              )}
            >
              {isActive
                ? <ToggleRight className="size-4" aria-hidden="true" />
                : <ToggleLeft className="size-4" aria-hidden="true" />}
            </button>
          )}

          {/* Edit */}
          <button
            onClick={() => onEdit(c)}
            title="Edit"
            aria-label={`Edit ${c.name}`}
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            <Pencil className="size-3.5" aria-hidden="true" />
          </button>

          {/* Delete */}
          <button
            onClick={() => onDelete(c)}
            title="Delete"
            aria-label={`Delete ${c.name}`}
            className="text-muted-foreground hover:text-destructive transition-colors"
          >
            <Trash2 className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      </td>
    </tr>
  );
}
