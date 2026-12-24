"use client";

import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { TableGraphic } from "@/components/tables/table-graphic";
import { TABLE_STATUS, TABLE_STATUS_ORDER, tableStatus, type TableStatus } from "@/lib/table-status";
import { cn } from "@/lib/utils";
import { Check, MoreVertical } from "lucide-react";

export interface PickerTable {
  id: string; number: string; section: string; capacity: number; status: string;
  occupied_since?: string | null;
}

const SETTABLE: TableStatus[] = ["available", "reserved", "cleaning"];

/**
 * Table picker for the POS: every table drawn with its chairs and status colour,
 * a live count per status, and a menu on free tables so the cashier can mark them
 * Available / Reserved / Inactive without leaving the POS.
 */
export function TablePicker({
  open, onOpenChange, tables, selected, onPick, onSetStatus,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  tables: PickerTable[];
  selected: string | null;
  onPick: (t: PickerTable) => void;
  onSetStatus: (t: PickerTable, status: TableStatus) => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!open) return;
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, [open]);

  const counts = TABLE_STATUS_ORDER.map(s => ({ s, n: tables.filter(t => tableStatus(t.status) === s).length }));
  const sections = [...new Set(tables.map(t => t.section || "Main"))];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Select a Table</DialogTitle>
          <DialogDescription asChild>
            <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1">
              {counts.map(({ s, n }) => (
                <span key={s} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span className="size-2.5 rounded-full" style={{ background: TABLE_STATUS[s].color }} />
                  {TABLE_STATUS[s].label} <b className="text-foreground tabular-nums">{n}</b>
                </span>
              ))}
            </div>
          </DialogDescription>
        </DialogHeader>

        {tables.length === 0 ? (
          <p className="text-sm text-muted-foreground py-6 text-center">No tables found. Add tables in the Tables section.</p>
        ) : (
          <div className="overflow-y-auto -mx-1 px-1 space-y-4">
            {sections.map(section => (
              <div key={section}>
                {sections.length > 1 && (
                  <p className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground mb-2">{section}</p>
                )}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {tables.filter(t => (t.section || "Main") === section).map(t => {
                    const st = tableStatus(t.status);
                    const isSel = selected === t.number;
                    const mins = st === "occupied" && t.occupied_since
                      ? Math.max(0, Math.floor((now - new Date(t.occupied_since).getTime()) / 60000))
                      : null;
                    return (
                      <div key={t.id} className={cn(
                        "relative rounded-xl border transition-colors",
                        isSel ? "border-foreground ring-1 ring-foreground" : "hover:border-foreground/40",
                      )}>
                        <button
                          type="button"
                          onClick={() => onPick(t)}
                          className="w-full flex flex-col items-center gap-1 px-2 pt-3 pb-2.5"
                          aria-label={`Table ${t.number}, ${t.capacity} seats, ${TABLE_STATUS[st].label}`}
                        >
                          <TableGraphic number={t.number} capacity={t.capacity} status={st} minutes={mins} scale={0.9} />
                          <span className="text-xs text-muted-foreground">{t.capacity} seats</span>
                          <span className="text-xs font-semibold" style={{ color: TABLE_STATUS[st].color }}>
                            {st === "occupied" ? "Occupied · resume" : TABLE_STATUS[st].label}
                          </span>
                        </button>
                        {st !== "occupied" && (
                          <DropdownMenu>
                            <DropdownMenuTrigger
                              className="absolute top-1.5 right-1.5 size-7 rounded-md flex items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground"
                              aria-label={`Change status of table ${t.number}`}
                            >
                              <MoreVertical className="size-4" />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuLabel className="text-xs">Table {t.number}</DropdownMenuLabel>
                              <DropdownMenuSeparator />
                              {SETTABLE.map(s => (
                                <DropdownMenuItem key={s} onClick={() => onSetStatus(t, s)} className="gap-2">
                                  <span className="size-2.5 rounded-full" style={{ background: TABLE_STATUS[s].color }} />
                                  Mark {TABLE_STATUS[s].label.toLowerCase()}
                                  {st === s && <Check className="size-3.5 ml-auto" />}
                                </DropdownMenuItem>
                              ))}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
