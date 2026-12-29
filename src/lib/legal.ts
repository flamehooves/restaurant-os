// One place for everything the legal pages, signup and the cookie banner depend on.
//
// BEFORE PUBLISHING: replace every "[...]" value below. While any remain, every legal
// page shows a "Draft" notice (see LEGAL_DRAFT). Have a lawyer review the texts.
//
// When the Terms or Privacy Policy change in a way users must agree to, bump
// TERMS_VERSION / PRIVACY_VERSION: signed-in users are asked to accept again and the
// acceptance is recorded in legal_acceptances (migration 020).

export const COMPANY = {
  product: "Restos",
  legalName: "[Company legal name, e.g. Restos Technologies Private Limited]",
  address: "[Registered office address, India]",
  contactEmail: "[support@your-domain]",
  privacyEmail: "[privacy@your-domain]",
  // India IT Rules 2021 and DPDP Act 2023: a named Grievance Officer who answers within the set time
  grievanceOfficer: "[Grievance Officer full name]",
  grievanceEmail: "[grievance@your-domain]",
  // Courts for disputes
  jurisdictionCity: "[City], India",
  // US DMCA safe harbour: agent registered with the US Copyright Office (copyright.gov/dmca-directory)
  dmcaAgent: "[Designated copyright agent name and email, once registered]",
  // Where Supabase stores the data (Supabase dashboard → Project Settings → General → Region)
  dataRegion: "[Supabase project region, e.g. Mumbai (ap-south-1)]",
} as const;

export const TERMS_VERSION = "2026-12-29";
export const PRIVACY_VERSION = "2026-12-29";
export const LAST_UPDATED = "29 December 2026";

/** True while any company detail is still a placeholder */
export const LEGAL_DRAFT = Object.values(COMPANY).some(v => v.startsWith("["));

/** Billing words shown next to every price and in the Terms (no online payment in the app yet) */
export const BILLING = {
  taxNote: "+ GST",
  renewal: "Billed monthly. Renews automatically each month until you cancel. Cancel any time in Settings; it stops the next renewal.",
  short: "per month + GST, renews monthly, cancel any time",
} as const;

/** Retention limits: keep in step with apply_data_retention() in migration 020 */
export const RETENTION = [
  { what: "Restaurant account data (menu, staff, settings)", keep: "While the account is open, deleted within 30 days of closing it" },
  { what: "Orders and bills (amounts, items, tax)", keep: "8 years, for tax and accounting records, then deleted" },
  { what: "Guest name and phone on orders and reviews", keep: "3 years, then removed (the order amount stays)" },
  { what: "Guest name and phone on kitchen tickets", keep: "90 days, then removed" },
  { what: "Guest loyalty profiles", keep: "Deleted after 3 years with no visit, or sooner on request" },
  { what: "Review links (QR tokens)", keep: "Deleted 30 days after they expire" },
  { what: "Privacy requests and terms acceptances", keep: "3 years after the request is closed / for the life of the account, as proof" },
  { what: "Server logs at our hosting providers", keep: "As set by Vercel and Supabase (typically days to weeks)" },
] as const;

/** Every company that processes personal data for us. Keep the /subprocessors page in step. */
export const SUBPROCESSORS = [
  {
    name: "Supabase, Inc.",
    purpose: "Database, sign-in (authentication) and file storage for logos and menu photos",
    data: "All account, order, guest and staff data",
    location: COMPANY.dataRegion,
    dpa: "https://supabase.com/legal/dpa",
  },
  {
    name: "Vercel, Inc.",
    purpose: "Hosting the website and app, content delivery",
    data: "IP address, browser details and request logs; pages pass through its network",
    location: "Global edge network, USA",
    dpa: "https://vercel.com/legal/dpa",
  },
] as const;

/** What the site stores in the browser. Only "preferences" needs consent. */
export const COOKIES = [
  { name: "sb-…-auth-token", kind: "Essential", purpose: "Keeps you signed in (Supabase)", lasts: "Until you sign out, refreshed while you use the app" },
  { name: "restos.consent (local storage)", kind: "Essential", purpose: "Remembers your cookie choice", lasts: "12 months" },
  { name: "restos_edition", kind: "Preference", purpose: "Remembers whether you looked at the Tea shop or Restaurant edition, so the home page opens there", lasts: "12 months, only if you allow preference cookies" },
  { name: "restos.* (local storage)", kind: "Essential (app settings)", purpose: "Screen settings you choose in the app, like the TV display theme, the tea master station and the QR address. Stays on your device", lasts: "Until you clear it" },
] as const;
