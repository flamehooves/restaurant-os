import { createClient } from "@/lib/supabase/client";

// ─── Types ────────────────────────────────────────────────────────────────────

export type Sentiment = "positive" | "neutral" | "negative";
export type ReviewStatus = "new" | "responded" | "archived";
export type ResponseChannel = "whatsapp" | "email" | "sms" | "none";

export interface ReviewItemRow {
  id: string;
  menu_item_id: string | null;
  name: string;
  rating: number;
  comment: string | null;
}

export interface ReviewResponseRow {
  id: string;
  staff_id: string | null;
  message: string;
  channel: ResponseChannel;
  sent_at: string | null;
  created_at: string;
}

export interface ReviewRow {
  id: string;
  organization_id: string;
  outlet_id: string | null;
  order_id: string | null;
  table_number: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  customer_email: string | null;
  overall_rating: number;
  food_rating: number | null;
  service_rating: number | null;
  ambience_rating: number | null;
  comment: string | null;
  sentiment: Sentiment;
  status: ReviewStatus;
  created_at: string;
  review_items: ReviewItemRow[];
  review_responses: ReviewResponseRow[];
}

export interface ReviewRequestInfo {
  status: "ok" | "invalid" | "expired" | "used";
  restaurant_name?: string;
  logo_url?: string | null;
  outlet_name?: string | null;
  table_number?: string | null;
  order_number?: string | null;
  items?: { menu_item_id: string | null; name: string; quantity: number }[];
}

export interface ReviewSubmission {
  overall_rating: number;
  food_rating?: number | null;
  service_rating?: number | null;
  ambience_rating?: number | null;
  comment?: string;
  customer_name?: string;
  customer_phone?: string;
  customer_email?: string;
  items: { menu_item_id: string | null; name: string; rating: number }[];
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Same rule as the generated column in migration 013. */
export function sentimentFor(rating: number): Sentiment {
  if (rating >= 4) return "positive";
  if (rating === 3) return "neutral";
  return "negative";
}

export const SENTIMENT_STYLES: Record<Sentiment, string> = {
  positive: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
  neutral:  "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  negative: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
};

export function reviewUrl(token: string, origin?: string) {
  const base = origin ?? (typeof window !== "undefined" ? window.location.origin : "");
  return `${base}/order/review/${token}`;
}

/** Digits only; 10-digit Indian mobile numbers get the 91 country code. */
export function normalizePhone(phone: string | null | undefined): string | null {
  if (!phone) return null;
  let digits = phone.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  if (digits.length === 10) digits = `91${digits}`;
  return digits.length >= 11 ? digits : null;
}

export function whatsappLink(phone: string | null | undefined, message: string): string | null {
  const digits = normalizePhone(phone);
  if (!digits) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function mailtoLink(email: string | null | undefined, subject: string, body: string): string | null {
  if (!email || !email.includes("@")) return null;
  return `mailto:${encodeURIComponent(email.trim())}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/** Suggested replies, chosen by sentiment. */
export function replyTemplates(review: Pick<ReviewRow, "customer_name" | "overall_rating" | "review_items">, restaurantName: string): { label: string; text: string }[] {
  const name = review.customer_name?.split(" ")[0] || "there";
  const s = sentimentFor(review.overall_rating);
  const topDish = [...review.review_items].sort((a, b) => b.rating - a.rating)[0];
  const lowDish = [...review.review_items].sort((a, b) => a.rating - b.rating)[0];

  if (s === "positive") {
    return [
      {
        label: "Thank you",
        text: `Hi ${name}, thank you so much for the lovely ${review.overall_rating}-star review! We're thrilled you enjoyed your visit to ${restaurantName}. Hope to see you again soon!`,
      },
      {
        label: "Mention dish",
        text: `Hi ${name}, thanks for dining with us! ${topDish ? `So glad you loved the ${topDish.name} — ` : ""}our kitchen team will be delighted to hear it. See you again at ${restaurantName}!`,
      },
      {
        label: "Invite back",
        text: `Hi ${name}, your kind words made our day! Next time you visit ${restaurantName}, mention this message and dessert is on us.`,
      },
    ];
  }
  if (s === "neutral") {
    return [
      {
        label: "Thanks + improve",
        text: `Hi ${name}, thank you for your honest feedback. We'd love to know what would have made your visit to ${restaurantName} a 5-star one — just reply here.`,
      },
      {
        label: "Invite back",
        text: `Hi ${name}, thanks for visiting ${restaurantName}. We're working on the points you raised and would love to host you again — your next visit comes with 10% off.`,
      },
    ];
  }
  return [
    {
      label: "Apology",
      text: `Hi ${name}, we're truly sorry your experience at ${restaurantName} fell short${lowDish && lowDish.rating <= 2 ? `, especially with the ${lowDish.name}` : ""}. This isn't the standard we aim for and we've shared your feedback with the team.`,
    },
    {
      label: "Apology + offer",
      text: `Hi ${name}, we sincerely apologise for your experience at ${restaurantName}. We'd like to make it right — your next meal is on us. Please reply to this message and we'll arrange it.`,
    },
    {
      label: "Ask to call",
      text: `Hi ${name}, I'm sorry to hear about your visit. I'm the manager at ${restaurantName} and would like to understand what went wrong. Could we give you a quick call at a convenient time?`,
    },
  ];
}

// ─── Data access ──────────────────────────────────────────────────────────────

/** Staff side: create a one-time review token for an order. Returns the token. */
export async function createReviewRequest(params: {
  orgId: string;
  outletId: string | null;
  orderId: string | null;
  tableNumber?: string | null;
}): Promise<string> {
  const sb = createClient();
  const { data, error } = await sb
    .from("review_requests")
    .insert({
      organization_id: params.orgId,
      outlet_id: params.outletId || null,
      order_id: params.orderId,
      table_number: params.tableNumber ?? null,
    })
    .select("token")
    .single();
  if (error || !data) throw new Error(error?.message ?? "Could not create review link");
  return (data as { token: string }).token;
}

/** Guest side (anon): look up a token via the SECURITY DEFINER function. */
export async function getReviewRequest(token: string): Promise<ReviewRequestInfo> {
  const sb = createClient();
  const { data, error } = await sb.rpc("get_review_request", { p_token: token });
  if (error || !data) return { status: "invalid" };
  return data as ReviewRequestInfo;
}

/** Guest side (anon): submit a review. */
export async function submitReview(token: string, payload: ReviewSubmission): Promise<{ ok: boolean; error?: string }> {
  const sb = createClient();
  const { data, error } = await sb.rpc("submit_review", { p_token: token, payload });
  if (error) return { ok: false, error: error.message };
  return data as { ok: boolean; error?: string };
}

export const REVIEW_SELECT = `
  id, organization_id, outlet_id, order_id, table_number,
  customer_name, customer_phone, customer_email,
  overall_rating, food_rating, service_rating, ambience_rating,
  comment, sentiment, status, created_at,
  review_items(id, menu_item_id, name, rating, comment),
  review_responses(id, staff_id, message, channel, sent_at, created_at)
`;

export async function getReviews(outletId: string, limit = 300): Promise<ReviewRow[]> {
  const sb = createClient();
  const { data, error } = await sb
    .from("reviews")
    .select(REVIEW_SELECT)
    .eq("outlet_id", outletId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as ReviewRow[];
}

export async function getReview(id: string): Promise<ReviewRow | null> {
  const sb = createClient();
  const { data } = await sb.from("reviews").select(REVIEW_SELECT).eq("id", id).single();
  return (data as unknown as ReviewRow) ?? null;
}

export async function saveReviewResponse(params: {
  reviewId: string;
  staffId: string | null;
  message: string;
  channel: ResponseChannel;
}): Promise<ReviewResponseRow> {
  const sb = createClient();
  const { data, error } = await sb
    .from("review_responses")
    .insert({
      review_id: params.reviewId,
      staff_id: params.staffId || null,
      message: params.message,
      channel: params.channel,
      sent_at: params.channel === "none" ? null : new Date().toISOString(),
    })
    .select("id, staff_id, message, channel, sent_at, created_at")
    .single();
  if (error || !data) throw new Error(error?.message ?? "Could not save response");
  await sb.from("reviews").update({ status: "responded" }).eq("id", params.reviewId);
  return data as ReviewResponseRow;
}

export async function setReviewStatus(id: string, status: ReviewStatus) {
  const sb = createClient();
  const { error } = await sb.from("reviews").update({ status }).eq("id", id);
  if (error) throw new Error(error.message);
}
