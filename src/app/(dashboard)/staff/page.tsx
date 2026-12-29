"use client";

import { useState, useEffect, useMemo } from "react";
import { Topbar } from "@/components/layout/topbar";
import { useOrg } from "@/contexts/org-context";
import { getStaff, updateStaffRole, setStaffActive, getPendingInvitations, createInvitation, cancelInvitation } from "@/lib/crud";
import { ROLE_LABELS, ROLE_COLORS } from "@/hooks/use-role";
import { cn } from "@/lib/utils";
import { SearchExpand } from "@/components/ui/search-expand";
import { Search, UserPlus, X, Mail, Users, UserCheck, UserX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { format } from "date-fns";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

const ROLES = ["owner", "manager", "cashier", "server", "chef", "station", "inventory_manager", "marketing_manager"];

interface StaffMember {
  id: string; name: string; role: string; email: string | null;
  is_active: boolean; created_at: string; outlet_id: string;
}

interface Invite {
  id: string; email: string; role: string; created_at: string; expires_at: string;
}

function Avatar({ name }: { name: string }) {
  const initials = name.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();
  return (
    <div className="size-7 rounded-full bg-foreground/10 border flex items-center justify-center text-[12px] font-semibold shrink-0">
      {initials}
    </div>
  );
}

export default function StaffPage() {
  const { orgId, outletId, staffId, role: myRole } = useOrg();
  const isOwner = myRole === "owner" || myRole === "manager";

  const [staff, setStaff]       = useState<StaffMember[]>([]);
  const [invites, setInvites]   = useState<Invite[]>([]);
  const [loading, setLoading]   = useState(true);
  const [search, setSearch]     = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [showInvite, setShowInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole]   = useState("cashier");
  const [inviting, setInviting] = useState(false);

  async function load() {
    const [s, i] = await Promise.all([getStaff(orgId), getPendingInvitations(orgId)]);
    setStaff(s as StaffMember[]);
    setInvites(i as Invite[]);
    setLoading(false);
  }

  useEffect(() => { load(); }, [orgId]);

  const filtered = useMemo(() => staff.filter(u => {
    const q = search.toLowerCase();
    const matchSearch = u.name.toLowerCase().includes(q) || (u.email ?? "").toLowerCase().includes(q);
    const matchRole = roleFilter === "all" || u.role === roleFilter;
    return matchSearch && matchRole;
  }), [staff, search, roleFilter]);

  async function handleRoleChange(id: string, newRole: string) {
    const err = await updateStaffRole(id, newRole);
    if (err) toast.error("Role update failed");
    else { toast.success("Role updated"); load(); }
  }

  async function handleToggleActive(id: string, active: boolean) {
    const err = await setStaffActive(id, !active);
    if (err) toast.error("Update failed");
    else { toast.success(!active ? "Staff activated" : "Staff deactivated"); load(); }
  }

  async function handleInvite() {
    if (!inviteEmail.trim()) return;
    setInviting(true);
    const { error } = await createInvitation({
      organization_id: orgId,
      outlet_id: outletId,
      email: inviteEmail.trim().toLowerCase(),
      role: inviteRole,
      invited_by: staffId,
    });
    if (error) {
      toast.error("Failed: " + error.message);
    } else {
      toast.success(`Invite sent to ${inviteEmail}`, {
        description: "They join your org when they sign up with this email.",
      });
      setInviteEmail(""); setShowInvite(false); await load();
    }
    setInviting(false);
  }

  async function handleCancelInvite(id: string) {
    const err = await cancelInvitation(id);
    if (err) toast.error("Failed");
    else { toast.success("Invitation cancelled"); load(); }
  }

  const activeCount = staff.filter(s => s.is_active).length;

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <Topbar title="Staff" subtitle={loading ? "Loading…" : `${activeCount} active · ${staff.length} total`}>
        {isOwner && (
          <Button size="sm" className="h-8 gap-1.5 text-xs" onClick={() => setShowInvite(true)}>
            <UserPlus className="size-3" /> Invite Staff
          </Button>
        )}
      </Topbar>

      <div className="flex-1 overflow-y-auto p-6 space-y-5">

        {/* Stats */}
        {!loading && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: "Total Staff",    value: staff.length },
              { label: "Active",         value: activeCount, green: true },
              { label: "Pending Invites", value: invites.length, highlight: true },
              { label: "My Role",        value: ROLE_LABELS[myRole] ?? myRole },
            ].map(s => (
              <div key={s.label} className="border rounded-xl p-4 bg-card">
                <div className="text-xs text-muted-foreground mb-1">{s.label}</div>
                <div className={cn("text-2xl font-bold",
                  s.green && "text-emerald-600 dark:text-emerald-400",
                  s.highlight && invites.length > 0 && "text-amber-600 dark:text-amber-400"
                )}>{s.value}</div>
              </div>
            ))}
          </div>
        )}

        {/* Filters */}
        <div className="flex items-center gap-2">
          <SearchExpand value={search} onChange={setSearch} placeholder="Search staff…" collapsedWidth="11rem" expandedWidth="20rem" />
          <Select value={roleFilter} onValueChange={setRoleFilter}>
            <SelectTrigger className="w-44 h-8 text-xs">
              <SelectValue placeholder="All roles" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All roles</SelectItem>
              {ROLES.map(r => <SelectItem key={r} value={r}>{ROLE_LABELS[r]}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        {/* Staff table */}
        {loading ? (
          <div className="flex items-center justify-center py-16 text-xs text-muted-foreground">Loading team…</div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="size-14 rounded-2xl bg-muted flex items-center justify-center mb-4">
              <Users className="size-6 text-muted-foreground" />
            </div>
            <p className="text-sm font-medium mb-1">{staff.length === 0 ? "No team members yet" : "No results"}</p>
            {isOwner && staff.length === 0 && (
              <Button size="sm" className="h-8 gap-1.5 text-xs mt-3" onClick={() => setShowInvite(true)}>
                <UserPlus className="size-3" /> Invite First Member
              </Button>
            )}
          </div>
        ) : (
          <div className="border rounded-xl bg-card overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/30">
                  <th className="text-left px-5 py-2.5 text-xs font-medium text-muted-foreground">Name</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Role</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground hidden lg:table-cell">Joined</th>
                  <th className="text-right px-5 py-2.5 text-xs font-medium text-muted-foreground">Status</th>
                  {isOwner && <th className="w-20 px-3 py-2.5" />}
                </tr>
              </thead>
              <tbody className="divide-y">
                {filtered.map(member => {
                  const isMe = member.id === staffId;
                  return (
                    <tr key={member.id} className={cn("hover:bg-muted/20 transition-colors", !member.is_active && "opacity-50")}>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={member.name} />
                          <div>
                            <p className="text-xs font-medium">{member.name} {isMe && <span className="text-muted-foreground">(you)</span>}</p>
                            <p className="text-[12px] text-muted-foreground">{member.email ?? "—"}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {isOwner && !isMe ? (
                          <select value={member.role} onChange={e => handleRoleChange(member.id, e.target.value)}
                            aria-label={`Role for ${member.name}`}
                            className="text-[12px] bg-muted border-0 rounded px-1.5 py-1 outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer">
                            {ROLES.map(r => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
                          </select>
                        ) : (
                          <span className={cn("text-[12px] font-medium px-2 py-0.5 rounded-full whitespace-nowrap", ROLE_COLORS[member.role])}>
                            {ROLE_LABELS[member.role] ?? member.role}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground hidden lg:table-cell">
                        {format(new Date(member.created_at), "MMM yyyy")}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <span className={cn("inline-flex items-center gap-1 text-[12px] font-medium px-2 py-0.5 rounded-full whitespace-nowrap",
                          member.is_active
                            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400"
                            : "bg-muted text-muted-foreground"
                        )}>
                          <span className={cn("size-1.5 rounded-full", member.is_active ? "bg-emerald-500" : "bg-zinc-400")} />
                          {member.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>
                      {isOwner && (
                        <td className="px-3 py-3">
                          {!isMe && (
                            <button onClick={() => handleToggleActive(member.id, member.is_active)}
                              className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                              title={member.is_active ? "Deactivate" : "Activate"}
                              aria-label={`${member.is_active ? "Deactivate" : "Activate"} ${member.name}`}>
                              {member.is_active ? <UserX className="size-3.5" aria-hidden="true" /> : <UserCheck className="size-3.5" aria-hidden="true" />}
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pending invitations */}
        {invites.length > 0 && (
          <div>
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-3">Pending Invitations</h3>
            <div className="border rounded-xl bg-card divide-y overflow-hidden">
              {invites.map(inv => (
                <div key={inv.id} className="flex items-center gap-3 px-5 py-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium">{inv.email}</p>
                    <p className="text-[12px] text-muted-foreground">
                      {ROLE_LABELS[inv.role] ?? inv.role} · Expires {format(new Date(inv.expires_at), "MMM d")}
                    </p>
                  </div>
                  <span className="text-[12px] bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 px-2 py-0.5 rounded-full whitespace-nowrap">Pending</span>
                  {isOwner && (
                    <button onClick={() => handleCancelInvite(inv.id)} aria-label={`Cancel invitation for ${inv.email}`} className="text-muted-foreground hover:text-destructive transition-colors">
                      <X className="size-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Invite panel */}
      {showInvite && (
        <>
          <div className="fixed inset-0 z-40 bg-black/20" onClick={() => setShowInvite(false)} />
          <div className="fixed right-0 top-0 h-full w-80 z-50 bg-background border-l flex flex-col shadow-xl">
            <div className="flex items-center justify-between px-4 py-3 border-b shrink-0">
              <h3 className="text-sm font-semibold">Invite Team Member</h3>
              <button onClick={() => setShowInvite(false)} aria-label="Close" className="text-muted-foreground hover:text-foreground"><X className="size-4" aria-hidden="true" /></button>
            </div>
            <div className="flex-1 p-4 space-y-4">
              <div className="space-y-1.5">
                <Label className="text-xs">Email address *</Label>
                <Input type="email" autoFocus value={inviteEmail}
                  onChange={e => setInviteEmail(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && handleInvite()}
                  placeholder="staff@restaurant.com" className="h-9 text-sm" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Role</Label>
                <select value={inviteRole} onChange={e => setInviteRole(e.target.value)}
                  className="w-full text-sm bg-muted rounded-lg px-3 py-2 border-0 outline-none focus:ring-1 focus:ring-ring">
                  {ROLES.filter(r => r !== "owner").map(r => (
                    <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                  ))}
                </select>
              </div>
              <p className="text-[13px] text-muted-foreground bg-muted/50 rounded-lg p-3">
                The invited person signs up at <strong>/login</strong> with this exact email — they'll automatically join your organisation with the selected role.
              </p>
            </div>
            <div className="p-4 border-t shrink-0 flex gap-2">
              <Button size="sm" className="flex-1 h-8 text-xs gap-1.5" onClick={handleInvite} disabled={inviting || !inviteEmail.trim()}>
                <Mail className="size-3" /> {inviting ? "Sending…" : "Send Invite"}
              </Button>
              <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => setShowInvite(false)}>Cancel</Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
