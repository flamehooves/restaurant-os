// Sample franchise network (Indian QSR/casual-dining brand). Every row is marked is_demo = true.
import { createClient } from "@/lib/supabase/client";
import { addDays, addMonths, format, startOfMonth, subMonths, getDaysInMonth } from "date-fns";
import {
  auditOverall, auditResult, computeInvoice, templateTasks,
  type LeadStage, type FranchiseFormat, type LeadSource, type TaskStatus,
} from "./franchise";

const TABLES_CHILD_FIRST = [
  "franchise_audits", "franchise_royalty_invoices", "franchise_sales_reports", "franchise_onboarding_tasks",
  "franchise_agreements", "franchise_locations", "franchise_interviews", "franchise_lead_activities",
];

// Small seeded RNG so the sample network looks the same each time
function rng(seed: number) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}
const ymd = (d: Date) => format(d, "yyyy-MM-dd");

async function insert<T>(table: string, rows: object[]): Promise<T[]> {
  if (!rows.length) return [];
  const { data, error } = await createClient().from(table).insert(rows).select();
  if (error) throw new Error(`${table}: ${error.message}`);
  return (data ?? []) as T[];
}

type LeadSeed = {
  name: string; phone: string; email: string; city: string; state: string; territory: string; inv: number;
  format: FranchiseFormat; exp: string; source: LeadSource; score: number; stage: LeadStage; daysAgo: number;
};
const LEADS: LeadSeed[] = [
  { name: "Aditya Kulkarni", phone: "9822011456", email: "aditya.k@gmail.com", city: "Nagpur", state: "Maharashtra", territory: "Nagpur – Dharampeth", inv: 4000000, format: "qsr", exp: "Runs 2 bakery outlets for 6 years", source: "website", score: 0, stage: "enquiry", daysAgo: 2 },
  { name: "Fatima Sheikh", phone: "9867123409", email: "fatima.sheikh@outlook.com", city: "Bhopal", state: "Madhya Pradesh", territory: "Bhopal – MP Nagar", inv: 1800000, format: "kiosk", exp: "Retail apparel store owner", source: "social", score: 0, stage: "enquiry", daysAgo: 4 },
  { name: "Harpreet Singh Bedi", phone: "9815567230", email: "harpreet.bedi@gmail.com", city: "Ludhiana", state: "Punjab", territory: "Ludhiana – Sarabha Nagar", inv: 9000000, format: "dine_in", exp: "Owns a banquet hall and a dhaba franchise", source: "expo", score: 0, stage: "qualified", daysAgo: 12 },
  { name: "Lakshmi Narayanan", phone: "9840098123", email: "lakshmi.n@yahoo.com", city: "Chennai", state: "Tamil Nadu", territory: "Chennai – OMR", inv: 3800000, format: "qsr", exp: "Ex-ops manager at a QSR chain, 9 years", source: "referral", score: 0, stage: "qualified", daysAgo: 15 },
  { name: "Rohan Desai", phone: "9898012377", email: "rohan.desai@gmail.com", city: "Surat", state: "Gujarat", territory: "Surat – Vesu", inv: 4500000, format: "qsr", exp: "Family textile business; new to F&B", source: "broker", score: 0, stage: "interview", daysAgo: 21 },
  { name: "Sneha Bhattacharya", phone: "9831145620", email: "sneha.b@gmail.com", city: "Kolkata", state: "West Bengal", territory: "Kolkata – Salt Lake", inv: 8500000, format: "dine_in", exp: "Runs a cafe in Park Street for 4 years", source: "website", score: 0, stage: "discovery", daysAgo: 30 },
  { name: "Vivek Malhotra", phone: "9811203344", email: "vivek.malhotra@gmail.com", city: "Gurugram", state: "Haryana", territory: "Gurugram – Golf Course Rd", inv: 2500000, format: "cloud_kitchen", exp: "Operates 3 cloud kitchen brands", source: "referral", score: 0, stage: "proposal", daysAgo: 38 },
  { name: "Kavya Rathore", phone: "9829011288", email: "kavya.rathore@gmail.com", city: "Jaipur", state: "Rajasthan", territory: "Jaipur – C-Scheme", inv: 8000000, format: "dine_in", exp: "Hotel management graduate; family runs a heritage hotel", source: "expo", score: 0, stage: "signed", daysAgo: 55 },
  { name: "Manoj Tiwari", phone: "9415023311", email: "manoj.t@rediffmail.com", city: "Kanpur", state: "Uttar Pradesh", territory: "Kanpur – Swaroop Nagar", inv: 1200000, format: "qsr", exp: "", source: "website", score: 0, stage: "rejected", daysAgo: 40 },
  { name: "Divya Menon", phone: "9946012235", email: "divya.menon@gmail.com", city: "Thiruvananthapuram", state: "Kerala", territory: "Trivandrum – Technopark", inv: 3600000, format: "qsr", exp: "IT professional, plans to exit job in 6 months", source: "social", score: 0, stage: "on_hold", daysAgo: 45 },
];

type FrSeed = {
  legal: string; contact: string; phone: string; email: string; city: string; state: string; gstin: string;
  status: "active" | "onboarding"; openedMonthsAgo: number | null; targetDays: number | null;
  locations: { name: string; address: string; format: FranchiseFormat; base: number; trend: number; sqft: number; seats: number }[];
  fee: number; royalty: number; ad: number; deposit: number; startYearsAgo: number; term: number;
};
const FRANCHISEES: FrSeed[] = [
  { legal: "Sharma Foods Pvt Ltd", contact: "Ankit Sharma", phone: "9850012345", email: "ankit@sharmafoods.in", city: "Pune", state: "Maharashtra", gstin: "27AAKCS1234M1Z5", status: "active", openedMonthsAgo: 30, targetDays: null,
    locations: [{ name: "Pune – Koregaon Park", address: "Lane 6, Koregaon Park, Pune 411001", format: "dine_in", base: 1850000, trend: 0.02, sqft: 2400, seats: 70 }],
    fee: 1500000, royalty: 6, ad: 2, deposit: 500000, startYearsAgo: 2.7, term: 9 },
  { legal: "Coastal Bites LLP", contact: "Meera Pillai", phone: "9895023456", email: "meera@coastalbites.in", city: "Kochi", state: "Kerala", gstin: "32AAMFC5678K1Z2", status: "active", openedMonthsAgo: 20, targetDays: null,
    locations: [{ name: "Kochi – Edappally", address: "Near Lulu Mall, Edappally, Kochi 682024", format: "qsr", base: 1150000, trend: 0.015, sqft: 1200, seats: 32 }],
    fee: 1000000, royalty: 6, ad: 2, deposit: 300000, startYearsAgo: 1.8, term: 9 },
  { legal: "Gupta Hospitality", contact: "Rajesh Gupta", phone: "9839034567", email: "rajesh@guptahospitality.in", city: "Lucknow", state: "Uttar Pradesh", gstin: "09ABCPG9012L1Z8", status: "active", openedMonthsAgo: 14, targetDays: null,
    locations: [{ name: "Lucknow – Gomti Nagar", address: "Vibhuti Khand, Gomti Nagar, Lucknow 226010", format: "qsr", base: 820000, trend: -0.05, sqft: 1100, seats: 28 }],
    fee: 1000000, royalty: 6, ad: 2, deposit: 300000, startYearsAgo: 1.3, term: 9 },
  { legal: "Deccan Flavours Pvt Ltd", contact: "Srinivas Rao", phone: "9849045678", email: "srinivas@deccanflavours.in", city: "Hyderabad", state: "Telangana", gstin: "36AAECD3456P1Z1", status: "active", openedMonthsAgo: 104, targetDays: null,
    locations: [
      { name: "Hyderabad – Gachibowli (Cloud)", address: "DLF Cyber City Road, Gachibowli 500032", format: "cloud_kitchen", base: 950000, trend: 0.03, sqft: 600, seats: 0 },
      { name: "Hyderabad – Hitech City Kiosk", address: "Inorbit Mall food court, Madhapur 500081", format: "kiosk", base: 420000, trend: 0.01, sqft: 180, seats: 0 },
    ],
    fee: 1200000, royalty: 5.5, ad: 2, deposit: 400000, startYearsAgo: 8.85, term: 9 },
  { legal: "Patel Ventures", contact: "Nirav Patel", phone: "9825056789", email: "nirav@patelventures.in", city: "Ahmedabad", state: "Gujarat", gstin: "24ABFPP7890Q1Z3", status: "onboarding", openedMonthsAgo: null, targetDays: 40,
    locations: [{ name: "Ahmedabad – SG Highway", address: "Iscon Cross Roads, SG Highway, Ahmedabad 380015", format: "dine_in", base: 0, trend: 0, sqft: 2200, seats: 64 }],
    fee: 1500000, royalty: 6, ad: 2, deposit: 500000, startYearsAgo: 0.3, term: 9 },
  { legal: "Rathore Hospitality LLP", contact: "Kavya Rathore", phone: "9829011288", email: "kavya.rathore@gmail.com", city: "Jaipur", state: "Rajasthan", gstin: "", status: "onboarding", openedMonthsAgo: null, targetDays: 110,
    locations: [{ name: "Jaipur – C-Scheme", address: "Ashok Marg, C-Scheme, Jaipur 302001", format: "dine_in", base: 0, trend: 0, sqft: 2600, seats: 76 }],
    fee: 1500000, royalty: 6, ad: 2, deposit: 500000, startYearsAgo: 0.05, term: 9 },
];

const AUDITORS = ["Neha Kapoor (QA)", "Arvind Iyer (Ops)", "Sameer Khan (QA)"];

export async function loadFranchiseSample(orgId: string) {
  const r = rng(20261224);
  const now = new Date();
  const today = ymd(now);
  const base = { organization_id: orgId, is_demo: true };

  // ─── Leads, activities, interviews ─────────────────────────────────────────
  const leads = await insert<{ id: string; name: string; stage: LeadStage }>("franchise_leads", LEADS.map(l => {
    const created = addDays(now, -l.daysAgo);
    return {
      ...base, name: l.name, phone: l.phone, email: l.email, city: l.city, state: l.state,
      preferred_territory: l.territory, investment_capacity: l.inv, format: l.format, experience: l.exp || null,
      source: l.source, stage: l.stage, owner_name: "Expansion team",
      score: Math.min(100, Math.round(35 + (l.inv / 1e6) * 4 + (l.exp ? 15 : 0) + (l.source === "referral" ? 10 : 0))),
      created_at: created.toISOString(), stage_changed_at: addDays(created, Math.floor(l.daysAgo / 2)).toISOString(),
      updated_at: created.toISOString(),
    };
  }));
  const byName = (n: string) => leads.find(l => l.name === n)!;

  const acts: object[] = [];
  for (const l of leads) {
    const seed = LEADS.find(x => x.name === l.name)!;
    acts.push({ ...base, lead_id: l.id, type: "note", body: `Enquiry received via ${seed.source}. Interested in ${seed.territory}.`, created_by: "Expansion team", created_at: addDays(now, -seed.daysAgo).toISOString() });
    if (seed.daysAgo > 10) acts.push({ ...base, lead_id: l.id, type: "call", body: "Intro call done — shared brand deck and investment summary.", created_by: "Priya (Expansion)", created_at: addDays(now, -seed.daysAgo + 2).toISOString() });
  }
  acts.push({ ...base, lead_id: byName("Sneha Bhattacharya").id, type: "meeting", body: "Discovery Day at Pune flagship. Visited 2 candidate sites in Salt Lake Sector V.", created_by: "Priya (Expansion)", created_at: addDays(now, -8).toISOString() });
  acts.push({ ...base, lead_id: byName("Vivek Malhotra").id, type: "email", body: "Shared FDD and proposal (fee ₹10L, royalty 6%, ad fund 2%). Awaiting legal review.", created_by: "Priya (Expansion)", created_at: addDays(now, -5).toISOString() });
  acts.push({ ...base, lead_id: byName("Manoj Tiwari").id, type: "note", body: "Rejected — investment below minimum for QSR format.", created_by: "Expansion team", created_at: addDays(now, -35).toISOString() });
  await insert("franchise_lead_activities", acts);

  await insert("franchise_interviews", [
    { ...base, lead_id: byName("Rohan Desai").id, scheduled_at: addDays(now, 3).toISOString(), interviewer: "Arjun Mehta (Head of Expansion)", mode: "video", status: "scheduled" },
    { ...base, lead_id: byName("Sneha Bhattacharya").id, scheduled_at: addDays(now, -18).toISOString(), interviewer: "Arjun Mehta (Head of Expansion)", mode: "in_person", status: "completed",
      score_financial: 4, score_experience: 4, score_market: 5, score_commitment: 4, score_culture: 5, recommendation: "proceed", notes: "Strong local network, hands-on operator." },
    { ...base, lead_id: byName("Vivek Malhotra").id, scheduled_at: addDays(now, -28).toISOString(), interviewer: "Arjun Mehta (Head of Expansion)", mode: "video", status: "completed",
      score_financial: 3, score_experience: 5, score_market: 4, score_commitment: 4, score_culture: 4, recommendation: "proceed", notes: "Deep delivery-ops experience; capital is tight but sufficient for cloud format." },
    { ...base, lead_id: byName("Divya Menon").id, scheduled_at: addDays(now, -40).toISOString(), interviewer: "Priya (Expansion)", mode: "phone", status: "completed",
      score_financial: 3, score_experience: 2, score_market: 3, score_commitment: 2, score_culture: 4, recommendation: "hold", notes: "Revisit once she has exited current job." },
    { ...base, lead_id: byName("Kavya Rathore").id, scheduled_at: addDays(now, -50).toISOString(), interviewer: "Arjun Mehta (Head of Expansion)", mode: "in_person", status: "completed",
      score_financial: 5, score_experience: 4, score_market: 5, score_commitment: 5, score_culture: 4, recommendation: "proceed", notes: "Excellent site in C-Scheme already owned by family." },
  ]);

  // ─── Franchisees, locations, agreements ───────────────────────────────────
  const frs = await insert<{ id: string; legal_name: string; target_opening_date: string | null }>("franchisees", FRANCHISEES.map(f => ({
    ...base, legal_name: f.legal, contact_name: f.contact, phone: f.phone, email: f.email, city: f.city, state: f.state,
    gstin: f.gstin || null, status: f.status, lead_id: f.contact === "Kavya Rathore" ? byName("Kavya Rathore").id : null,
    target_opening_date: f.targetDays ? ymd(addDays(now, f.targetDays)) : null,
  })));
  await createClient().from("franchise_leads").update({ stage: "onboarding", franchisee_id: frs[5].id }).eq("id", byName("Kavya Rathore").id);

  const locRows: object[] = [];
  FRANCHISEES.forEach((f, i) => f.locations.forEach(l => locRows.push({
    ...base, franchisee_id: frs[i].id, name: l.name, address: l.address, city: f.city, state: f.state, format: l.format,
    status: f.status === "active" ? "open" : f.targetDays && f.targetDays < 60 ? "fit_out" : "planned",
    opened_on: f.openedMonthsAgo ? ymd(subMonths(now, f.openedMonthsAgo)) : null, area_sqft: l.sqft, seats: l.seats || null,
  })));
  const locs = await insert<{ id: string; franchisee_id: string; name: string; status: string }>("franchise_locations", locRows);

  await insert("franchise_agreements", FRANCHISEES.map((f, i) => {
    const start = addDays(now, -Math.round(f.startYearsAgo * 365));
    const expiry = addMonths(start, f.term * 12);
    const daysToExpiry = (expiry.getTime() - now.getTime()) / 86400000;
    return {
      ...base, franchisee_id: frs[i].id, agreement_number: `FA-${2017 + i}-${String(101 + i)}`,
      territory: `${f.locations[0].name.split(" – ")[1] ?? f.city}, ${f.city} (3 km radius)`,
      franchise_fee: f.fee, fee_paid_amount: f.contact === "Kavya Rathore" ? f.fee / 2 : f.fee,
      fee_status: f.contact === "Kavya Rathore" ? "partial" : "paid",
      royalty_pct: f.royalty, ad_fund_pct: f.ad, security_deposit: f.deposit, term_years: f.term,
      signed_on: ymd(addDays(start, -10)), start_date: ymd(start), expiry_date: ymd(expiry),
      renewal_status: daysToExpiry < 180 ? "renewal_due" : "active",
    };
  }));

  // ─── Onboarding tasks (onboarding franchisees partly done; active ones complete) ─
  const tasks: object[] = [];
  FRANCHISEES.forEach((f, i) => {
    const target = f.targetDays ? ymd(addDays(now, f.targetDays)) : ymd(subMonths(now, f.openedMonthsAgo ?? 0));
    for (const t of templateTasks(orgId, frs[i].id, target, true)) {
      let status: TaskStatus = "done";
      if (f.status === "onboarding") {
        status = t.due_date < today ? (r() < 0.85 ? "done" : "in_progress") : t.due_date < ymd(addDays(now, 14)) ? "in_progress" : "todo";
        if (t.title.startsWith("Fire NOC") && f.targetDays === 40) status = "blocked";
      }
      tasks.push({ ...t, status, completed_at: status === "done" ? new Date(t.due_date).toISOString() : null,
        notes: status === "blocked" ? "Awaiting fire department inspection slot" : null });
    }
  });
  await insert("franchise_onboarding_tasks", tasks);

  // ─── Sales reports: 6 full months + current month to date ──────────────────
  const openLocs = locs.filter(l => l.status === "open");
  const seeds = FRANCHISEES.flatMap(f => f.locations);
  const sales: object[] = [];
  const salesMap = new Map<string, number>();
  const dayFrac = now.getDate() / getDaysInMonth(now);
  for (const loc of openLocs) {
    const s = seeds.find(x => x.name === loc.name)!;
    for (let m = 6; m >= 0; m--) {
      const period = ymd(startOfMonth(subMonths(now, m)));
      const festive = [9, 10, 11].includes(subMonths(now, m).getMonth()) ? 1.08 : 1;
      let gross = s.base * Math.pow(1 + s.trend, 6 - m) * festive * (0.93 + r() * 0.14);
      if (m === 0) gross *= dayFrac;
      gross = Math.round(gross);
      const avgTicket = s.format === "dine_in" ? 780 : s.format === "kiosk" ? 210 : s.format === "cloud_kitchen" ? 390 : 340;
      sales.push({ ...base, location_id: loc.id, period_month: period, gross_sales: gross, orders_count: Math.round(gross / avgTicket) });
      salesMap.set(`${loc.id}|${period}`, gross);
    }
  }
  await insert("franchise_sales_reports", sales);

  // ─── Royalty invoices for the 6 completed months ──────────────────────────
  const invoices: object[] = [];
  let seq = 1;
  for (const loc of openLocs) {
    const f = FRANCHISEES.find(x => x.locations.some(l => l.name === loc.name))!;
    const isGupta = f.contact === "Rajesh Gupta";
    for (let m = 6; m >= 1; m--) {
      const periodDate = startOfMonth(subMonths(now, m));
      const period = ymd(periodDate);
      const gross = salesMap.get(`${loc.id}|${period}`) ?? 0;
      const calc = computeInvoice(gross, f.royalty, f.ad);
      const issued = addDays(addMonths(periodDate, 1), 2);
      const due = addDays(addMonths(periodDate, 1), 9);
      let status = "paid";
      if (isGupta && m <= 2) status = "sent";
      else if (m === 1) status = loc.name.includes("Kiosk") ? "draft" : r() < 0.5 ? "sent" : "paid";
      invoices.push({
        ...base, franchisee_id: loc.franchisee_id, location_id: loc.id,
        invoice_number: `ROY-${format(periodDate, "yyyyMM")}-${String(seq++).padStart(3, "0")}`,
        period_month: period, gross_sales: gross, royalty_pct: f.royalty, ad_fund_pct: f.ad, gst_pct: 18, ...calc,
        status, issued_on: status === "draft" ? null : ymd(issued), due_date: ymd(due),
        paid_on: status === "paid" ? ymd(addDays(due, Math.round(r() * 6) - 3)) : null,
        paid_amount: status === "paid" ? calc.total_amount : 0,
      });
    }
  }
  await insert("franchise_royalty_invoices", invoices);

  // ─── Audits: 2–3 per open location ────────────────────────────────────────
  const audits: object[] = [];
  for (const loc of openLocs) {
    const isGupta = loc.name.startsWith("Lucknow");
    const count = isGupta ? 3 : 2;
    for (let k = 0; k < count; k++) {
      const date = addDays(now, -(15 + k * 60 + Math.round(r() * 15)));
      const q = isGupta ? (k === 0 ? 0.62 : 0.74) : 0.82 + r() * 0.14;
      const sc = (j: number) => Math.max(40, Math.min(100, Math.round(100 * q + (r() - 0.5) * 12 + j)));
      const scores = { score_food_safety: sc(isGupta && k === 0 ? -8 : 2), score_brand: sc(0), score_cleanliness: sc(-2), score_customer: sc(1) };
      const overall = auditOverall(scores);
      const result = auditResult(overall, scores.score_food_safety);
      audits.push({
        ...base, location_id: loc.id, audit_date: ymd(date), auditor: AUDITORS[(k + seq) % 3],
        audit_type: isGupta && k === 0 ? "surprise" : "scheduled", ...scores, overall_score: overall, result,
        issues: result === "pass" ? null : isGupta && k === 0
          ? "Cold-chain logs missing for 4 days; walk-in chiller at 9°C; uniform non-compliance; 3.6★ on aggregators."
          : "Menu boards outdated; minor hygiene lapses at prep station.",
        corrective_actions: result === "pass" ? null : "Retrain kitchen crew on FSSAI cold-chain SOP; service chiller; re-audit in 30 days.",
        action_status: result === "pass" ? "none" : k === 0 ? "open" : "closed",
        follow_up_date: result === "pass" ? null : ymd(addDays(date, 30)),
      });
      seq++;
    }
  }
  await insert("franchise_audits", audits);
}

export async function removeFranchiseSample(orgId: string) {
  const sb = createClient();
  for (const t of TABLES_CHILD_FIRST) {
    const { error } = await sb.from(t).delete().eq("organization_id", orgId).eq("is_demo", true);
    if (error) throw new Error(`${t}: ${error.message}`);
  }
  // Unlink leads from demo franchisees before deleting them
  await sb.from("franchise_leads").update({ franchisee_id: null }).eq("organization_id", orgId).eq("is_demo", true);
  for (const t of ["franchisees", "franchise_leads"]) {
    const { error } = await sb.from(t).delete().eq("organization_id", orgId).eq("is_demo", true);
    if (error) throw new Error(`${t}: ${error.message}`);
  }
}

export async function hasFranchiseSample(orgId: string): Promise<boolean> {
  const { count } = await createClient().from("franchise_leads")
    .select("id", { count: "exact", head: true }).eq("organization_id", orgId).eq("is_demo", true);
  return (count ?? 0) > 0;
}
