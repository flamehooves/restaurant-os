"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { COMPANY } from "@/lib/legal";

const KINDS = [
  { v: "access", l: "See my data", h: "A copy or summary of what is held about you" },
  { v: "correction", l: "Correct my data", h: "Fix a wrong name, phone or email" },
  { v: "deletion", l: "Delete my data", h: "Remove your name, phone and loyalty profile" },
  { v: "withdraw_marketing", l: "Stop marketing messages", h: "No more offers from the restaurant" },
  { v: "other", l: "Something else", h: "Any other privacy question" },
] as const;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function RequestForm() {
  const params = useSearchParams();
  const tableId = params.get("t");
  const fromTable = !!tableId && UUID.test(tableId);
  const [kind, setKind] = useState<string>("access");
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [restaurant, setRestaurant] = useState("");
  const [details, setDetails] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (contact.trim().length < 5) { setError("Enter a phone number or email we can reply to."); return; }
    if (!fromTable && !restaurant.trim()) { setError("Tell us which restaurant this is about."); return; }
    setState("sending");
    const { error } = await createClient().rpc("submit_privacy_request", {
      p_kind: kind, p_contact: contact.trim(), p_name: name.trim() || null,
      p_details: [restaurant.trim() && `Restaurant: ${restaurant.trim()}`, details.trim()].filter(Boolean).join("\n") || null,
      p_table_id: fromTable ? tableId : null,
    });
    if (error) {
      setState("idle");
      setError(/function|schema cache/i.test(error.message)
        ? `The form isn't available yet. Please email ${COMPANY.privacyEmail}.` : error.message);
      return;
    }
    setState("sent");
  }

  if (state === "sent") {
    return (
      <div role="status" className="rounded-2xl border border-forest/30 bg-white p-6">
        <h2 className="text-[19px] font-semibold">Request received</h2>
        <p className="mt-2 text-charcoal/75">We will reply to {contact} within 30 days, and may ask you to confirm it is you. {kind === "withdraw_marketing" && fromTable ? "Marketing messages from this restaurant are switched off now." : ""}</p>
      </div>
    );
  }

  const field = "mt-1.5 w-full rounded-xl border border-charcoal/15 bg-white px-3.5 py-2.5 text-[15px] outline-none focus-visible:ring-2 focus-visible:ring-forest";
  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      <fieldset>
        <legend className="text-[15px] font-semibold">What would you like?</legend>
        <div className="mt-3 grid sm:grid-cols-2 gap-2">
          {KINDS.map(k => (
            <label key={k.v} className={`cursor-pointer rounded-xl border bg-white p-3 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-forest ${kind === k.v ? "border-forest ring-1 ring-forest" : "border-charcoal/15"}`}>
              <input type="radio" name="kind" value={k.v} checked={kind === k.v} onChange={() => setKind(k.v)} className="sr-only" />
              <span className="block text-[15px] font-medium">{k.l}</span>
              <span className="block text-[13px] text-charcoal/60">{k.h}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {!fromTable && (
        <div>
          <label htmlFor="pr-restaurant" className="text-[15px] font-semibold">Which restaurant?</label>
          <input id="pr-restaurant" className={field} value={restaurant} onChange={e => setRestaurant(e.target.value)} placeholder="Name and area, e.g. Cafe Neuro, Connaught Place" />
        </div>
      )}
      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="pr-contact" className="text-[15px] font-semibold">Phone or email</label>
          <input id="pr-contact" className={field} value={contact} onChange={e => setContact(e.target.value)} autoComplete="email" aria-describedby="pr-contact-hint" />
          <p id="pr-contact-hint" className="mt-1 text-[13px] text-charcoal/60">The one you gave the restaurant, so we can find your data and reply.</p>
        </div>
        <div>
          <label htmlFor="pr-name" className="text-[15px] font-semibold">Name <span className="font-normal text-charcoal/55">(optional)</span></label>
          <input id="pr-name" className={field} value={name} onChange={e => setName(e.target.value)} autoComplete="name" />
        </div>
      </div>
      <div>
        <label htmlFor="pr-details" className="text-[15px] font-semibold">Details <span className="font-normal text-charcoal/55">(optional)</span></label>
        <textarea id="pr-details" rows={4} className={field} value={details} onChange={e => setDetails(e.target.value)} maxLength={2000} />
      </div>
      {error && <p role="alert" className="text-[14px] text-red-700">{error}</p>}
      <button type="submit" disabled={state === "sending"}
        className="h-11 rounded-full bg-charcoal px-6 text-[15px] font-medium text-white hover:bg-charcoal/90 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest">
        {state === "sending" ? "Sending…" : "Send request"}
      </button>
      <p className="text-[13px] text-charcoal/60">We use these details only to answer this request. See the <a className="underline" href="/privacy">Privacy Policy</a>.</p>
    </form>
  );
}
