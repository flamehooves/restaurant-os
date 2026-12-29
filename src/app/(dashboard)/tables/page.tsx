"use client";

import { useState, useEffect, useRef } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Topbar } from "@/components/layout/topbar";
import { useOrg } from "@/contexts/org-context";
import { getRestaurantTables, createRestaurantTable, updateRestaurantTable, deleteRestaurantTable, markTableFree } from "@/lib/crud";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { Printer, Download, Plus, X, Pencil, Check, Store, LayoutGrid, QrCode, Clock, UserX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { limitMessage } from "@/lib/plans";
import { TableGraphic } from "@/components/tables/table-graphic";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { TABLE_STATUS, TABLE_STATUS_ORDER, tableStatus, type TableStatus } from "@/lib/table-status";

interface TableEntry {
  id: string;
  label: string;
  section: string;
  capacity: number;
  status: string;
  occupied_since?: string | null;
}

// ─── QR Codes view ───────────────────────────────────────────────────────────

function downloadSVG(id: string, label: string) {
  const container = document.getElementById(`qr-svg-${id}`);
  const svg = container?.querySelector("svg");
  if (!svg) return;
  const blob = new Blob([svg.outerHTML], { type: "image/svg+xml" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `table-${label}-qr.svg`;
  a.click();
}

function QRCard({
  entry, baseUrl, onDelete, onRename,
}: {
  entry: TableEntry; baseUrl: string;
  onDelete: (id: string) => void;
  onRename: (id: string, label: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft]     = useState(entry.label);
  // The table's id, not its name: names repeat across restaurants, and a renamed table keeps its QR
  const url = `${baseUrl.replace(/\/+$/, "")}/order/${entry.id}`;

  function commitRename() {
    const trimmed = draft.trim();
    if (trimmed) onRename(entry.id, trimmed);
    setEditing(false);
  }

  return (
    <div className="group relative border rounded-2xl bg-card p-5 flex flex-col items-center gap-3 print:break-inside-avoid print:border print:shadow-none print:p-4">
      <button
        onClick={() => onDelete(entry.id)}
        aria-label={`Remove QR code for Table ${entry.label}`}
        className="print:hidden absolute top-2.5 right-2.5 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity p-1 rounded-full hover:bg-destructive/10 text-muted-foreground hover:text-destructive"
      >
        <X className="size-3.5" aria-hidden="true" />
      </button>

      <div id={`qr-svg-${entry.id}`} className="p-3 bg-white rounded-xl border">
        <QRCodeSVG value={url} size={130} level="M" includeMargin={false} />
      </div>

      <div className="text-center w-full">
        {editing ? (
          <div className="flex items-center gap-1 justify-center">
            <input
              autoFocus value={draft}
              onChange={e => setDraft(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter") commitRename(); if (e.key === "Escape") setEditing(false); }}
              aria-label="Table name"
              className="text-lg font-bold text-center w-24 border-b-2 border-foreground bg-transparent outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <button onClick={commitRename} aria-label="Save table name" className="p-0.5 text-emerald-600"><Check className="size-3.5" aria-hidden="true" /></button>
          </div>
        ) : (
          <button
            onClick={() => { setEditing(true); setDraft(entry.label); }}
            className="print:hidden group/label flex items-center gap-1 mx-auto"
          >
            <span className="text-xl font-bold tracking-tight">Table {entry.label}</span>
            <Pencil className="size-3 text-muted-foreground opacity-0 group-hover/label:opacity-100 transition-opacity" />
          </button>
        )}
        <p className="hidden print:block text-xl font-bold">Table {entry.label}</p>
        <p className="text-xs text-muted-foreground mt-0.5">{entry.section} · {entry.capacity} seats</p>
      </div>

      <p className="text-[13px] text-muted-foreground text-center leading-tight max-w-[140px]">
        Scan to view menu &amp; place your order
      </p>

      <button
        onClick={() => downloadSVG(entry.id, entry.label)}
        className="print:hidden flex items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground transition-colors"
      >
        <Download className="size-3" /> Download SVG
      </button>
    </div>
  );
}

function AddCard({ onAdd }: { onAdd: (label: string, section: string, capacity: number) => void }) {
  const [open, setOpen]         = useState(false);
  const [label, setLabel]       = useState("");
  const [section, setSection]   = useState("Main");
  const [capacity, setCapacity] = useState("4");

  function submit() {
    const trimmed = label.trim();
    if (!trimmed) return;
    onAdd(trimmed, section.trim() || "Main", parseInt(capacity) || 4);
    setLabel(""); setSection("Main"); setCapacity("4"); setOpen(false);
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="border-2 border-dashed rounded-2xl bg-card/50 p-5 flex flex-col items-center justify-center gap-2 min-h-[300px] text-muted-foreground hover:text-foreground hover:border-foreground/30 hover:bg-muted/20 transition-all print:hidden"
      >
        <div className="size-10 rounded-full border-2 border-dashed flex items-center justify-center">
          <Plus className="size-5" />
        </div>
        <span className="text-sm font-medium">Add table QR</span>
      </button>
    );
  }

  return (
    <div className="border-2 border-dashed rounded-2xl bg-card p-5 flex flex-col gap-4 print:hidden">
      <p className="text-sm font-semibold">New table QR</p>
      <div className="space-y-3">
        <div>
          <label className="text-xs text-muted-foreground mb-1 block">Table name / number *</label>
          <input
            autoFocus value={label}
            onChange={e => setLabel(e.target.value)}
            onKeyDown={e => e.key === "Enter" && submit()}
            placeholder="e.g. T11, VIP 1, Rooftop 3"
            className="w-full text-sm bg-muted rounded-lg px-3 py-2 border-0 outline-none focus:ring-1 focus:ring-ring"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Section</label>
            <input value={section} onChange={e => setSection(e.target.value)} placeholder="Main"
              className="w-full text-sm bg-muted rounded-lg px-3 py-2 border-0 outline-none focus:ring-1 focus:ring-ring" />
          </div>
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Capacity</label>
            <input type="number" min={1} value={capacity} onChange={e => setCapacity(e.target.value)}
              className="w-full text-sm bg-muted rounded-lg px-3 py-2 border-0 outline-none focus:ring-1 focus:ring-ring" />
          </div>
        </div>
      </div>
      {/* Stacked so the buttons never overflow a narrow card */}
      <div className="flex flex-col gap-2">
        <Button size="sm" className="w-full h-9 text-xs" onClick={submit} disabled={!label.trim()}>
          <Plus className="size-3 mr-1" /> Create QR
        </Button>
        <Button size="sm" variant="outline" className="w-full h-9 text-xs" onClick={() => setOpen(false)}>Cancel</Button>
      </div>
    </div>
  );
}

// ─── Floor Status view ───────────────────────────────────────────────────────

function FloorCard({ entry, onSetStatus }: { entry: TableEntry; onSetStatus: (id: string, status: TableStatus) => void }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (entry.status !== "occupied") return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [entry.status]);

  const status = tableStatus(entry.status);
  const st = TABLE_STATUS[status];
  const isOccupied = status === "occupied";
  const elapsedMs = isOccupied && entry.occupied_since
    ? now - new Date(entry.occupied_since).getTime()
    : 0;

  function formatElapsed(ms: number) {
    const s = Math.floor(ms / 1000);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    if (h > 0) return `${h}h ${m}m`;
    if (m > 0) return `${m}m ${String(sec).padStart(2, "0")}s`;
    return `${sec}s`;
  }

  return (
    <div
      className="border-2 rounded-2xl p-4 flex flex-col gap-3 transition-colors"
      style={{
        borderColor: `color-mix(in oklab, ${st.color} 45%, var(--border))`,
        background: `color-mix(in oklab, ${st.color} 6%, var(--card))`,
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-lg font-bold leading-tight truncate">Table {entry.label}</p>
          <p className="text-xs text-muted-foreground truncate">{entry.section} · {entry.capacity} seats</p>
        </div>
        <span className="flex items-center gap-1.5 text-[12px] font-semibold px-2 py-0.5 rounded-full border bg-card shrink-0 whitespace-nowrap">
          <span className="size-2 rounded-full" style={{ background: st.color }} />
          {st.label}
        </span>
      </div>

      <div className="flex justify-center py-1">
        <TableGraphic number={entry.label} capacity={entry.capacity} status={status} scale={1.5} />
      </div>

      {isOccupied && (
        <p
          className="flex items-center justify-center gap-1.5 text-sm font-semibold tabular-nums whitespace-nowrap -mt-1"
          style={{ color: st.color }}
        >
          <Clock className="size-3.5 shrink-0" />
          {formatElapsed(elapsedMs)}
        </p>
      )}

      <div className="flex items-center gap-2 min-h-8 mt-auto">
        {isOccupied ? (
          <Button size="sm" variant="outline" className="h-8 w-full text-xs" onClick={() => onSetStatus(entry.id, "available")}>
            <UserX className="size-3 mr-1.5" /> Mark Free
          </Button>
        ) : (
          <select
            value={status}
            onChange={e => onSetStatus(entry.id, e.target.value as TableStatus)}
            className="h-8 w-full rounded-md border bg-card px-2 text-xs"
            aria-label={`Set status for table ${entry.label}`}
          >
            {(["available", "reserved", "cleaning"] as TableStatus[]).map(k => (
              <option key={k} value={k}>{TABLE_STATUS[k].label}</option>
            ))}
          </select>
        )}
      </div>
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

const QR_BASE_KEY = "restos.qrBaseUrl";
const LIVE_SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "";

function isLocalUrl(u: string) {
  try { return /^(localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0)$/.test(new URL(u).hostname); } catch { return true; }
}

function defaultQrBase() {
  if (typeof window === "undefined") return LIVE_SITE || "https://yourapp.com";
  try {
    const saved = localStorage.getItem(QR_BASE_KEY);
    if (saved && !(isLocalUrl(saved) && LIVE_SITE)) return saved;
  } catch {}
  const origin = window.location.origin;
  return isLocalUrl(origin) && LIVE_SITE ? LIVE_SITE : origin;
}

export default function TablesPage() {
  const { outletId, planId } = useOrg();
  const [tables, setTables]   = useState<TableEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView]       = useState<"qr" | "floor">("floor");
  // Where the QR codes point. A phone can't open "localhost", so on a dev machine default
  // to the live site (NEXT_PUBLIC_SITE_URL); an edited address is remembered on this device.
  const [baseUrl, setBaseUrlState] = useState(defaultQrBase);
  const setBaseUrl = (v: string) => { setBaseUrlState(v); try { localStorage.setItem(QR_BASE_KEY, v); } catch {} };
  const baseIsLocal = isLocalUrl(baseUrl);

  async function load() {
    const data = await getRestaurantTables(outletId);
    setTables(data.map(t => ({
      id:             t.id,
      label:          t.number,
      section:        t.section ?? "Main",
      capacity:       t.capacity ?? 4,
      status:         (t as Record<string, unknown>).status as string ?? "available",
      occupied_since: (t as Record<string, unknown>).occupied_since as string | null,
    })));
    setLoading(false);
  }

  useEffect(() => {
    load();

    // Realtime: update floor status live
    const supabase = createClient();
    const channel = supabase
      .channel(`tables-floor-${outletId}`)
      .on("postgres_changes", {
        event: "UPDATE",
        schema: "public",
        table: "restaurant_tables",
        filter: `outlet_id=eq.${outletId}`,
      }, (payload) => {
        const u = payload.new as Record<string, unknown>;
        setTables(prev => prev.map(t =>
          t.id === u.id
            ? { ...t, status: u.status as string, occupied_since: u.occupied_since as string | null }
            : t
        ));
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [outletId]);

  async function addTable(label: string, section: string, capacity: number) {
    const over = limitMessage(planId, "tables", tables.length);
    if (over) { toast.error(over); return; }
    const { data, error } = await createRestaurantTable(outletId, { number: label, section, capacity });
    if (error) { toast.error("Failed to add table: " + error.message); return; }
    await load();
    toast.success(`Table ${label} added`);
  }

  async function deleteTable(id: string) {
    const err = await deleteRestaurantTable(id);
    if (err) { toast.error("Delete failed"); return; }
    setTables(prev => prev.filter(t => t.id !== id));
  }

  async function renameTable(id: string, label: string) {
    const err = await updateRestaurantTable(id, { number: label });
    if (err) { toast.error("Rename failed"); return; }
    setTables(prev => prev.map(t => t.id === id ? { ...t, label } : t));
  }

  async function handleSetStatus(id: string, status: TableStatus) {
    const current = tables.find(t => t.id === id);
    if (!current || current.status === status) return;
    if (status === "available" && current.status === "occupied") {
      await markTableFree(id);
    } else {
      const err = await updateRestaurantTable(id, { status });
      if (err) { toast.error("Failed to update table: " + err.message); return; }
    }
    setTables(prev => prev.map(t => t.id === id ? { ...t, status, occupied_since: status === "occupied" ? t.occupied_since : null } : t));
    toast.success(`Table ${current.label} — ${TABLE_STATUS[status].label}`);
  }

  const occupiedCount  = tables.filter(t => t.status === "occupied").length;
  const availableCount = tables.filter(t => t.status === "available").length;

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <Topbar
        title="Tables"
        subtitle={loading ? "Loading…" : `${tables.length} tables · ${occupiedCount} occupied · ${availableCount} available`}
      >
        <SegmentedControl
          ariaLabel="Tables view"
          value={view}
          onChange={setView}
          options={[
            { value: "qr", label: "QR Codes", icon: QrCode },
            {
              value: "floor", label: "Floor Status", icon: LayoutGrid,
              badge: occupiedCount > 0 ? (
                <span className="size-4 rounded-full bg-red-500 text-white text-[11px] font-bold flex items-center justify-center">
                  {occupiedCount}
                </span>
              ) : undefined,
            },
          ]}
        />
        {/* Always rendered (hidden on Floor view) so the view toggle doesn't shift sideways */}
        <Button
          size="sm" variant="outline"
          className={cn("h-8 gap-1.5 text-xs print:hidden", view !== "qr" && "invisible")}
          onClick={() => window.print()}
          tabIndex={view === "qr" ? 0 : -1}
          aria-hidden={view !== "qr"}
        >
          <Printer className="size-3" /> Print All
        </Button>
      </Topbar>

      <div className="flex-1 overflow-y-auto p-6 space-y-6 print:p-4">
        {view === "qr" && (
          <>
            {/* Base URL config */}
            <div className="print:hidden border rounded-xl bg-card p-4 flex flex-col sm:flex-row items-start sm:items-center gap-3">
              <div className="flex-1 min-w-0 w-full">
                <p className="text-xs font-medium mb-1">Your app / website URL</p>
                <input
                  value={baseUrl}
                  onChange={e => setBaseUrl(e.target.value)}
                  className="w-full text-xs bg-muted rounded-md px-3 py-1.5 font-mono border-0 outline-none focus:ring-1 focus:ring-ring"
                  placeholder="https://yourapp.com"
                />
              </div>
              {tables[0] && (
                <a href={`${baseUrl.replace(/\/+$/, "")}/order/${tables[0].id}`} target="_blank" rel="noreferrer"
                  className="text-[13px] font-medium underline underline-offset-2 shrink-0 hover:text-foreground text-muted-foreground">
                  Test Table {tables[0].label} link
                </a>
              )}
            </div>
            {baseIsLocal && (
              <div role="alert" className="print:hidden rounded-xl border border-red-200 bg-red-50 dark:border-red-900/60 dark:bg-red-950/20 p-4 text-sm text-red-800 dark:text-red-300">
                <p className="font-medium">Phones can&apos;t open this address</p>
                <p className="mt-1 text-[13px]">
                  &quot;localhost&quot; means the phone itself, so these QR codes won&apos;t open anything. Put your live website address above
                  {LIVE_SITE ? "" : ", or this computer's Wi-Fi address (like http://192.168.1.46:3000) for testing on the same Wi-Fi"}.
                </p>
                {LIVE_SITE && (
                  <button type="button" onClick={() => setBaseUrl(LIVE_SITE)}
                    className="mt-2 inline-flex h-8 items-center rounded-md bg-red-600 px-3 text-xs font-medium text-white hover:bg-red-700">
                    Use {LIVE_SITE.replace(/^https?:\/\//, "")}
                  </button>
                )}
              </div>
            )}

            {loading ? (
              <div className="flex items-center justify-center py-20 text-xs text-muted-foreground">Loading tables…</div>
            ) : tables.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-24 text-center">
                <div className="size-14 rounded-2xl bg-muted flex items-center justify-center mb-4">
                  <Store className="size-6 text-muted-foreground" />
                </div>
                <p className="text-sm font-medium mb-1">No tables yet</p>
                <p className="text-xs text-muted-foreground mb-4">Add your first table to generate a QR code for it.</p>
              </div>
            ) : null}

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 print:grid-cols-4 print:gap-6">
              {tables.map(entry => (
                <QRCard
                  key={entry.id}
                  entry={entry}
                  baseUrl={baseUrl}
                  onDelete={deleteTable}
                  onRename={renameTable}
                />
              ))}
              <AddCard onAdd={addTable} />
            </div>
          </>
        )}

        {view === "floor" && (
          <>
            {loading ? (
              <div className="flex items-center justify-center py-20 text-xs text-muted-foreground">Loading tables…</div>
            ) : tables.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-24 text-center">
                <div className="size-14 rounded-2xl bg-muted flex items-center justify-center mb-4">
                  <LayoutGrid className="size-6 text-muted-foreground" />
                </div>
                <p className="text-sm font-medium mb-1">No tables yet</p>
                <p className="text-xs text-muted-foreground mb-4">Add tables in the QR Codes tab first.</p>
              </div>
            ) : (
              <>
                {/* Floor summary */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  {TABLE_STATUS_ORDER.map(k => (
                    <div key={k} className="border rounded-xl p-4 bg-card text-center">
                      <div className="flex items-center justify-center gap-2">
                        <span className="size-2.5 rounded-full" style={{ background: TABLE_STATUS[k].color }} />
                        <span className="text-2xl font-bold tabular-nums">
                          {tables.filter(t => tableStatus(t.status) === k).length}
                        </span>
                      </div>
                      <div className="text-xs text-muted-foreground mt-0.5">{TABLE_STATUS[k].label}</div>
                    </div>
                  ))}
                  <div className="border rounded-xl p-4 bg-card text-center">
                    <div className="text-2xl font-bold tabular-nums">{tables.length}</div>
                    <div className="text-xs text-muted-foreground mt-0.5">Total Tables</div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                  {tables.map(entry => (
                    <FloorCard key={entry.id} entry={entry} onSetStatus={handleSetStatus} />
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </div>

      <style jsx global>{`
        @media print {
          aside, header, [data-topbar], .print\\:hidden { display: none !important; }
        }
      `}</style>
    </div>
  );
}
