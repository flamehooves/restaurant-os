import { TABLE_STATUS, tableStatus } from "@/lib/table-status";
import { cn } from "@/lib/utils";

// Geometry (SVG units)
const SEAT_W = 16;   // chair width along the table edge
const SEAT_D = 11;   // chair depth away from the table
const GAP = 4;       // space between chair and table
const PITCH = 24;    // distance between chair centres along an edge
const PAD = 2;

type Side = "top" | "bottom" | "left" | "right";

/** How many chairs go on each side for a given capacity. */
function seatLayout(n: number): { top: number; bottom: number; left: number; right: number; w: number; h: number } {
  const seats = Math.max(1, Math.min(n, 20));
  if (seats <= 4) {
    // Square table, one chair per side: top, bottom, right, left
    return {
      top: 1,
      bottom: seats >= 2 ? 1 : 0,
      right: seats >= 3 ? 1 : 0,
      left: seats >= 4 ? 1 : 0,
      w: 46, h: 46,
    };
  }
  // Long table: chairs along the long sides, one at each end from 6 seats
  const ends = seats >= 6 ? 2 : 0;
  const sides = seats - ends;
  const top = Math.ceil(sides / 2);
  const bottom = Math.floor(sides / 2);
  return {
    top, bottom,
    left: ends ? 1 : 0, right: ends ? 1 : 0,
    w: Math.max(56, top * PITCH + 8), h: 44,
  };
}

export function TableGraphic({
  number, capacity, status, minutes, className, scale = 1,
}: {
  number: string;
  capacity: number;
  status: string;
  /** Minutes occupied — shown under the number when occupied */
  minutes?: number | null;
  className?: string;
  /** Pixel size multiplier — keeps every table drawn at the same scale */
  scale?: number;
}) {
  const st = TABLE_STATUS[tableStatus(status)];
  const L = seatLayout(capacity);
  const margin = PAD + SEAT_D + GAP;
  const vbW = L.w + margin * 2;
  const vbH = L.h + margin * 2;
  const tx = margin, ty = margin;

  const chairs: { x: number; y: number; w: number; h: number; side: Side }[] = [];
  const along = (count: number, length: number) =>
    Array.from({ length: count }, (_, i) => (length - (count - 1) * PITCH) / 2 + i * PITCH);

  for (const cx of along(L.top, L.w))
    chairs.push({ x: tx + cx - SEAT_W / 2, y: ty - GAP - SEAT_D, w: SEAT_W, h: SEAT_D, side: "top" });
  for (const cx of along(L.bottom, L.w))
    chairs.push({ x: tx + cx - SEAT_W / 2, y: ty + L.h + GAP, w: SEAT_W, h: SEAT_D, side: "bottom" });
  for (const cy of along(L.left, L.h))
    chairs.push({ x: tx - GAP - SEAT_D, y: ty + cy - SEAT_W / 2, w: SEAT_D, h: SEAT_W, side: "left" });
  for (const cy of along(L.right, L.h))
    chairs.push({ x: tx + L.w + GAP, y: ty + cy - SEAT_W / 2, w: SEAT_D, h: SEAT_W, side: "right" });

  const showMinutes = tableStatus(status) === "occupied" && minutes != null;

  return (
    <svg
      viewBox={`0 0 ${vbW} ${vbH}`}
      width={vbW * scale}
      height={vbH * scale}
      className={cn("block", className)}
      role="img"
      aria-label={`Table ${number}, ${capacity} seats, ${st.label}`}
    >
      {chairs.map((c, i) => {
        // Backrest: a thicker strip on the edge away from the table
        const back =
          c.side === "top"    ? { x: c.x, y: c.y, w: c.w, h: 3.5 } :
          c.side === "bottom" ? { x: c.x, y: c.y + c.h - 3.5, w: c.w, h: 3.5 } :
          c.side === "left"   ? { x: c.x, y: c.y, w: 3.5, h: c.h } :
                                { x: c.x + c.w - 3.5, y: c.y, w: 3.5, h: c.h };
        return (
          <g key={i}>
            <rect x={c.x} y={c.y} width={c.w} height={c.h} rx={3}
              style={{ fill: `color-mix(in oklab, ${st.color} 55%, var(--card))` }} />
            <rect x={back.x} y={back.y} width={back.w} height={back.h} rx={1.75} style={{ fill: st.color }} />
          </g>
        );
      })}
      <rect
        x={tx} y={ty} width={L.w} height={L.h} rx={capacity <= 4 ? 8 : 7}
        style={{ fill: `color-mix(in oklab, ${st.color} 18%, var(--card))`, stroke: st.color }}
        strokeWidth={2}
      />
      <text
        x={tx + L.w / 2} y={ty + L.h / 2 + (showMinutes ? -2 : 0)}
        textAnchor="middle" dominantBaseline="central"
        style={{ fill: "var(--foreground)", fontSize: 13, fontWeight: 700 }}
      >
        {number}
      </text>
      {showMinutes && (
        <text
          x={tx + L.w / 2} y={ty + L.h / 2 + 11}
          textAnchor="middle" dominantBaseline="central"
          style={{ fill: "var(--muted-foreground)", fontSize: 8.5 }}
        >
          {minutes}m
        </text>
      )}
    </svg>
  );
}
