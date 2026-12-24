// Franchise module — types, constants, calculations and Supabase data access.
// Tables come from supabase/migrations/014_franchise.sql.

import { createClient } from "@/lib/supabase/client";
import { addDays, format, parseISO, startOfMonth, subMonths, addMonths } from "date-fns";

// ─── Enums / constants ────────────────────────────────────────────────────────

export type LeadStage =
  | "enquiry" | "qualified" | "interview" | "discovery" | "proposal"
  | "signed" | "onboarding" | "rejected" | "on_hold";
export type FranchiseFormat = "kiosk" | "qsr" | "dine_in" | "cloud_kitchen";
export type LeadSource = "website" | "referral" | "expo" | "broker" | "social" | "other";
export type ActivityType = "note" | "call" | "email" | "meeting" | "stage_change";
export type InterviewMode = "in_person" | "video" | "phone";
export type InterviewStatus = "scheduled" | "completed" | "cancelled" | "no_show";
export type Recommendation = "proceed" | "hold" | "reject";
export type FranchiseeStatus = "onboarding" | "active" | "suspended" | "terminated";
export type LocationStatus = "planned" | "fit_out" | "open" | "temporarily_closed" | "closed";
export type FeeStatus = "pending" | "partial" | "paid" | "waived";
export type RenewalStatus = "active" | "renewal_due" | "renewed" | "expired" | "terminated";
export type OnboardingPhase =
  | "legal" | "site" | "design" | "licences" | "equipment" | "staffing" | "menu" | "soft_launch" | "grand_opening";
export type TaskStatus = "todo" | "in_progress" | "done" | "blocked";
export type InvoiceStatus = "draft" | "sent" | "paid" | "overdue" | "void";
export type AuditType = "scheduled" | "surprise" | "follow_up";
export type AuditResult = "pass" | "conditional" | "fail";
export type ActionStatus = "none" | "open" | "closed";

export const PIPELINE_STAGES: { key: LeadStage; label: string; hint: string }[] = [
  { key: "enquiry",   label: "Enquiry",              hint: "New enquiry, not yet screened" },
  { key: "qualified", label: "Qualified",            hint: "Meets investment & profile criteria" },
  { key: "interview", label: "Interview",            hint: "Evaluation interview scheduled/held" },
  { key: "discovery", label: "Discovery Day / Site", hint: "Visited HQ/outlet, site under review" },
  { key: "proposal",  label: "Proposal & FDD",       hint: "Proposal and disclosure document shared" },
  { key: "signed",    label: "Agreement signed",     hint: "Signed — convert to franchisee" },
  { key: "onboarding",label: "Onboarding",           hint: "Converted; tracked under Onboarding" },
];
export const SIDE_STAGES: { key: LeadStage; label: string }[] = [
  { key: "on_hold",  label: "On hold" },
  { key: "rejected", label: "Rejected" },
];
export const ALL_STAGES = [...PIPELINE_STAGES, ...SIDE_STAGES.map(s => ({ ...s, hint: "" }))];
export const ACTIVE_PIPELINE: LeadStage[] = ["enquiry", "qualified", "interview", "discovery", "proposal"];
export const stageLabel = (s: string) => ALL_STAGES.find(x => x.key === s)?.label ?? s;

export const FORMATS: { key: FranchiseFormat; label: string; minInvestment: number }[] = [
  { key: "kiosk",         label: "Kiosk",          minInvestment: 1500000 },
  { key: "qsr",           label: "QSR",            minInvestment: 3500000 },
  { key: "dine_in",       label: "Dine-in",        minInvestment: 7500000 },
  { key: "cloud_kitchen", label: "Cloud kitchen",  minInvestment: 2000000 },
];
export const formatLabel = (f: string) => FORMATS.find(x => x.key === f)?.label ?? f;

export const SOURCES: { key: LeadSource; label: string }[] = [
  { key: "website", label: "Website" }, { key: "referral", label: "Referral" },
  { key: "expo", label: "Franchise expo" }, { key: "broker", label: "Broker / consultant" },
  { key: "social", label: "Social media" }, { key: "other", label: "Other" },
];
export const sourceLabel = (s: string) => SOURCES.find(x => x.key === s)?.label ?? s;

export const SCORE_CRITERIA = [
  { key: "score_financial",  label: "Financial capacity" },
  { key: "score_experience", label: "Business experience" },
  { key: "score_market",     label: "Local market knowledge" },
  { key: "score_commitment", label: "Operational commitment" },
  { key: "score_culture",    label: "Culture fit" },
] as const;
export type ScoreKey = typeof SCORE_CRITERIA[number]["key"];

export const PHASES: { key: OnboardingPhase; label: string }[] = [
  { key: "legal",         label: "Legal & agreement" },
  { key: "site",          label: "Site selection & lease" },
  { key: "design",        label: "Layout, design & fit-out" },
  { key: "licences",      label: "Licences & registrations" },
  { key: "equipment",     label: "Equipment & POS setup" },
  { key: "staffing",      label: "Staff hiring & training" },
  { key: "menu",          label: "Menu & supplier setup" },
  { key: "soft_launch",   label: "Soft launch" },
  { key: "grand_opening", label: "Grand opening" },
];
export const phaseLabel = (p: string) => PHASES.find(x => x.key === p)?.label ?? p;

/** Onboarding template — offset is days relative to the target opening date. */
export const ONBOARDING_TEMPLATE: { phase: OnboardingPhase; title: string; owner: string; offset: number }[] = [
  { phase: "legal", title: "Franchise agreement executed & notarised", owner: "Brand – Legal", offset: -120 },
  { phase: "legal", title: "Franchise fee & security deposit received", owner: "Brand – Finance", offset: -115 },
  { phase: "legal", title: "Franchisee entity, bank account & PAN in place", owner: "Franchisee", offset: -110 },
  { phase: "site", title: "Shortlist 3 sites in territory", owner: "Franchisee", offset: -105 },
  { phase: "site", title: "Site evaluation & approval visit", owner: "Brand – Expansion", offset: -95 },
  { phase: "site", title: "Lease / rent agreement signed", owner: "Franchisee", offset: -90 },
  { phase: "design", title: "Layout & drawings approved by brand", owner: "Brand – Projects", offset: -80 },
  { phase: "design", title: "Civil & interior fit-out complete", owner: "Franchisee", offset: -40 },
  { phase: "design", title: "Signage & brand elements installed", owner: "Brand – Projects", offset: -28 },
  { phase: "licences", title: "GST registration", owner: "Franchisee", offset: -75 },
  { phase: "licences", title: "FSSAI licence", owner: "Franchisee", offset: -60 },
  { phase: "licences", title: "Trade / Shops & Establishment licence", owner: "Franchisee", offset: -50 },
  { phase: "licences", title: "Fire NOC", owner: "Franchisee", offset: -35 },
  { phase: "licences", title: "Health / eating-house licence", owner: "Franchisee", offset: -35 },
  { phase: "equipment", title: "Kitchen equipment installed & tested", owner: "Brand – Projects", offset: -25 },
  { phase: "equipment", title: "Restos POS set up & outlet linked", owner: "Brand – IT", offset: -20 },
  { phase: "equipment", title: "Swiggy / Zomato listing live", owner: "Franchisee", offset: -10 },
  { phase: "staffing", title: "Store manager & crew hired", owner: "Franchisee", offset: -30 },
  { phase: "staffing", title: "Brand academy training completed", owner: "Brand – Training", offset: -20 },
  { phase: "staffing", title: "On-the-job training at company outlet", owner: "Brand – Training", offset: -12 },
  { phase: "menu", title: "Menu & territory pricing approved", owner: "Brand – Ops", offset: -20 },
  { phase: "menu", title: "Approved supplier accounts opened", owner: "Franchisee", offset: -18 },
  { phase: "menu", title: "Opening stock indent placed", owner: "Franchisee", offset: -7 },
  { phase: "soft_launch", title: "Mock service / trial run", owner: "Brand – Ops", offset: -5 },
  { phase: "soft_launch", title: "Soft launch (friends & family)", owner: "Franchisee", offset: -3 },
  { phase: "grand_opening", title: "Local launch marketing campaign", owner: "Brand – Marketing", offset: -10 },
  { phase: "grand_opening", title: "Grand opening", owner: "Franchisee", offset: 0 },
];

export const LOCATION_STATUSES: { key: LocationStatus; label: string }[] = [
  { key: "planned", label: "Planned" }, { key: "fit_out", label: "Fit-out" }, { key: "open", label: "Open" },
  { key: "temporarily_closed", label: "Temp. closed" }, { key: "closed", label: "Closed" },
];
export const locationStatusLabel = (s: string) => LOCATION_STATUSES.find(x => x.key === s)?.label ?? s;

// ─── Row types ────────────────────────────────────────────────────────────────

interface Base { id: string; organization_id: string; is_demo: boolean; created_at: string; }

export interface Lead extends Base {
  name: string; phone: string | null; email: string | null; city: string | null; state: string | null;
  preferred_territory: string | null; investment_capacity: number | null; format: FranchiseFormat;
  experience: string | null; source: LeadSource; score: number | null; stage: LeadStage;
  owner_name: string | null; notes: string | null; franchisee_id: string | null;
  stage_changed_at: string; updated_at: string;
}
export interface LeadActivity extends Base { lead_id: string; type: ActivityType; body: string; created_by: string | null; }
export interface Interview extends Base {
  lead_id: string; scheduled_at: string; interviewer: string | null; mode: InterviewMode; status: InterviewStatus;
  score_financial: number | null; score_experience: number | null; score_market: number | null;
  score_commitment: number | null; score_culture: number | null;
  recommendation: Recommendation | null; notes: string | null;
}
export interface Franchisee extends Base {
  lead_id: string | null; legal_name: string; contact_name: string; phone: string | null; email: string | null;
  city: string | null; state: string | null; gstin: string | null; status: FranchiseeStatus;
  target_opening_date: string | null; notes: string | null; updated_at: string;
}
export interface FranchiseLocation extends Base {
  franchisee_id: string; outlet_id: string | null; name: string; address: string | null; city: string | null;
  state: string | null; format: FranchiseFormat; status: LocationStatus; opened_on: string | null;
  area_sqft: number | null; seats: number | null;
}
export interface Agreement extends Base {
  franchisee_id: string; location_id: string | null; agreement_number: string | null; territory: string | null;
  franchise_fee: number; fee_paid_amount: number; fee_status: FeeStatus; royalty_pct: number; ad_fund_pct: number;
  security_deposit: number; term_years: number; signed_on: string | null; start_date: string | null;
  expiry_date: string | null; renewal_status: RenewalStatus; notes: string | null;
}
export interface OnboardingTask extends Base {
  franchisee_id: string; phase: OnboardingPhase; title: string; owner_name: string | null; due_date: string | null;
  status: TaskStatus; sort_order: number; completed_at: string | null; notes: string | null;
}
export interface SalesReport extends Base {
  location_id: string; period_month: string; gross_sales: number; orders_count: number; notes: string | null;
}
export interface RoyaltyInvoice extends Base {
  franchisee_id: string; location_id: string; invoice_number: string; period_month: string; gross_sales: number;
  royalty_pct: number; royalty_amount: number; ad_fund_pct: number; ad_fund_amount: number; gst_pct: number;
  gst_amount: number; total_amount: number; paid_amount: number; status: InvoiceStatus;
  issued_on: string | null; due_date: string | null; paid_on: string | null; notes: string | null;
}
export interface Audit extends Base {
  location_id: string; audit_date: string; auditor: string | null; audit_type: AuditType;
  score_food_safety: number; score_brand: number; score_cleanliness: number; score_customer: number;
  overall_score: number; result: AuditResult; issues: string | null; corrective_actions: string | null;
  action_status: ActionStatus; follow_up_date: string | null;
}
export interface OutletLite { id: string; name: string; city: string | null; }

/** One month of sales for a location — from a self-reported row or aggregated POS orders. */
export interface SalesRow {
  location_id: string; period_month: string; gross_sales: number; orders_count: number;
  source: "self_reported" | "pos_linked"; report_id: string | null;
}

export interface FranchiseData {
  leads: Lead[]; activities: LeadActivity[]; interviews: Interview[]; franchisees: Franchisee[];
  locations: FranchiseLocation[]; agreements: Agreement[]; tasks: OnboardingTask[];
  reports: SalesReport[]; invoices: RoyaltyInvoice[]; audits: Audit[]; outlets: OutletLite[];
  sales: SalesRow[];
}

export const EMPTY_DATA: FranchiseData = {
  leads: [], activities: [], interviews: [], franchisees: [], locations: [], agreements: [], tasks: [],
  reports: [], invoices: [], audits: [], outlets: [], sales: [],
};

// ─── Formatting & calculations ────────────────────────────────────────────────

export const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
/** Compact Indian format: ₹1.25 Cr, ₹12.4 L, ₹45.2k */
export function inrCompact(n: number) {
  const a = Math.abs(n), s = n < 0 ? "-" : "";
  if (a >= 1e7) return `${s}₹${(a / 1e7).toFixed(2)} Cr`;
  if (a >= 1e5) return `${s}₹${(a / 1e5).toFixed(1)} L`;
  if (a >= 1e3) return `${s}₹${(a / 1e3).toFixed(1)}k`;
  return `${s}₹${Math.round(a)}`;
}
export const monthKey = (d: Date) => format(startOfMonth(d), "yyyy-MM-dd");
export const monthLabel = (key: string) => format(parseISO(key), "MMM yy");
export const fmtDate = (d: string | null) => (d ? format(parseISO(d), "d MMM yyyy") : "—");
const round2 = (n: number) => Math.round(n * 100) / 100;

export function interviewAverage(iv: Interview): number | null {
  const vals = SCORE_CRITERIA.map(c => iv[c.key]).filter((v): v is number => typeof v === "number");
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
}

/** Heuristic 0-100 lead score: investment vs format minimum, experience, source, interview scorecard. */
export function suggestLeadScore(l: Pick<Lead, "investment_capacity" | "format" | "experience" | "source">, interviewAvg?: number | null) {
  const min = FORMATS.find(f => f.key === l.format)?.minInvestment ?? 3500000;
  const ratio = (l.investment_capacity ?? 0) / min;
  let s = Math.min(40, Math.round(ratio * 30));
  if (l.experience && l.experience.trim().length > 3) s += /restaurant|food|qsr|hotel|f&b|franchise/i.test(l.experience) ? 20 : 10;
  s += l.source === "referral" ? 15 : l.source === "expo" ? 10 : 5;
  if (interviewAvg) s += Math.round((interviewAvg / 5) * 25);
  else s += 10;
  return Math.max(0, Math.min(100, s));
}

export function auditOverall(a: Pick<Audit, "score_food_safety" | "score_brand" | "score_cleanliness" | "score_customer">) {
  // Food safety is weighted highest, as in most QSR audit formats
  return round2(a.score_food_safety * 0.35 + a.score_brand * 0.25 + a.score_cleanliness * 0.25 + a.score_customer * 0.15);
}
export function auditResult(overall: number, foodSafety: number): AuditResult {
  if (foodSafety < 60 || overall < 70) return "fail";
  return overall >= 85 ? "pass" : "conditional";
}

export function computeInvoice(gross: number, royaltyPct: number, adPct: number, gstPct = 18) {
  const royalty = round2(gross * royaltyPct / 100);
  const ad = round2(gross * adPct / 100);
  const gst = round2((royalty + ad) * gstPct / 100);
  return { royalty_amount: royalty, ad_fund_amount: ad, gst_amount: gst, total_amount: round2(royalty + ad + gst) };
}

/** Status as shown to users: a sent invoice past its due date is overdue. */
export function invoiceStatus(inv: RoyaltyInvoice, today: string): InvoiceStatus {
  if (inv.status === "sent" && inv.due_date && inv.due_date < today) return "overdue";
  return inv.status;
}
export const invoiceOutstanding = (inv: RoyaltyInvoice) =>
  inv.status === "void" || inv.status === "draft" ? 0 : Math.max(0, inv.total_amount - inv.paid_amount);

/** Agreement for a location (location-specific first, else the franchisee's latest). */
export function agreementFor(d: FranchiseData, loc: FranchiseLocation): Agreement | undefined {
  return d.agreements.find(a => a.location_id === loc.id)
    ?? d.agreements.filter(a => a.franchisee_id === loc.franchisee_id && !a.location_id)
      .sort((a, b) => (b.start_date ?? "").localeCompare(a.start_date ?? ""))[0];
}

export function latestAudit(audits: Audit[], locationId: string): Audit | undefined {
  return audits.filter(a => a.location_id === locationId).sort((a, b) => b.audit_date.localeCompare(a.audit_date))[0];
}

export function taskProgress(tasks: OnboardingTask[]) {
  const done = tasks.filter(t => t.status === "done").length;
  return { done, total: tasks.length, pct: tasks.length ? Math.round((done / tasks.length) * 100) : 0 };
}

function buildSales(locations: FranchiseLocation[], reports: SalesReport[],
  orders: { outlet_id: string; total: number | null; created_at: string }[]): SalesRow[] {
  const rows: SalesRow[] = [];
  const linked = new Map<string, string>(); // outlet_id -> location_id
  for (const l of locations) if (l.outlet_id) linked.set(l.outlet_id, l.id);
  const agg = new Map<string, SalesRow>();
  for (const o of orders) {
    const loc = linked.get(o.outlet_id);
    if (!loc) continue;
    const m = monthKey(new Date(o.created_at));
    const k = `${loc}|${m}`;
    const r = agg.get(k) ?? { location_id: loc, period_month: m, gross_sales: 0, orders_count: 0, source: "pos_linked" as const, report_id: null };
    r.gross_sales += Number(o.total ?? 0); r.orders_count += 1;
    agg.set(k, r);
  }
  rows.push(...agg.values());
  for (const r of reports) {
    if (agg.has(`${r.location_id}|${r.period_month}`)) continue; // POS data wins
    rows.push({ location_id: r.location_id, period_month: r.period_month, gross_sales: Number(r.gross_sales),
      orders_count: r.orders_count, source: "self_reported", report_id: r.id });
  }
  return rows;
}

// ─── Loading ──────────────────────────────────────────────────────────────────

export class MigrationMissingError extends Error {}

const num = <T>(rows: T[], keys: (keyof T)[]) =>
  rows.map(r => { const o = { ...r }; for (const k of keys) if (o[k] != null) (o[k] as unknown) = Number(o[k]); return o; });

export async function loadFranchiseData(orgId: string): Promise<FranchiseData> {
  const sb = createClient();
  const q = (t: string) => sb.from(t).select("*").eq("organization_id", orgId);
  const [leads, acts, ivs, frs, locs, agrs, tasks, reps, invs, auds, outlets] = await Promise.all([
    q("franchise_leads").order("created_at", { ascending: false }),
    q("franchise_lead_activities").order("created_at", { ascending: false }),
    q("franchise_interviews").order("scheduled_at", { ascending: false }),
    q("franchisees").order("created_at", { ascending: true }),
    q("franchise_locations").order("created_at", { ascending: true }),
    q("franchise_agreements"),
    q("franchise_onboarding_tasks").order("sort_order", { ascending: true }),
    q("franchise_sales_reports"),
    q("franchise_royalty_invoices").order("period_month", { ascending: false }),
    q("franchise_audits").order("audit_date", { ascending: false }),
    sb.from("outlets").select("id, name, city").eq("organization_id", orgId),
  ]);
  const err = leads.error ?? frs.error ?? locs.error;
  if (err) {
    if (err.code === "42P01" || err.code === "PGRST205" || /does not exist|schema cache/i.test(err.message)) {
      throw new MigrationMissingError("Franchise tables missing — run supabase/migrations/014_franchise.sql");
    }
    throw new Error(err.message);
  }
  const locations = num((locs.data ?? []) as FranchiseLocation[], ["area_sqft", "seats"]);
  const reports = num((reps.data ?? []) as SalesReport[], ["gross_sales", "orders_count"]);

  // Linked outlets: aggregate real POS orders for the last 12 months
  const outletIds = locations.map(l => l.outlet_id).filter((x): x is string => !!x);
  let orders: { outlet_id: string; total: number | null; created_at: string }[] = [];
  if (outletIds.length) {
    const since = startOfMonth(subMonths(new Date(), 11)).toISOString();
    const { data } = await sb.from("orders").select("outlet_id, total, created_at")
      .in("outlet_id", outletIds).not("status", "in", "(draft,cancelled)").gte("created_at", since).limit(20000);
    orders = (data ?? []) as typeof orders;
  }

  return {
    leads: num((leads.data ?? []) as Lead[], ["investment_capacity", "score"]),
    activities: (acts.data ?? []) as LeadActivity[],
    interviews: (ivs.data ?? []) as Interview[],
    franchisees: (frs.data ?? []) as Franchisee[],
    locations,
    agreements: num((agrs.data ?? []) as Agreement[],
      ["franchise_fee", "fee_paid_amount", "royalty_pct", "ad_fund_pct", "security_deposit", "term_years"]),
    tasks: (tasks.data ?? []) as OnboardingTask[],
    reports,
    invoices: num((invs.data ?? []) as RoyaltyInvoice[],
      ["gross_sales", "royalty_pct", "royalty_amount", "ad_fund_pct", "ad_fund_amount", "gst_pct", "gst_amount", "total_amount", "paid_amount"]),
    audits: num((auds.data ?? []) as Audit[],
      ["score_food_safety", "score_brand", "score_cleanliness", "score_customer", "overall_score"]),
    outlets: (outlets.data ?? []) as OutletLite[],
    sales: buildSales(locations, reports, orders),
  };
}

/** Daily POS sales for a linked outlet (last N days). */
export async function getDailyOutletSales(outletId: string, days = 30) {
  const sb = createClient();
  const since = addDays(new Date(), -(days - 1)); since.setHours(0, 0, 0, 0);
  const { data } = await sb.from("orders").select("total, created_at").eq("outlet_id", outletId)
    .not("status", "in", "(draft,cancelled)").gte("created_at", since.toISOString());
  const m = new Map<string, number>();
  for (let i = 0; i < days; i++) m.set(format(addDays(since, i), "yyyy-MM-dd"), 0);
  for (const o of data ?? []) {
    const k = format(new Date(o.created_at as string), "yyyy-MM-dd");
    if (m.has(k)) m.set(k, (m.get(k) ?? 0) + Number(o.total ?? 0));
  }
  return [...m.entries()].map(([day, sales]) => ({ day, sales }));
}

// ─── Mutations ────────────────────────────────────────────────────────────────

type Payload<T> = Partial<Omit<T, "id" | "organization_id" | "created_at">>;

async function must<T>(p: PromiseLike<{ data: T | null; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await p;
  if (error) throw new Error(error.message);
  return data as T;
}
const ins = <T>(table: string, orgId: string, row: object) =>
  must<T>(createClient().from(table).insert({ ...row, organization_id: orgId }).select().single());
const upd = <T>(table: string, id: string, patch: object) =>
  must<T>(createClient().from(table).update(patch).eq("id", id).select().single());
const del = (table: string, id: string) => must(createClient().from(table).delete().eq("id", id));

// Leads
export const createLead = (orgId: string, p: Payload<Lead>) => ins<Lead>("franchise_leads", orgId, p);
export const updateLead = (id: string, p: Payload<Lead>) =>
  upd<Lead>("franchise_leads", id, { ...p, updated_at: new Date().toISOString() });
export const deleteLead = (id: string) => del("franchise_leads", id);
export async function moveLeadStage(orgId: string, lead: Lead, stage: LeadStage, by: string | null) {
  if (lead.stage === stage) return lead;
  const updated = await updateLead(lead.id, { stage, stage_changed_at: new Date().toISOString() });
  await addLeadActivity(orgId, lead.id, "stage_change", `Moved from ${stageLabel(lead.stage)} to ${stageLabel(stage)}`, by);
  return updated;
}
export const addLeadActivity = (orgId: string, leadId: string, type: ActivityType, body: string, by: string | null) =>
  ins<LeadActivity>("franchise_lead_activities", orgId, { lead_id: leadId, type, body, created_by: by });

// Interviews
export const createInterview = (orgId: string, p: Payload<Interview>) => ins<Interview>("franchise_interviews", orgId, p);
export const updateInterview = (id: string, p: Payload<Interview>) => upd<Interview>("franchise_interviews", id, p);
export const deleteInterview = (id: string) => del("franchise_interviews", id);

// Franchisees (+ onboarding checklist seeded from the template)
export function templateTasks(orgId: string, franchiseeId: string, targetOpening: string | null, isDemo = false) {
  const target = targetOpening ? parseISO(targetOpening) : addDays(new Date(), 120);
  return ONBOARDING_TEMPLATE.map((t, i) => ({
    organization_id: orgId, franchisee_id: franchiseeId, phase: t.phase, title: t.title, owner_name: t.owner,
    due_date: format(addDays(target, t.offset), "yyyy-MM-dd"), status: "todo" as TaskStatus, sort_order: i, is_demo: isDemo,
  }));
}
export async function createFranchisee(orgId: string, p: Payload<Franchisee>, seedChecklist = true) {
  const f = await ins<Franchisee>("franchisees", orgId, p);
  if (seedChecklist) await must(createClient().from("franchise_onboarding_tasks").insert(templateTasks(orgId, f.id, f.target_opening_date)));
  return f;
}
export const updateFranchisee = (id: string, p: Payload<Franchisee>) =>
  upd<Franchisee>("franchisees", id, { ...p, updated_at: new Date().toISOString() });
export const deleteFranchisee = (id: string) => del("franchisees", id);

// Locations / agreements
export const createLocation = (orgId: string, p: Payload<FranchiseLocation>) => ins<FranchiseLocation>("franchise_locations", orgId, p);
export const updateLocation = (id: string, p: Payload<FranchiseLocation>) => upd<FranchiseLocation>("franchise_locations", id, p);
export const deleteLocation = (id: string) => del("franchise_locations", id);
export const createAgreement = (orgId: string, p: Payload<Agreement>) => ins<Agreement>("franchise_agreements", orgId, p);
export const updateAgreement = (id: string, p: Payload<Agreement>) => upd<Agreement>("franchise_agreements", id, p);
export const deleteAgreement = (id: string) => del("franchise_agreements", id);

// Onboarding tasks
export const createTask = (orgId: string, p: Payload<OnboardingTask>) => ins<OnboardingTask>("franchise_onboarding_tasks", orgId, p);
export const updateTask = (id: string, p: Payload<OnboardingTask>) => upd<OnboardingTask>("franchise_onboarding_tasks", id, {
  ...p, ...(p.status ? { completed_at: p.status === "done" ? new Date().toISOString() : null } : {}),
});
export const deleteTask = (id: string) => del("franchise_onboarding_tasks", id);
export async function seedChecklist(orgId: string, franchiseeId: string, target: string | null) {
  await must(createClient().from("franchise_onboarding_tasks").insert(templateTasks(orgId, franchiseeId, target)));
}

// Sales reports (upsert per location+month)
export const saveSalesReport = (orgId: string, p: { location_id: string; period_month: string; gross_sales: number; orders_count: number; notes?: string | null }) =>
  must<SalesReport>(createClient().from("franchise_sales_reports")
    .upsert({ ...p, organization_id: orgId }, { onConflict: "location_id,period_month" }).select().single());
export const deleteSalesReport = (id: string) => del("franchise_sales_reports", id);

// Royalty invoices
export const updateInvoice = (id: string, p: Payload<RoyaltyInvoice>) => upd<RoyaltyInvoice>("franchise_royalty_invoices", id, p);
export const deleteInvoice = (id: string) => del("franchise_royalty_invoices", id);

/** Create draft statements for a month for every location with sales and an agreement. Returns count created. */
export async function generateRoyaltyInvoices(orgId: string, d: FranchiseData, period: string, today: string) {
  const existing = new Set(d.invoices.filter(i => i.period_month === period).map(i => i.location_id));
  const rows = [];
  let seq = d.invoices.length + 1;
  for (const loc of d.locations) {
    if (existing.has(loc.id)) continue;
    const sale = d.sales.find(s => s.location_id === loc.id && s.period_month === period);
    const ag = agreementFor(d, loc);
    if (!sale || !ag || sale.gross_sales <= 0) continue;
    const calc = computeInvoice(sale.gross_sales, ag.royalty_pct, ag.ad_fund_pct);
    rows.push({
      organization_id: orgId, franchisee_id: loc.franchisee_id, location_id: loc.id,
      invoice_number: `ROY-${period.slice(0, 7).replace("-", "")}-${String(seq++).padStart(3, "0")}`,
      period_month: period, gross_sales: sale.gross_sales, royalty_pct: ag.royalty_pct, ad_fund_pct: ag.ad_fund_pct,
      gst_pct: 18, ...calc, status: "draft", issued_on: today,
      due_date: format(addDays(addMonths(parseISO(period), 1), 9), "yyyy-MM-dd"), // 10th of following month
    });
  }
  if (rows.length) await must(createClient().from("franchise_royalty_invoices").insert(rows));
  return rows.length;
}

// Audits
export const createAudit = (orgId: string, p: Payload<Audit>) => ins<Audit>("franchise_audits", orgId, p);
export const updateAudit = (id: string, p: Payload<Audit>) => upd<Audit>("franchise_audits", id, p);
export const deleteAudit = (id: string) => del("franchise_audits", id);

