"use client";

import { cn } from "@/lib/utils";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { inr } from "@/lib/franchise";

// ─── Layout bits ──────────────────────────────────────────────────────────────

export function Panel({ title, icon: Icon, right, children, className }: {
  title: string; icon?: React.ElementType; right?: React.ReactNode; children: React.ReactNode; className?: string;
}) {
  return (
    <div className={cn("border rounded-xl bg-card p-4 flex flex-col min-w-0", className)}>
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          {Icon && <Icon className="size-4 text-muted-foreground shrink-0" />}
          <h3 className="text-sm font-semibold truncate">{title}</h3>
        </div>
        {right}
      </div>
      {children}
    </div>
  );
}

export function KpiTile({ label, value, sub, icon: Icon, tone }: {
  label: string; value: string; sub?: React.ReactNode; icon: React.ElementType; tone?: "good" | "warn" | "bad";
}) {
  return (
    <div className="border rounded-xl bg-card p-4 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground truncate">{label}</p>
        <Icon className="size-4 text-muted-foreground shrink-0" />
      </div>
      <p className={cn("text-xl font-bold tabular-nums mt-1.5 truncate",
        tone === "good" && "text-emerald-600 dark:text-emerald-400",
        tone === "warn" && "text-amber-600 dark:text-amber-400",
        tone === "bad" && "text-red-600 dark:text-red-400")}>{value}</p>
      {sub && <div className="text-[12px] text-muted-foreground mt-0.5 truncate">{sub}</div>}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, text, action }: {
  icon: React.ElementType; title: string; text: string; action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6">
      <div className="size-12 rounded-2xl bg-muted flex items-center justify-center mb-3">
        <Icon className="size-5 text-muted-foreground" />
      </div>
      <p className="text-sm font-medium">{title}</p>
      <p className="text-xs text-muted-foreground max-w-sm mt-1">{text}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder, className }: {
  value: string; onChange: (v: string) => void; placeholder: string; className?: string;
}) {
  return (
    <div className={cn("relative", className)}>
      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
      <Input value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} className="pl-8 h-8 text-sm" />
    </div>
  );
}

export function Pills<T extends string>({ value, onChange, options }: {
  value: T; onChange: (v: T) => void; options: { key: T; label: string; count?: number }[];
}) {
  return (
    <div className="flex flex-wrap gap-1">
      {options.map(o => (
        <button key={o.key} type="button" onClick={() => onChange(o.key)}
          className={cn("px-2.5 py-1 rounded-full text-xs font-medium transition-colors",
            value === o.key ? "bg-foreground text-background" : "bg-muted text-muted-foreground hover:text-foreground")}>
          {o.label}{o.count !== undefined && <span className="ml-1 opacity-70 tabular-nums">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

// ─── Status pill ──────────────────────────────────────────────────────────────

const TONES = {
  green: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
  amber: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  red: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  blue: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  violet: "bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-400",
  muted: "bg-muted text-muted-foreground",
} as const;
export type Tone = keyof typeof TONES;

const STATUS_TONE: Record<string, Tone> = {
  // invoices
  draft: "muted", sent: "blue", paid: "green", overdue: "red", void: "muted",
  // tasks
  todo: "muted", in_progress: "blue", done: "green", blocked: "red",
  // franchisees / locations
  onboarding: "violet", active: "green", suspended: "amber", terminated: "red",
  planned: "muted", fit_out: "violet", open: "green", temporarily_closed: "amber", closed: "red",
  // audits
  pass: "green", conditional: "amber", fail: "red",
  // fees / renewal
  pending: "amber", partial: "amber", waived: "muted", renewal_due: "amber", renewed: "green", expired: "red",
  // interviews
  scheduled: "blue", completed: "green", cancelled: "muted", no_show: "red",
  proceed: "green", hold: "amber", reject: "red",
};

export function StatusPill({ status, label, tone, className }: { status: string; label?: string; tone?: Tone; className?: string }) {
  return (
    <span className={cn("inline-flex items-center text-[11px] font-semibold px-1.5 py-0.5 rounded whitespace-nowrap",
      TONES[tone ?? STATUS_TONE[status] ?? "muted"], className)}>
      {label ?? status.replace(/_/g, " ").replace(/^\w/, c => c.toUpperCase())}
    </span>
  );
}

export function ProgressBar({ pct, className }: { pct: number; className?: string }) {
  return (
    <div className={cn("h-1.5 w-full rounded-full bg-muted overflow-hidden", className)}>
      <div className="h-full rounded-full" style={{ width: `${Math.min(100, Math.max(0, pct))}%`, background: "var(--series-1)" }} />
    </div>
  );
}

// ─── Forms ────────────────────────────────────────────────────────────────────

export function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("space-y-1.5 min-w-0", className)}>
      <Label className="text-xs">{label}</Label>
      {children}
    </div>
  );
}

export const selectCls = "w-full h-9 text-sm bg-background border border-input rounded-md px-2.5 outline-none focus:ring-1 focus:ring-ring";
export const textareaCls = "w-full text-sm bg-background border border-input rounded-md px-3 py-2 outline-none focus:ring-1 focus:ring-ring resize-none";

export function NativeSelect({ value, onChange, options, className }: {
  value: string; onChange: (v: string) => void; options: { key: string; label: string }[]; className?: string;
}) {
  return (
    <select value={value} onChange={e => onChange(e.target.value)} className={cn(selectCls, className)}>
      {options.map(o => <option key={o.key} value={o.key}>{o.label}</option>)}
    </select>
  );
}

/** "" → null, otherwise Number */
export const numOrNull = (s: string) => (s.trim() === "" ? null : Number(s));
export const strOrNull = (s: string | null | undefined) => (s && s.trim() ? s.trim() : null);

// ─── Charts ───────────────────────────────────────────────────────────────────

export const AXIS = { fontSize: 12, fill: "var(--muted-foreground)" };

export function ChartTooltip({ active, payload, label, money = true }: {
  active?: boolean; payload?: { name?: string; value?: number; color?: string; payload?: { fill?: string } }[];
  label?: string | number; money?: boolean;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
      {label !== undefined && <p className="font-medium mb-1">{label}</p>}
      {payload.map((p, i) => (
        <div key={i} className="flex items-center gap-2">
          <span className="size-2 rounded-full" style={{ background: p.color ?? p.payload?.fill }} />
          <span className="text-muted-foreground">{p.name}</span>
          <span className="ml-auto pl-3 font-semibold tabular-nums">{money ? inr(Number(p.value ?? 0)) : p.value}</span>
        </div>
      ))}
    </div>
  );
}

export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
      {items.map(i => (
        <span key={i.label} className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ background: i.color }} />
          <span className="text-muted-foreground">{i.label}</span>
        </span>
      ))}
    </div>
  );
}

export const SERIES = ["var(--series-1)", "var(--series-2)", "var(--series-3)", "var(--series-4)"];
