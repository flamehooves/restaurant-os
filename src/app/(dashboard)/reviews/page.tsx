"use client";

import { useEffect, useMemo, useState } from "react";
import { formatDistanceToNow, format } from "date-fns";
import {
  Star, Search, X, MessageSquareHeart, MessageCircle, Mail, Save, Archive,
  ArchiveRestore, Loader2, UtensilsCrossed, Phone, ThumbsUp, ThumbsDown, Reply,
  Inbox,
} from "lucide-react";
import { toast } from "sonner";
import { Topbar } from "@/components/layout/topbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useOrg } from "@/contexts/org-context";
import { useRole } from "@/hooks/use-role";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { VelocityBar } from "@/components/ui/velocity-bar";
import { Skeleton } from "@/components/ui/skeleton";
import { useSkeletonHandoff } from "@/components/ui/skeleton-handoff";
import {
  getReviews, getReview, saveReviewResponse, setReviewStatus, replyTemplates,
  whatsappLink, mailtoLink, normalizePhone, SENTIMENT_STYLES,
  type ReviewRow, type ResponseChannel,
} from "@/lib/reviews";

type Filter = "all" | "needs_reply" | "positive" | "neutral" | "negative" | "archived";

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all",         label: "All" },
  { key: "needs_reply", label: "Needs reply" },
  { key: "positive",    label: "Positive" },
  { key: "neutral",     label: "Neutral" },
  { key: "negative",    label: "Negative" },
  { key: "archived",    label: "Archived" },
];

const CHANNEL_LABEL: Record<ResponseChannel, string> = {
  whatsapp: "WhatsApp", email: "Email", sms: "SMS", none: "Saved (not sent)",
};

// ─── Small pieces ─────────────────────────────────────────────────────────────

function Stars({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-0.5", className)} aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map(n => (
        <Star key={n} className={cn("size-3.5", n <= value ? "fill-amber-400 text-amber-400" : "text-muted-foreground/25")} />
      ))}
    </span>
  );
}

function SubRating({ label, value }: { label: string; value: number | null }) {
  if (!value) return null;
  return (
    <span className="inline-flex items-center gap-1 text-[12px] text-muted-foreground">
      {label}
      <span className="inline-flex items-center gap-0.5 font-medium text-foreground">
        {value}<Star className="size-3 fill-amber-400 text-amber-400" />
      </span>
    </span>
  );
}

// ─── Respond panel ────────────────────────────────────────────────────────────

function RespondPanel({
  review, restaurantName, staffId, onSaved, onCancel,
}: {
  review: ReviewRow;
  restaurantName: string;
  staffId: string;
  onSaved: (r: ReviewRow) => void;
  onCancel: () => void;
}) {
  const templates = useMemo(() => replyTemplates(review, restaurantName), [review, restaurantName]);
  const [message, setMessage] = useState(templates[0]?.text ?? "");
  const [saving, setSaving] = useState<ResponseChannel | null>(null);

  const hasPhone = !!normalizePhone(review.customer_phone);
  const hasEmail = !!review.customer_email?.includes("@");

  async function send(channel: ResponseChannel) {
    const text = message.trim();
    if (!text) { toast.error("Write a reply first"); return; }

    // Open the deep link synchronously (inside the click) so popup blockers allow it.
    if (channel === "whatsapp") {
      const link = whatsappLink(review.customer_phone, text);
      if (!link) return;
      window.open(link, "_blank", "noopener,noreferrer");
    } else if (channel === "email") {
      const link = mailtoLink(review.customer_email, `Thank you for your feedback — ${restaurantName}`, text);
      if (!link) return;
      window.location.href = link;
    }

    setSaving(channel);
    try {
      const resp = await saveReviewResponse({ reviewId: review.id, staffId, message: text, channel });
      onSaved({ ...review, status: "responded", review_responses: [...review.review_responses, resp] });
      toast.success(channel === "none" ? "Reply saved" : `Reply logged · ${CHANNEL_LABEL[channel]}`);
    } catch (e) {
      toast.error("Couldn't save reply", { description: e instanceof Error ? e.message : undefined });
    } finally {
      setSaving(null);
    }
  }

  return (
    <div className="mt-3 rounded-lg border bg-muted/30 p-3 space-y-2.5">
      <div className="flex flex-wrap gap-1.5">
        <span className="text-[12px] text-muted-foreground self-center mr-1">Suggested:</span>
        {templates.map(t => (
          <button
            key={t.label}
            type="button"
            onClick={() => setMessage(t.text)}
            className={cn(
              "text-[12px] px-2 py-1 rounded-full border transition-colors",
              message === t.text ? "bg-foreground text-background border-foreground" : "bg-background hover:bg-muted"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
      <textarea
        value={message}
        onChange={e => setMessage(e.target.value)}
        rows={4}
        className="w-full rounded-lg border bg-background px-3 py-2 text-[13px] resize-y focus:outline-none focus:ring-2 focus:ring-ring"
        placeholder="Write a reply…"
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm" className="h-8 text-xs gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
          disabled={!hasPhone || !!saving}
          title={hasPhone ? undefined : "Guest didn't share a phone number"}
          onClick={() => send("whatsapp")}
        >
          {saving === "whatsapp" ? <Loader2 className="size-3 animate-spin" /> : <MessageCircle className="size-3" />}
          Send via WhatsApp
        </Button>
        <Button
          size="sm" variant="outline" className="h-8 text-xs gap-1.5"
          disabled={!hasEmail || !!saving}
          title={hasEmail ? undefined : "Guest didn't share an email"}
          onClick={() => send("email")}
        >
          {saving === "email" ? <Loader2 className="size-3 animate-spin" /> : <Mail className="size-3" />}
          Send via Email
        </Button>
        <Button size="sm" variant="ghost" className="h-8 text-xs gap-1.5" disabled={!!saving} onClick={() => send("none")}>
          {saving === "none" ? <Loader2 className="size-3 animate-spin" /> : <Save className="size-3" />}
          Save without sending
        </Button>
        <Button size="sm" variant="ghost" className="h-8 text-xs ml-auto" onClick={onCancel} disabled={!!saving}>
          Cancel
        </Button>
      </div>
      {!hasPhone && !hasEmail && (
        <p className="text-[12px] text-muted-foreground">The guest didn&apos;t leave contact details — you can still save an internal reply.</p>
      )}
    </div>
  );
}

// ─── Review card ──────────────────────────────────────────────────────────────

function ReviewCard({
  review, restaurantName, staffId, canRespond, onChange,
}: {
  review: ReviewRow;
  restaurantName: string;
  staffId: string;
  canRespond: boolean;
  onChange: (r: ReviewRow) => void;
}) {
  const [replying, setReplying] = useState(false);
  const [archiving, setArchiving] = useState(false);

  async function toggleArchive() {
    const next = review.status === "archived"
      ? (review.review_responses.length ? "responded" : "new")
      : "archived";
    setArchiving(true);
    try {
      await setReviewStatus(review.id, next);
      onChange({ ...review, status: next });
    } catch (e) {
      toast.error("Couldn't update review", { description: e instanceof Error ? e.message : undefined });
    } finally {
      setArchiving(false);
    }
  }

  const responses = [...review.review_responses].sort((a, b) => a.created_at.localeCompare(b.created_at));

  return (
    <div className={cn(
      "rounded-xl border bg-card p-4",
      review.status === "new" && review.sentiment === "negative" && "border-red-200 dark:border-red-900/60"
    )}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <Stars value={review.overall_rating} />
            <span className={cn("text-[11px] font-semibold px-1.5 py-0.5 rounded-full capitalize whitespace-nowrap", SENTIMENT_STYLES[review.sentiment])}>
              {review.sentiment}
            </span>
            {review.status === "new" && (
              <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 whitespace-nowrap">New</span>
            )}
            {review.status === "responded" && (
              <span className="text-[11px] font-medium px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground whitespace-nowrap">Responded</span>
            )}
            {review.status === "archived" && (
              <span className="text-[11px] font-medium px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground whitespace-nowrap">Archived</span>
            )}
          </div>
          <p className="text-[13px] font-medium mt-1.5">
            {review.customer_name || "Anonymous guest"}
            {review.table_number && <span className="text-muted-foreground font-normal"> · Table {review.table_number}</span>}
          </p>
          <div className="flex items-center gap-3 flex-wrap mt-0.5 text-[12px] text-muted-foreground">
            <span title={format(new Date(review.created_at), "d MMM yyyy, h:mm a")}>
              {formatDistanceToNow(new Date(review.created_at), { addSuffix: true })}
            </span>
            {review.customer_phone && <span className="inline-flex items-center gap-1"><Phone className="size-3" />{review.customer_phone}</span>}
            {review.customer_email && <span className="inline-flex items-center gap-1 truncate"><Mail className="size-3" />{review.customer_email}</span>}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {canRespond && review.status !== "archived" && !replying && (
            <Button size="sm" variant="outline" className="h-8 text-xs gap-1.5" onClick={() => setReplying(true)}>
              <Reply className="size-3" /> {review.review_responses.length ? "Reply again" : "Reply"}
            </Button>
          )}
          {canRespond && (
            <Button
              size="icon" variant="ghost" className="size-8"
              onClick={toggleArchive} disabled={archiving}
              title={review.status === "archived" ? "Unarchive" : "Archive"}
              aria-label={review.status === "archived" ? "Unarchive review" : "Archive review"}
            >
              {review.status === "archived" ? <ArchiveRestore className="size-3.5" /> : <Archive className="size-3.5" />}
            </Button>
          )}
        </div>
      </div>

      {(review.food_rating || review.service_rating || review.ambience_rating) && (
        <div className="flex gap-4 flex-wrap mt-2">
          <SubRating label="Food" value={review.food_rating} />
          <SubRating label="Service" value={review.service_rating} />
          <SubRating label="Ambience" value={review.ambience_rating} />
        </div>
      )}

      {review.comment && (
        <p className="text-[13px] mt-2.5 leading-relaxed whitespace-pre-line">{review.comment}</p>
      )}

      {review.review_items.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-2.5">
          {review.review_items.map(it => (
            <span
              key={it.id}
              className={cn(
                "inline-flex items-center gap-1 text-[12px] px-2 py-0.5 rounded-full border",
                it.rating >= 4 && "border-emerald-200 bg-emerald-50 dark:border-emerald-900/60 dark:bg-emerald-950/30",
                it.rating <= 2 && "border-red-200 bg-red-50 dark:border-red-900/60 dark:bg-red-950/30"
              )}
            >
              <UtensilsCrossed className="size-3 text-muted-foreground" />
              {it.name}
              <span className="inline-flex items-center gap-0.5 font-medium">
                {it.rating}<Star className="size-3 fill-amber-400 text-amber-400" />
              </span>
            </span>
          ))}
        </div>
      )}

      {responses.length > 0 && (
        <div className="mt-3 space-y-2">
          {responses.map(r => (
            <div key={r.id} className="border-l-2 border-foreground/15 pl-3">
              <p className="text-[12px] text-muted-foreground">
                {CHANNEL_LABEL[r.channel]} · {formatDistanceToNow(new Date(r.created_at), { addSuffix: true })}
              </p>
              <p className="text-[13px] leading-relaxed whitespace-pre-line">{r.message}</p>
            </div>
          ))}
        </div>
      )}

      {replying && (
        <RespondPanel
          review={review}
          restaurantName={restaurantName}
          staffId={staffId}
          onCancel={() => setReplying(false)}
          onSaved={r => { setReplying(false); onChange(r); }}
        />
      )}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function ReviewsPage() {
  const { outletId, staffId, orgName } = useOrg();
  const { can } = useRole();
  const canRespond = can("reviews");

  const [reviews, setReviews] = useState<ReviewRow[]>([]);
  const [loading, setLoading] = useState(true);
  const listPhase = useSkeletonHandoff(loading);
  const [loadError, setLoadError] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");

  // Initial load
  useEffect(() => {
    if (!outletId) return;
    let cancelled = false;
    getReviews(outletId)
      .then(rows => { if (!cancelled) { setReviews(rows); setLoadError(""); } })
      .catch(e => { if (!cancelled) setLoadError(e instanceof Error ? e.message : "Failed to load reviews"); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [outletId]);

  // Realtime: new reviews appear live
  useEffect(() => {
    if (!outletId) return;
    const sb = createClient();
    const channel = sb
      .channel(`reviews-${outletId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "reviews", filter: `outlet_id=eq.${outletId}` },
        async payload => {
          const id = (payload.new as { id: string }).id;
          const full = await getReview(id);
          if (!full) return;
          setReviews(prev => prev.some(r => r.id === id) ? prev : [full, ...prev]);
          toast(`New ${full.overall_rating}★ review`, {
            description: `${full.customer_name || "A guest"}${full.table_number ? ` · Table ${full.table_number}` : ""}${full.comment ? ` — “${full.comment.slice(0, 60)}${full.comment.length > 60 ? "…" : ""}”` : ""}`,
            icon: <MessageSquareHeart className="size-4 text-pink-500" />,
          });
        }
      )
      .subscribe();
    return () => { sb.removeChannel(channel); };
  }, [outletId]);

  function updateReview(r: ReviewRow) {
    setReviews(prev => prev.map(x => x.id === r.id ? r : x));
  }

  // ── Stats (exclude nothing — archived still count towards ratings) ──
  const stats = useMemo(() => {
    const total = reviews.length;
    const avg = total ? reviews.reduce((s, r) => s + r.overall_rating, 0) / total : 0;
    const positive = reviews.filter(r => r.sentiment === "positive").length;
    const awaiting = reviews.filter(r => r.status === "new").length;
    const dist = [5, 4, 3, 2, 1].map(n => ({ stars: n, count: reviews.filter(r => r.overall_rating === n).length }));
    return { total, avg, pctPositive: total ? Math.round((positive / total) * 100) : 0, awaiting, dist };
  }, [reviews]);

  const dishStats = useMemo(() => {
    const map = new Map<string, { name: string; sum: number; count: number }>();
    for (const r of reviews) {
      for (const it of r.review_items) {
        const key = it.name.trim().toLowerCase();
        const cur = map.get(key) ?? { name: it.name, sum: 0, count: 0 };
        cur.sum += it.rating; cur.count += 1;
        map.set(key, cur);
      }
    }
    const list = [...map.values()].map(d => ({ ...d, avg: d.sum / d.count }));
    const top = [...list].sort((a, b) => b.avg - a.avg || b.count - a.count).slice(0, 3);
    const topNames = new Set(top.map(d => d.name));
    const bottom = [...list]
      .filter(d => !topNames.has(d.name))
      .sort((a, b) => a.avg - b.avg || b.count - a.count)
      .slice(0, 3);
    return { top, bottom, any: list.length > 0 };
  }, [reviews]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reviews.filter(r => {
      if (filter === "archived") { if (r.status !== "archived") return false; }
      else {
        if (r.status === "archived") return false;
        if (filter === "needs_reply" && r.status !== "new") return false;
        if ((filter === "positive" || filter === "neutral" || filter === "negative") && r.sentiment !== filter) return false;
      }
      if (!q) return true;
      return (
        (r.customer_name ?? "").toLowerCase().includes(q) ||
        (r.customer_phone ?? "").includes(q) ||
        (r.comment ?? "").toLowerCase().includes(q) ||
        (r.table_number ?? "").toLowerCase() === q ||
        r.review_items.some(i => i.name.toLowerCase().includes(q))
      );
    });
  }, [reviews, filter, search]);

  const counts = useMemo(() => {
    const active = reviews.filter(r => r.status !== "archived");
    return {
      all: active.length,
      needs_reply: active.filter(r => r.status === "new").length,
      positive: active.filter(r => r.sentiment === "positive").length,
      neutral: active.filter(r => r.sentiment === "neutral").length,
      negative: active.filter(r => r.sentiment === "negative").length,
      archived: reviews.length - active.length,
    } satisfies Record<Filter, number>;
  }, [reviews]);

  const maxDist = Math.max(1, ...stats.dist.map(d => d.count));

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <Topbar
        title="Reviews"
        subtitle={loading ? "Loading…" : `${stats.total} review${stats.total !== 1 ? "s" : ""} · ${stats.awaiting} awaiting reply`}
      />

      <div className="flex-1 overflow-y-auto p-4 lg:p-6 space-y-5">
        {loadError && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/20 p-4 text-[13px]">
            <p className="font-medium text-amber-800 dark:text-amber-300">Couldn&apos;t load reviews</p>
            <p className="text-amber-700 dark:text-amber-400 mt-0.5">{loadError}. Make sure migration <code className="font-mono">013_reviews.sql</code> has been run in Supabase.</p>
          </div>
        )}

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="border rounded-xl p-4 bg-card">
            <div className="text-xs text-muted-foreground mb-1">Average rating</div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold tabular-nums">{stats.total ? stats.avg.toFixed(1) : "—"}</span>
              <Star className="size-4 fill-amber-400 text-amber-400 self-center" />
            </div>
          </div>
          <div className="border rounded-xl p-4 bg-card">
            <div className="text-xs text-muted-foreground mb-1">Total reviews</div>
            <div className="text-2xl font-bold tabular-nums">{stats.total.toLocaleString("en-IN")}</div>
          </div>
          <div className="border rounded-xl p-4 bg-card">
            <div className="text-xs text-muted-foreground mb-1">Positive</div>
            <div className="text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {stats.total ? `${stats.pctPositive}%` : "—"}
            </div>
          </div>
          <div className="border rounded-xl p-4 bg-card">
            <div className="text-xs text-muted-foreground mb-1">Awaiting response</div>
            <div className={cn("text-2xl font-bold tabular-nums", stats.awaiting > 0 && "text-amber-600 dark:text-amber-400")}>
              {stats.awaiting}
            </div>
          </div>
        </div>

        {/* Distribution + dishes */}
        <div className="grid md:grid-cols-2 gap-3">
          <div className="border rounded-xl p-4 bg-card">
            <h3 className="text-xs font-semibold mb-3">Rating distribution</h3>
            <div className="space-y-1.5">
              {stats.dist.map(d => (
                <div key={d.stars} className="flex items-center gap-2 text-[12px]">
                  <span className="w-6 inline-flex items-center gap-0.5 tabular-nums text-muted-foreground">
                    {d.stars}<Star className="size-3 fill-amber-400 text-amber-400" />
                  </span>
                  <VelocityBar
                    value={d.count} max={maxDist}
                    className="flex-1 h-2 bg-foreground/10"
                    fillClassName={d.stars >= 4 ? "bg-emerald-500" : d.stars === 3 ? "bg-amber-400" : "bg-red-500"}
                    ariaLabel={`${d.stars} star reviews`}
                  />
                  <span className="w-8 text-right tabular-nums text-muted-foreground">{d.count}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="border rounded-xl p-4 bg-card">
            <h3 className="text-xs font-semibold mb-3">Top &amp; bottom dishes</h3>
            {!dishStats.any ? (
              <p className="text-[12px] text-muted-foreground">Dish ratings will appear here once guests rate what they ate.</p>
            ) : (
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground flex items-center gap-1">
                    <ThumbsUp className="size-3 text-emerald-500" /> Loved
                  </p>
                  {dishStats.top.map(d => (
                    <div key={d.name} className="flex items-center justify-between gap-2 text-[12px]">
                      <span className="truncate">{d.name}</span>
                      <span className="shrink-0 tabular-nums font-medium">{d.avg.toFixed(1)}★ <span className="text-muted-foreground font-normal">({d.count})</span></span>
                    </div>
                  ))}
                </div>
                <div className="space-y-1.5">
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground flex items-center gap-1">
                    <ThumbsDown className="size-3 text-red-500" /> Needs work
                  </p>
                  {dishStats.bottom.length === 0 ? (
                    <p className="text-[12px] text-muted-foreground">—</p>
                  ) : dishStats.bottom.map(d => (
                    <div key={d.name} className="flex items-center justify-between gap-2 text-[12px]">
                      <span className="truncate">{d.name}</span>
                      <span className="shrink-0 tabular-nums font-medium">{d.avg.toFixed(1)}★ <span className="text-muted-foreground font-normal">({d.count})</span></span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex gap-1 flex-wrap">
            {FILTERS.map(f => (
              <button
                key={f.key}
                onClick={() => setFilter(f.key)}
                className={cn(
                  "text-xs px-3 h-8 rounded-full border transition-colors inline-flex items-center gap-1.5",
                  filter === f.key ? "bg-foreground text-background border-foreground" : "bg-card hover:bg-muted"
                )}
              >
                {f.label}
                <span className={cn("text-[11px] tabular-nums", filter === f.key ? "opacity-70" : "text-muted-foreground")}>
                  {counts[f.key]}
                </span>
              </button>
            ))}
          </div>
          <div className="relative sm:ml-auto sm:w-64">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
            <Input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search name, dish, comment…"
              className="h-8 pl-8 pr-8 text-xs"
            />
            {search && (
              <button onClick={() => setSearch("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" aria-label="Clear search">
                <X className="size-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* List */}
        {listPhase !== "content" ? (
          <div className="space-y-3" aria-busy="true">
            {listPhase === "skeleton" && Array.from({ length: 3 }, (_, i) => (
              <div key={i} className="rounded-xl border bg-card p-4 space-y-3">
                <div className="flex justify-between"><Skeleton className="h-4 w-40" /><Skeleton className="h-5 w-20 rounded-full" /></div>
                <Skeleton className="h-3.5 w-28" />
                <Skeleton className="h-3.5 w-full" /><Skeleton className="h-3.5 w-4/5" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed bg-card py-14 text-center">
            <Inbox className="size-7 text-muted-foreground/50 mx-auto mb-2" />
            <p className="text-sm font-medium">{reviews.length === 0 ? "No reviews yet" : "No reviews match"}</p>
            <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
              {reviews.length === 0
                ? "After a bill is paid, tap “Get review” in the POS (or “Review QR” on an order) and show the QR to the guest."
                : "Try a different filter or search."}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map(r => (
              <ReviewCard
                key={r.id}
                review={r}
                restaurantName={orgName}
                staffId={staffId}
                canRespond={canRespond}
                onChange={updateReview}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
