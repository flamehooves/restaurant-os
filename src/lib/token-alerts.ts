// How a customer learns their token and hears it is ready (Settings → Token alerts, migration 023).
// Stored in organizations.token_alerts. Provider keys are NOT here: they go to notify_secrets via
// set_notify_secrets() and never come back to the browser.

import { whatsappLink } from "@/lib/reviews";

export interface TokenAlerts {
  /** Print a token slip after billing: off, a Print button, or print straight away */
  print: "off" | "ask" | "auto";
  paper: 58 | 80;
  /** A QR on the slip and the counter screen that opens the live tracker (/t/<token>) */
  tracker: boolean;
  /** Ask for the customer's phone at the counter (needed for WhatsApp and automatic messages) */
  askPhone: boolean;
  /** Staff tap to send the token / ready message on WhatsApp (wa.me, free) */
  whatsappTap: boolean;
  auto: {
    channel: "off" | "whatsapp" | "sms";
    events: { token: boolean; ready: boolean };
    /** Meta WhatsApp Cloud API: phone number id and approved template names */
    waPhoneId: string;
    waTemplateToken: string;
    waTemplateReady: string;
    waLang: string;
    /** MSG91 Flow template ids (DLT approved) */
    smsTemplateToken: string;
    smsTemplateReady: string;
  };
  webhook: { url: string; events: { token: boolean; ready: boolean }; includePhone: boolean };
  /** Public address used in message links, saved from the browser */
  siteUrl: string;
}

export const DEFAULT_ALERTS: TokenAlerts = {
  print: "ask",
  paper: 58,
  tracker: true,
  askPhone: false,
  whatsappTap: false,
  auto: {
    channel: "off", events: { token: true, ready: true },
    waPhoneId: "", waTemplateToken: "", waTemplateReady: "", waLang: "en",
    smsTemplateToken: "", smsTemplateReady: "",
  },
  webhook: { url: "", events: { token: false, ready: true }, includePhone: false },
  siteUrl: "",
};

/** Saved settings over the defaults (older rows may miss keys) */
export function readAlerts(raw: unknown): TokenAlerts {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<TokenAlerts>;
  return {
    ...DEFAULT_ALERTS, ...r,
    auto: { ...DEFAULT_ALERTS.auto, ...(r.auto ?? {}), events: { ...DEFAULT_ALERTS.auto.events, ...(r.auto?.events ?? {}) } },
    webhook: { ...DEFAULT_ALERTS.webhook, ...(r.webhook ?? {}), events: { ...DEFAULT_ALERTS.webhook.events, ...(r.webhook?.events ?? {}) } },
  };
}

/** The public site: the saved one, else the live site from env, else this page */
export function siteBase(alerts?: TokenAlerts): string {
  const env = process.env.NEXT_PUBLIC_SITE_URL;
  if (alerts?.siteUrl) return alerts.siteUrl.replace(/\/$/, "");
  if (typeof window !== "undefined" && !/localhost|127\.0\.0\.1/.test(window.location.host)) return window.location.origin;
  return (env ?? (typeof window !== "undefined" ? window.location.origin : "")).replace(/\/$/, "");
}

export const trackerUrl = (token: string, alerts?: TokenAlerts) => `${siteBase(alerts)}/t/${token}`;

export function tokenMessage(shop: string, token: number | string, link?: string | null) {
  return `Your token at ${shop} is ${token}.${link ? ` See when it is ready: ${link}` : " We will call it out when it is ready."}`;
}

export function readyMessage(shop: string, token: number | string) {
  return `Token ${token} is ready at ${shop}. Please collect it at the counter.`;
}

export const waTokenLink = (phone: string | null | undefined, shop: string, token: number | string, link?: string | null) =>
  whatsappLink(phone, tokenMessage(shop, token, link));

export const waReadyLink = (phone: string | null | undefined, shop: string, token: number | string) =>
  whatsappLink(phone, readyMessage(shop, token));
