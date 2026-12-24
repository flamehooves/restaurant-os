"use client";

import { use, useEffect, useState } from "react";
import Image from "next/image";
import { Star, Loader2, CheckCircle2, Clock, Link2Off, UtensilsCrossed, Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { getReviewRequest, submitReview, type ReviewRequestInfo } from "@/lib/reviews";

const RATING_LABELS = ["", "Terrible", "Poor", "Okay", "Good", "Excellent"];

function StarRating({
  value, onChange, size = "lg", label,
}: {
  value: number; onChange: (v: number) => void; size?: "lg" | "md"; label: string;
}) {
  return (
    <div className="flex items-center gap-1" role="radiogroup" aria-label={label}>
      {[1, 2, 3, 4, 5].map(n => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n > 1 ? "s" : ""}`}
          onClick={() => onChange(value === n && size === "md" ? 0 : n)}
          className={cn(
            "flex items-center justify-center rounded-lg transition-transform active:scale-90",
            size === "lg" ? "size-12" : "size-10"
          )}
        >
          <Star
            className={cn(
              size === "lg" ? "size-9" : "size-7",
              "transition-colors",
              n <= value ? "fill-amber-400 text-amber-400" : "text-muted-foreground/30"
            )}
          />
        </button>
      ))}
    </div>
  );
}

function StateScreen({ icon: Icon, title, text, tone = "muted" }: {
  icon: React.ElementType; title: string; text: string; tone?: "muted" | "success";
}) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-6 text-center">
      <div className={cn(
        "size-16 rounded-full flex items-center justify-center mb-4",
        tone === "success"
          ? "bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400"
          : "bg-muted text-muted-foreground"
      )}>
        <Icon className="size-8" />
      </div>
      <h1 className="text-lg font-semibold">{title}</h1>
      <p className="text-sm text-muted-foreground mt-1.5 max-w-xs">{text}</p>
    </div>
  );
}

export default function GuestReviewPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);

  const [info, setInfo] = useState<ReviewRequestInfo | null>(null);
  const [overall, setOverall] = useState(0);
  const [food, setFood] = useState(0);
  const [service, setService] = useState(0);
  const [ambience, setAmbience] = useState(0);
  const [dishRatings, setDishRatings] = useState<Record<string, number>>({});
  const [comment, setComment] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getReviewRequest(token).then(res => { if (!cancelled) setInfo(res); });
    return () => { cancelled = true; };
  }, [token]);

  async function handleSubmit() {
    if (!info || overall === 0) { setError("Please tap a star to rate your overall experience."); return; }
    setError("");
    setSubmitting(true);
    const res = await submitReview(token, {
      overall_rating: overall,
      food_rating: food || null,
      service_rating: service || null,
      ambience_rating: ambience || null,
      comment: comment.trim() || undefined,
      customer_name: name.trim() || undefined,
      customer_phone: phone.trim() || undefined,
      customer_email: email.trim() || undefined,
      items: (info.items ?? [])
        .filter(i => (dishRatings[i.name] ?? 0) > 0)
        .map(i => ({ menu_item_id: i.menu_item_id, name: i.name, rating: dishRatings[i.name] })),
    });
    setSubmitting(false);
    if (res.ok) { setDone(true); return; }
    if (res.error === "used") setInfo({ ...info, status: "used" });
    else if (res.error === "expired") setInfo({ ...info, status: "expired" });
    else setError("Something went wrong. Please try again.");
  }

  if (!info) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (done) {
    return (
      <StateScreen
        icon={Heart}
        tone="success"
        title="Thank you!"
        text={`Your feedback means a lot to the team at ${info.restaurant_name ?? "the restaurant"}. We hope to see you again soon.`}
      />
    );
  }
  if (info.status === "invalid") {
    return <StateScreen icon={Link2Off} title="Link not found" text="This review link isn't valid. Please ask your server for a new QR code." />;
  }
  if (info.status === "used") {
    return <StateScreen icon={CheckCircle2} tone="success" title="Already reviewed" text="Feedback for this visit has already been submitted. Thank you!" />;
  }
  if (info.status === "expired") {
    return <StateScreen icon={Clock} title="Link expired" text="This review link has expired. Please ask your server for a new one next time." />;
  }

  const items = info.items ?? [];

  return (
    <div className="max-w-md mx-auto pb-28">
      {/* Header */}
      <div className="px-5 pt-8 pb-6 text-center">
        {info.logo_url ? (
          <Image
            src={info.logo_url}
            alt={info.restaurant_name ?? "Restaurant"}
            width={64}
            height={64}
            unoptimized
            className="size-16 rounded-2xl object-cover mx-auto mb-3 border"
          />
        ) : (
          <div className="size-16 rounded-2xl bg-muted flex items-center justify-center mx-auto mb-3">
            <UtensilsCrossed className="size-7 text-muted-foreground" />
          </div>
        )}
        <h1 className="text-lg font-semibold">{info.restaurant_name}</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          How was your meal{info.table_number ? ` at table ${info.table_number}` : ""}?
        </p>
      </div>

      <div className="px-4 space-y-4">
        {/* Overall */}
        <section className="rounded-xl border bg-card p-5 text-center">
          <p className="text-sm font-medium mb-3">Overall experience</p>
          <div className="flex justify-center">
            <StarRating value={overall} onChange={v => { setOverall(v); setError(""); }} label="Overall rating" />
          </div>
          <p className={cn("text-[13px] mt-2 h-5 font-medium", overall ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground")}>
            {overall ? RATING_LABELS[overall] : "Tap to rate"}
          </p>
        </section>

        {/* Categories */}
        <section className="rounded-xl border bg-card divide-y">
          {([
            ["Food", food, setFood],
            ["Service", service, setService],
            ["Ambience", ambience, setAmbience],
          ] as const).map(([label, value, set]) => (
            <div key={label} className="flex items-center justify-between gap-2 px-4 py-2">
              <span className="text-sm">{label}</span>
              <StarRating value={value} onChange={set} size="md" label={`${label} rating`} />
            </div>
          ))}
        </section>

        {/* Dishes */}
        {items.length > 0 && (
          <section className="rounded-xl border bg-card">
            <div className="px-4 pt-4 pb-2">
              <p className="text-sm font-medium">Rate what you ate</p>
              <p className="text-xs text-muted-foreground">Optional — helps the kitchen know what you loved.</p>
            </div>
            <div className="divide-y">
              {items.map(item => (
                <div key={item.name} className="px-4 py-2.5">
                  <p className="text-sm">
                    {item.name}
                    {item.quantity > 1 && <span className="text-muted-foreground text-xs"> × {item.quantity}</span>}
                  </p>
                  <StarRating
                    value={dishRatings[item.name] ?? 0}
                    onChange={v => setDishRatings(prev => ({ ...prev, [item.name]: v }))}
                    size="md"
                    label={`Rating for ${item.name}`}
                  />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Comment */}
        <section className="rounded-xl border bg-card p-4 space-y-2">
          <label htmlFor="review-comment" className="text-sm font-medium">Anything you&apos;d like to tell us?</label>
          <textarea
            id="review-comment"
            value={comment}
            onChange={e => setComment(e.target.value)}
            rows={4}
            maxLength={2000}
            placeholder="What did you enjoy? What could we do better?"
            className="w-full rounded-lg border bg-background px-3 py-2 text-base sm:text-sm resize-none focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </section>

        {/* Contact */}
        <section className="rounded-xl border bg-card p-4 space-y-3">
          <div>
            <p className="text-sm font-medium">Your details <span className="text-muted-foreground font-normal">(optional)</span></p>
            <p className="text-xs text-muted-foreground">Only so the restaurant can reply to you. We won&apos;t share them.</p>
          </div>
          <Input value={name} onChange={e => setName(e.target.value)} placeholder="Name" autoComplete="name" className="h-11 text-base sm:text-sm" />
          <Input value={phone} onChange={e => setPhone(e.target.value)} placeholder="WhatsApp / phone number" type="tel" inputMode="tel" autoComplete="tel" className="h-11 text-base sm:text-sm" />
          <Input value={email} onChange={e => setEmail(e.target.value)} placeholder="Email" type="email" autoComplete="email" className="h-11 text-base sm:text-sm" />
        </section>

        {error && <p className="text-sm text-red-600 dark:text-red-400 text-center">{error}</p>}
      </div>

      {/* Sticky submit */}
      <div className="fixed bottom-0 inset-x-0 border-t bg-background/95 backdrop-blur-sm p-4">
        <div className="max-w-md mx-auto">
          <Button className="w-full h-12 text-base" onClick={handleSubmit} disabled={submitting}>
            {submitting ? <Loader2 className="size-4 animate-spin" /> : null}
            Submit review
          </Button>
        </div>
      </div>
    </div>
  );
}
