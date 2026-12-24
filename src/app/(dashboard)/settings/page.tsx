"use client";

import { useState, useEffect } from "react";
import { Topbar } from "@/components/layout/topbar";
import { useOrg } from "@/contexts/org-context";
import { createClient } from "@/lib/supabase/client";
import {
  getOrganization, updateOrganization,
  getStaff, updateStaffRole, setStaffActive,
  getPendingInvitations, createInvitation, cancelInvitation,
  getLoyaltyConfig, getLoyaltyTiers, updateLoyaltyConfig, updateLoyaltyTier,
} from "@/lib/crud";
import { loadDemoData, removeDemoData, hasDemoData } from "@/lib/demo-data";
import { cn } from "@/lib/utils";
import Image from "next/image";
import {
  Building2, Store, Users, CreditCard, Printer, Bell,
  Plug, Check, Star, Crown,
  Database, Mail, Phone, Globe, MapPin, FileText,
  UserPlus, X, RefreshCw, Trash2, UserCheck, UserX,
  Upload, ImageIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { ROLE_LABELS, ROLE_COLORS } from "@/hooks/use-role";
import { BusinessTypeCard } from "@/components/settings/business-type-card";
import { limitMessage } from "@/lib/plans";

const SECTIONS = [
  { id: "org",           label: "Organization",     icon: Building2 },
  { id: "team",          label: "Team & Roles",      icon: Users },
  { id: "outlets",       label: "Outlets",           icon: Store },
  { id: "taxes",         label: "Taxes & Fees",      icon: CreditCard },
  { id: "loyalty",       label: "Loyalty Program",   icon: Star },
  { id: "notifications", label: "Notifications",     icon: Bell },
  { id: "printing",      label: "Printing",          icon: Printer },
  { id: "integrations",  label: "Integrations",      icon: Plug },
  { id: "demo",          label: "Demo Data",         icon: Database },
];

const NOTIFICATIONS_CONFIG = [
  { id: "n-1", label: "Low stock alerts",       desc: "Notify when ingredient stock falls below reorder level",    defaultOn: true },
  { id: "n-2", label: "Aging stock warnings",   desc: "Alert when batches reach medium or high risk aging stage",  defaultOn: true },
  { id: "n-3", label: "Expiry alerts",          desc: "Notify 3 days before batch expiry",                         defaultOn: true },
  { id: "n-4", label: "Sales drop alert",       desc: "Alert when daily sales drop >15% vs same day last week",    defaultOn: true },
  { id: "n-5", label: "High wastage warning",   desc: "Notify when wastage exceeds daily threshold",               defaultOn: false },
  { id: "n-6", label: "Franchise fee reminders",desc: "Send reminder 5 days before fee due date",                  defaultOn: true },
  { id: "n-7", label: "Daily closing reminder", desc: "Remind managers to close shift at end of day",              defaultOn: true },
];

const TIER_COLORS: Record<string, string> = {
  bronze:   "text-amber-700 dark:text-amber-600",
  silver:   "text-slate-500 dark:text-slate-400",
  gold:     "text-yellow-600 dark:text-yellow-400",
  platinum: "text-violet-600 dark:text-violet-400",
};

const ROLES = ["owner", "manager", "cashier", "server", "chef", "station", "inventory_manager", "marketing_manager"];

// ─────────────────────────────────────────────
// Org Profile Section
// ─────────────────────────────────────────────
function OrgSection() {
  const { orgId } = useOrg();
  const [saving, setSaving] = useState(false);
  const [logoUploading, setLogoUploading] = useState(false);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "", address: "", city: "", state: "", pincode: "",
    phone: "", email: "", website: "", gstin: "", currency: "INR", timezone: "Asia/Kolkata",
  });

  useEffect(() => {
    getOrganization(orgId).then(data => {
      if (data) {
        const row = data as Record<string, unknown>;
        setForm({
          name:     data.name     ?? "",
          address:  (row.address  as string) ?? "",
          city:     (row.city     as string) ?? "",
          state:    (row.state    as string) ?? "",
          pincode:  (row.pincode  as string) ?? "",
          phone:    (row.phone    as string) ?? "",
          email:    (row.email    as string) ?? "",
          website:  (row.website  as string) ?? "",
          gstin:    (row.gstin    as string) ?? "",
          currency: (row.currency as string) ?? "INR",
          timezone: (row.timezone as string) ?? "Asia/Kolkata",
        });
        setLogoUrl((row.logo_url as string) ?? null);
      }
    });
  }, [orgId]);

  async function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) { toast.error("Please select an image file"); return; }
    if (file.size > 2 * 1024 * 1024) { toast.error("Logo must be under 2 MB"); return; }

    setLogoUploading(true);
    try {
      const sb = createClient();
      const ext = file.name.split(".").pop() ?? "png";
      const path = `${orgId}/logo.${ext}`;
      const { error: upErr } = await sb.storage.from("logos").upload(path, file, { upsert: true });
      if (upErr) throw upErr;
      const { data: { publicUrl } } = sb.storage.from("logos").getPublicUrl(path);
      setLogoUrl(publicUrl);
      await updateOrganization(orgId, { logo_url: publicUrl });
      toast.success("Logo uploaded successfully");
    } catch {
      toast.error("Failed to upload logo — make sure a 'logos' storage bucket exists in Supabase");
    }
    setLogoUploading(false);
  }

  async function save() {
    setSaving(true);
    const err = await updateOrganization(orgId, { ...form, logo_url: logoUrl });
    if (err) toast.error("Failed to save: " + err.message);
    else     toast.success("Organization details saved");
    setSaving(false);
  }

  function f(key: keyof typeof form) {
    return (e: React.ChangeEvent<HTMLInputElement>) => setForm(p => ({ ...p, [key]: e.target.value }));
  }

  return (
    <div className="max-w-lg space-y-6">
      {/* ── Logo / Branding ── */}
      <div>
        <h2 className="text-sm font-semibold mb-4">Restaurant Branding</h2>
        <div className="flex items-center gap-4 p-4 border rounded-xl bg-muted/20">
          <div className="size-20 rounded-xl border-2 border-dashed border-border flex items-center justify-center bg-background overflow-hidden shrink-0">
            {logoUrl ? (
              <Image src={logoUrl} alt="Logo" width={80} height={80} className="object-cover w-full h-full" unoptimized />
            ) : (
              <div className="flex flex-col items-center gap-1 text-muted-foreground/40">
                <ImageIcon className="size-6" />
                <span className="text-[12px]">No logo</span>
              </div>
            )}
          </div>
          <div className="flex-1 space-y-2">
            <p className="text-xs font-medium">Restaurant Logo</p>
            <p className="text-[13px] text-muted-foreground">
              Shown in the sidebar and on receipts. PNG or JPG, max 2 MB.
            </p>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border bg-background text-xs font-medium cursor-pointer hover:bg-muted transition-colors">
              <Upload className="size-3" />
              {logoUploading ? "Uploading…" : logoUrl ? "Change Logo" : "Upload Logo"}
              <input type="file" accept="image/*" className="sr-only" onChange={handleLogoUpload} disabled={logoUploading} />
            </label>
          </div>
        </div>
      </div>

      <div>
        <h2 className="text-sm font-semibold mb-4">Organization Details</h2>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label className="text-xs">Brand Name *</Label>
            <Input value={form.name} onChange={f("name")} className="h-9 text-sm" placeholder="e.g. Restos Restaurant" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs flex items-center gap-1"><Phone className="size-3" /> Phone</Label>
              <Input value={form.phone} onChange={f("phone")} className="h-9 text-sm" placeholder="+91 98765 43210" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs flex items-center gap-1"><Mail className="size-3" /> Email</Label>
              <Input value={form.email} onChange={f("email")} className="h-9 text-sm" placeholder="hello@restaurant.com" />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs flex items-center gap-1"><Globe className="size-3" /> Website</Label>
            <Input value={form.website} onChange={f("website")} className="h-9 text-sm" placeholder="https://restaurant.com" />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs flex items-center gap-1"><MapPin className="size-3" /> Address</Label>
            <Input value={form.address} onChange={f("address")} className="h-9 text-sm" placeholder="Street / Area" />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1.5 col-span-1">
              <Label className="text-xs">City</Label>
              <Input value={form.city} onChange={f("city")} className="h-9 text-sm" />
            </div>
            <div className="space-y-1.5 col-span-1">
              <Label className="text-xs">State</Label>
              <Input value={form.state} onChange={f("state")} className="h-9 text-sm" />
            </div>
            <div className="space-y-1.5 col-span-1">
              <Label className="text-xs">Pincode</Label>
              <Input value={form.pincode} onChange={f("pincode")} className="h-9 text-sm" />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs flex items-center gap-1"><FileText className="size-3" /> GSTIN</Label>
            <Input value={form.gstin} onChange={f("gstin")} className="h-9 text-sm font-mono uppercase" placeholder="22AAAAA0000A1Z5" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Currency</Label>
              <Input value={form.currency} onChange={f("currency")} className="h-9 text-sm w-full" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Timezone</Label>
              <Input value={form.timezone} onChange={f("timezone")} className="h-9 text-sm" />
            </div>
          </div>
        </div>
      </div>

      <Button onClick={save} size="sm" className="h-8" disabled={saving}>
        {saving ? "Saving…" : "Save Changes"}
      </Button>
    </div>
  );
}

// ─────────────────────────────────────────────
// Team Management Section
// ─────────────────────────────────────────────
interface StaffRecord {
  id: string; name: string; role: string; email: string | null;
  is_active: boolean; created_at: string;
}
interface InviteRecord {
  id: string; email: string; role: string; created_at: string; expires_at: string;
}

function TeamSection() {
  const { orgId, outletId, staffId, role: myRole, businessType } = useOrg();
  const isOwner = myRole === "owner" || myRole === "manager";

  const [staff, setStaff]             = useState<StaffRecord[]>([]);
  const [invites, setInvites]         = useState<InviteRecord[]>([]);
  const [loading, setLoading]         = useState(true);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole]   = useState("cashier");
  const [inviting, setInviting]       = useState(false);

  async function load() {
    const [s, i] = await Promise.all([getStaff(orgId), getPendingInvitations(orgId)]);
    setStaff(s as StaffRecord[]);
    setInvites(i as InviteRecord[]);
    setLoading(false);
  }

  useEffect(() => { load(); }, [orgId]);

  async function invite() {
    if (!inviteEmail.trim()) return;
    // Plan limit counts active staff + invites still pending
    const over = limitMessage(businessType, "staff", staff.length + invites.length);
    if (over) { toast.error(over); return; }
    setInviting(true);
    const { error } = await createInvitation({
      organization_id: orgId,
      outlet_id: outletId,
      email: inviteEmail.trim().toLowerCase(),
      role: inviteRole,
      invited_by: staffId,
    });
    if (error) {
      toast.error("Failed to send invite: " + error.message);
    } else {
      toast.success(`Invite sent to ${inviteEmail}`, {
        description: "They will be linked to your org when they sign up.",
      });
      setInviteEmail("");
      await load();
    }
    setInviting(false);
  }

  async function changeRole(id: string, newRole: string) {
    const err = await updateStaffRole(id, newRole);
    if (err) toast.error("Role update failed");
    else { toast.success("Role updated"); load(); }
  }

  async function toggleActive(id: string, active: boolean) {
    const err = await setStaffActive(id, active);
    if (err) toast.error("Update failed");
    else { toast.success(active ? "Staff activated" : "Staff deactivated"); load(); }
  }

  async function removeInvite(id: string) {
    const err = await cancelInvitation(id);
    if (err) toast.error("Failed to cancel invite");
    else { toast.success("Invitation cancelled"); load(); }
  }

  async function logout() {
    const sb = createClient();
    await sb.auth.signOut();
    window.location.href = "/login";
  }

  if (loading) return <div className="py-8 text-xs text-muted-foreground">Loading team…</div>;

  return (
    <div className="max-w-xl space-y-6">
      {/* Current team */}
      <div>
        <h2 className="text-sm font-semibold mb-3">Team Members</h2>
        <div className="border rounded-xl bg-card divide-y overflow-hidden">
          {staff.map(member => {
            const initials = member.name.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();
            const isMe = member.id === staffId;
            return (
              <div key={member.id} className={cn("flex items-center gap-3 p-3", !member.is_active && "opacity-50")}>
                <div className="size-8 rounded-full bg-foreground/10 flex items-center justify-center text-xs font-semibold shrink-0">
                  {initials}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium truncate">{member.name} {isMe && <span className="text-muted-foreground">(you)</span>}</p>
                  <p className="text-[12px] text-muted-foreground truncate">{member.email ?? "—"}</p>
                </div>
                {isOwner && !isMe ? (
                  <select
                    value={member.role}
                    onChange={e => changeRole(member.id, e.target.value)}
                    className="text-[12px] bg-muted border-0 rounded px-1.5 py-1 outline-none cursor-pointer"
                  >
                    {ROLES.map(r => (
                      <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                    ))}
                  </select>
                ) : (
                  <span className={cn("text-[12px] px-1.5 py-0.5 rounded-full font-medium whitespace-nowrap", ROLE_COLORS[member.role])}>
                    {ROLE_LABELS[member.role] ?? member.role}
                  </span>
                )}
                {isOwner && !isMe && (
                  <button
                    onClick={() => toggleActive(member.id, !member.is_active)}
                    className="text-muted-foreground hover:text-foreground transition-colors"
                    title={member.is_active ? "Deactivate" : "Activate"}
                  >
                    {member.is_active
                      ? <UserX className="size-3.5" />
                      : <UserCheck className="size-3.5" />}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Invite new member */}
      {isOwner && (
        <div>
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
            <UserPlus className="size-3.5" /> Invite Team Member
          </h3>
          <div className="border rounded-xl bg-card p-4 space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Email address</Label>
              <Input
                type="email"
                value={inviteEmail}
                onChange={e => setInviteEmail(e.target.value)}
                onKeyDown={e => e.key === "Enter" && invite()}
                placeholder="staff@restaurant.com"
                className="h-9 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Role</Label>
              <select
                value={inviteRole}
                onChange={e => setInviteRole(e.target.value)}
                className="w-full text-sm bg-muted rounded-lg px-3 py-2 border-0 outline-none focus:ring-1 focus:ring-ring"
              >
                {ROLES.filter(r => r !== "owner").map(r => (
                  <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                ))}
              </select>
            </div>
            <p className="text-[12px] text-muted-foreground">
              The invited person signs up at <span className="font-mono">/login</span> with this email — they'll automatically join your organisation.
            </p>
            <Button size="sm" className="h-8 gap-1.5" onClick={invite} disabled={inviting || !inviteEmail.trim()}>
              <Mail className="size-3" />
              {inviting ? "Sending…" : "Send Invite"}
            </Button>
          </div>
        </div>
      )}

      {/* Pending invitations */}
      {invites.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold mb-3">Pending Invitations</h3>
          <div className="border rounded-xl bg-card divide-y overflow-hidden">
            {invites.map(inv => (
              <div key={inv.id} className="flex items-center gap-3 p-3">
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium truncate">{inv.email}</p>
                  <p className="text-[12px] text-muted-foreground">
                    Role: {ROLE_LABELS[inv.role] ?? inv.role} · Expires {new Date(inv.expires_at).toLocaleDateString()}
                  </p>
                </div>
                <span className="text-[12px] bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 px-1.5 py-0.5 rounded-full whitespace-nowrap">
                  Pending
                </span>
                {isOwner && (
                  <button
                    onClick={() => removeInvite(inv.id)}
                    className="text-muted-foreground hover:text-destructive transition-colors"
                    title="Cancel invite"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <Separator />

      <div>
        <h3 className="text-sm font-semibold mb-1">Account</h3>
        <p className="text-xs text-muted-foreground mb-3">Sign out of the current session.</p>
        <Button variant="outline" size="sm" className="h-8 text-xs" onClick={logout}>
          Sign Out
        </Button>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// Loyalty Settings Section
// ─────────────────────────────────────────────
interface LoyaltyConfigRow {
  id: string;
  organization_id: string;
  points_per_rupee: number;
  redemption_threshold: number;
  redemption_value: number;
  points_expiry_days: number;
  referral_bonus: number;
  birthday_multiplier: number;
}

interface LoyaltyTierRow {
  id: string;
  organization_id: string;
  name: string;
  label: string;
  min_points: number;
  multiplier: number;
  color: string;
  perks: string[];
  sort_order: number;
}

function LoyaltySettings() {
  const { orgId } = useOrg();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [configId, setConfigId] = useState<string | null>(null);
  const [configRow, setConfigRow] = useState<Omit<LoyaltyConfigRow, "id" | "organization_id">>({
    points_per_rupee: 1,
    redemption_threshold: 100,
    redemption_value: 10,
    points_expiry_days: 365,
    referral_bonus: 50,
    birthday_multiplier: 2,
  });
  const [tiers, setTiers] = useState<LoyaltyTierRow[]>([]);

  useEffect(() => {
    async function load() {
      const [cfg, ts] = await Promise.all([getLoyaltyConfig(orgId), getLoyaltyTiers(orgId)]);
      if (cfg) {
        const row = cfg as LoyaltyConfigRow;
        setConfigId(row.id);
        setConfigRow({
          points_per_rupee:     row.points_per_rupee,
          redemption_threshold: row.redemption_threshold,
          redemption_value:     row.redemption_value,
          points_expiry_days:   row.points_expiry_days,
          referral_bonus:       row.referral_bonus,
          birthday_multiplier:  row.birthday_multiplier,
        });
      }
      setTiers(ts as LoyaltyTierRow[]);
      setLoading(false);
    }
    load();
  }, [orgId]);

  async function handleSave() {
    if (!configId) return;
    setSaving(true);
    const cfgErr = await updateLoyaltyConfig(configId, configRow as unknown as Record<string, unknown>);
    if (cfgErr) { toast.error("Failed to save config: " + cfgErr.message); setSaving(false); return; }

    const tierErrors = await Promise.all(
      tiers.map(tier =>
        updateLoyaltyTier(tier.id, {
          min_points:  tier.min_points,
          multiplier:  tier.multiplier,
          label:       tier.label,
          perks:       tier.perks,
        })
      )
    );
    const firstTierErr = tierErrors.find(Boolean);
    if (firstTierErr) { toast.error("Failed to save tiers: " + firstTierErr.message); }
    else              { toast.success("Loyalty program settings saved"); }
    setSaving(false);
  }

  if (loading) return <div className="py-8 text-xs text-muted-foreground">Loading loyalty settings…</div>;

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h2 className="text-sm font-semibold mb-1">Loyalty Program</h2>
        <p className="text-xs text-muted-foreground mb-4">Define how customers earn and redeem points.</p>

        <div className="border rounded-xl p-4 bg-card space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs">Points per ₹1 spent</Label>
              <Input type="number" value={configRow.points_per_rupee} min={0.1} step={0.1}
                onChange={e => setConfigRow(c => ({ ...c, points_per_rupee: Number(e.target.value) }))}
                className="h-9 text-sm" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Points expiry (days)</Label>
              <Input type="number" value={configRow.points_expiry_days} min={30}
                onChange={e => setConfigRow(c => ({ ...c, points_expiry_days: Number(e.target.value) }))}
                className="h-9 text-sm" />
            </div>
          </div>
          <Separator />
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs">Redemption threshold (pts)</Label>
              <Input type="number" value={configRow.redemption_threshold} min={10}
                onChange={e => setConfigRow(c => ({ ...c, redemption_threshold: Number(e.target.value) }))}
                className="h-9 text-sm" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Redemption value (₹ per 100 pts)</Label>
              <Input type="number" value={configRow.redemption_value} min={1}
                onChange={e => setConfigRow(c => ({ ...c, redemption_value: Number(e.target.value) }))}
                className="h-9 text-sm" />
            </div>
          </div>
          <Separator />
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs">Referral bonus (pts)</Label>
              <Input type="number" value={configRow.referral_bonus}
                onChange={e => setConfigRow(c => ({ ...c, referral_bonus: Number(e.target.value) }))}
                className="h-9 text-sm" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Birthday multiplier</Label>
              <Input type="number" value={configRow.birthday_multiplier} min={1} max={10}
                onChange={e => setConfigRow(c => ({ ...c, birthday_multiplier: Number(e.target.value) }))}
                className="h-9 text-sm" />
            </div>
          </div>
        </div>
      </div>

      <div>
        <h3 className="text-sm font-semibold mb-3 flex items-center gap-2"><Crown className="size-3.5" /> Membership Tiers</h3>
        <div className="space-y-3">
          {tiers.map(tier => (
            <div key={tier.id} className="border rounded-xl p-4 bg-card space-y-3">
              <div className="flex items-center justify-between">
                <span className={cn("text-sm font-bold capitalize", TIER_COLORS[tier.name])}>{tier.label}</span>
                <span className="text-xs text-muted-foreground">{tier.multiplier}× points multiplier</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-[12px] text-muted-foreground">Min points to unlock</Label>
                  <Input type="number" value={tier.min_points} readOnly={tier.name === "bronze"}
                    onChange={e => setTiers(ts => ts.map(t => t.id === tier.id ? { ...t, min_points: Number(e.target.value) } : t))}
                    className="h-7 text-xs" />
                </div>
                <div className="space-y-1">
                  <Label className="text-[12px] text-muted-foreground">Points multiplier</Label>
                  <Input type="number" value={tier.multiplier} min={1} step={0.25}
                    onChange={e => setTiers(ts => ts.map(t => t.id === tier.id ? { ...t, multiplier: Number(e.target.value) } : t))}
                    className="h-7 text-xs" />
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {tier.perks.map(perk => (
                  <span key={perk} className="text-[12px] bg-muted px-2 py-0.5 rounded-full">{perk}</span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <Button onClick={handleSave} size="sm" className="h-8" disabled={saving}>
        {saving ? "Saving…" : "Save Loyalty Settings"}
      </Button>
    </div>
  );
}

// ─────────────────────────────────────────────
// Demo Data Section
// ─────────────────────────────────────────────
function DemoDataSection() {
  const { orgId, outletId } = useOrg();
  const [hasDemo, setHasDemo] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    hasDemoData(orgId).then(v => { setHasDemo(v); setLoading(false); });
  }, [orgId]);

  async function load() {
    setBusy(true);
    await loadDemoData(orgId, outletId);
    setHasDemo(true);
    toast.success("Demo data loaded!", { description: "12 customers and 25 orders added." });
    setBusy(false);
  }

  async function remove() {
    setBusy(true);
    await removeDemoData(orgId, outletId);
    setHasDemo(false);
    toast.success("Demo data removed");
    setBusy(false);
  }

  return (
    <div className="max-w-lg space-y-5">
      <div>
        <h2 className="text-sm font-semibold mb-1">Demo Data</h2>
        <p className="text-xs text-muted-foreground">
          Load realistic sample customers and orders so you can explore the app without waiting for real transactions.
          All demo records are tagged and can be removed cleanly at any time.
        </p>
      </div>

      <div className="border rounded-xl bg-card p-4 space-y-4">
        <div className="flex items-center gap-3">
          <div className={cn("size-2.5 rounded-full shrink-0", hasDemo ? "bg-emerald-500" : "bg-zinc-400")} />
          <div className="flex-1">
            <p className="text-xs font-medium">{hasDemo ? "Demo data is loaded" : "No demo data"}</p>
            <p className="text-[12px] text-muted-foreground">
              {hasDemo
                ? "12 customers · 25 orders · tagged as demo"
                : "Click below to populate your workspace with sample data."}
            </p>
          </div>
        </div>

        <div className="flex gap-2">
          {!hasDemo ? (
            <Button
              size="sm"
              className="h-8 gap-1.5 text-xs"
              onClick={load}
              disabled={busy || loading}
            >
              <Database className="size-3" />
              {busy ? "Loading…" : "Load Demo Data"}
            </Button>
          ) : (
            <>
              <Button
                size="sm"
                variant="outline"
                className="h-8 gap-1.5 text-xs"
                onClick={load}
                disabled={busy}
              >
                <RefreshCw className="size-3" />
                Reload
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-8 gap-1.5 text-xs text-destructive hover:text-destructive"
                onClick={remove}
                disabled={busy}
              >
                <Trash2 className="size-3" />
                {busy ? "Removing…" : "Remove Demo Data"}
              </Button>
            </>
          )}
        </div>
      </div>

      <div className="border rounded-xl bg-muted/30 p-4">
        <p className="text-xs font-medium mb-2">What gets loaded</p>
        <ul className="text-[13px] text-muted-foreground space-y-1">
          <li>• 12 customers with loyalty points, tiers, and visit history</li>
          <li>• 25 orders spread across the last 30 days</li>
          <li>• Mix of POS and QR orders, cash / card / UPI payments</li>
          <li>• All records flagged <code className="bg-muted px-1 rounded">is_demo = true</code> for safe removal</li>
        </ul>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// Main Page
// ─────────────────────────────────────────────
export default function SettingsPage() {
  const [activeSection, setActiveSection] = useState("org");
  const [notifications, setNotifications] = useState(
    Object.fromEntries(NOTIFICATIONS_CONFIG.map(n => [n.id, n.defaultOn]))
  );

  function handleSave() { toast.success("Settings saved successfully"); }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <Topbar title="Settings" subtitle="Organization configuration and preferences" />

      <div className="flex flex-col md:flex-row h-full overflow-hidden">
        {/* Section nav: horizontal chips on mobile, side list on md+ */}
        <div className="md:w-52 shrink-0 border-b md:border-b-0 md:border-r bg-muted/20 overflow-x-auto md:overflow-y-auto">
          <nav className="p-2 flex md:block gap-1 md:space-y-0.5 md:pt-3">
            {SECTIONS.map(s => {
              const Icon = s.icon;
              return (
                <button
                  key={s.id}
                  onClick={() => setActiveSection(s.id)}
                  className={cn(
                    "md:w-full shrink-0 whitespace-nowrap flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium transition-colors",
                    activeSection === s.id
                      ? "bg-foreground text-background"
                      : "text-muted-foreground hover:bg-muted"
                  )}
                >
                  <Icon className="size-3.5 shrink-0" />
                  {s.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 md:p-6">

          {activeSection === "org" && <><BusinessTypeCard /><OrgSection /></>}

          {activeSection === "team" && <TeamSection />}

          {activeSection === "demo" && <DemoDataSection />}

          {activeSection === "outlets" && (
            <div className="max-w-xl space-y-4">
              <h2 className="text-sm font-semibold">Outlet Configuration</h2>
              <p className="text-xs text-muted-foreground">Outlet management is wired to Supabase — multiple outlets can be added from here in a future update.</p>
              <div className="border rounded-xl p-4 bg-card">
                <p className="text-xs font-medium">Your current outlet is configured during initial setup.</p>
                <p className="text-[12px] text-muted-foreground mt-1">Contact support to add or rename outlets.</p>
              </div>
            </div>
          )}

          {activeSection === "taxes" && (
            <div className="max-w-lg space-y-6">
              <h2 className="text-sm font-semibold">Taxes & Fees</h2>
              <div className="border rounded-xl p-4 bg-card space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium">GST (Food & Beverages)</p>
                    <p className="text-[12px] text-muted-foreground">Standard GST rate on restaurant food & beverages</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Input defaultValue="5" className="h-7 text-xs w-20 text-right" />
                    <span className="text-xs text-muted-foreground">%</span>
                  </div>
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium">Service Charge</p>
                    <p className="text-[12px] text-muted-foreground">Optional service charge on dine-in orders</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch defaultChecked={false} className="scale-75" />
                    <Input defaultValue="0" disabled className="h-7 text-xs w-20 text-right opacity-50" />
                    <span className="text-xs text-muted-foreground">%</span>
                  </div>
                </div>
              </div>
              <Button onClick={handleSave} size="sm" className="h-8">Save Changes</Button>
            </div>
          )}

          {activeSection === "notifications" && (
            <div className="max-w-lg space-y-4">
              <h2 className="text-sm font-semibold">Notification Preferences</h2>
              <div className="border rounded-xl bg-card divide-y overflow-hidden">
                {NOTIFICATIONS_CONFIG.map(n => (
                  <div key={n.id} className="flex items-center justify-between px-4 py-3.5">
                    <div className="flex-1 min-w-0 pr-4">
                      <p className="text-xs font-medium">{n.label}</p>
                      <p className="text-[12px] text-muted-foreground mt-0.5">{n.desc}</p>
                    </div>
                    <Switch
                      checked={notifications[n.id]}
                      onCheckedChange={v => setNotifications(prev => ({ ...prev, [n.id]: v }))}
                      className="scale-75 shrink-0"
                    />
                  </div>
                ))}
              </div>
              <Button onClick={handleSave} size="sm" className="h-8">Save Preferences</Button>
            </div>
          )}

          {activeSection === "loyalty" && <LoyaltySettings />}

          {activeSection === "printing" && (
            <div className="flex flex-col items-center justify-center py-24 text-center">
              <div className="size-12 rounded-xl bg-muted flex items-center justify-center mb-4">
                <Printer className="size-5 text-muted-foreground" />
              </div>
              <p className="text-sm font-medium mb-1">Printer Settings</p>
              <p className="text-xs text-muted-foreground max-w-xs">
                Configure receipt templates, printer connections, and print settings per outlet.
              </p>
            </div>
          )}

          {activeSection === "integrations" && (
            <div className="max-w-lg space-y-4">
              <h2 className="text-sm font-semibold">Integrations</h2>
              <p className="text-xs text-muted-foreground">Connect external services to extend Restos OS.</p>
              {[
                { name: "Stripe",     desc: "Payment processing and invoicing",              status: "connected" },
                { name: "Twilio",     desc: "SMS alerts and staff notifications",             status: "available" },
                { name: "QuickBooks", desc: "Accounting and financial reporting sync",        status: "available" },
                { name: "Uber Eats",  desc: "Sync delivery orders directly to POS",          status: "available" },
                { name: "DoorDash",   desc: "Delivery platform integration",                 status: "available" },
              ].map(integration => (
                <div key={integration.name} className="border rounded-xl p-4 bg-card flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium">{integration.name}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{integration.desc}</p>
                  </div>
                  {integration.status === "connected" ? (
                    <div className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
                      <Check className="size-3.5" /> Connected
                    </div>
                  ) : (
                    <Button variant="outline" size="sm" className="h-7 text-xs">Connect</Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
