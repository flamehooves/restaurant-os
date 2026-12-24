import { QRCodeSVG } from "qrcode.react";
import { Star } from "lucide-react";
import { TableGraphic } from "@/components/tables/table-graphic";
import { TABLE_STATUS } from "@/lib/table-status";
import { Reveal } from "./reveal";

const TABLES = [
  { number: "T1", capacity: 2, status: "occupied", minutes: 18 },
  { number: "T2", capacity: 4, status: "available" },
  { number: "T3", capacity: 4, status: "reserved" },
  { number: "T4", capacity: 6, status: "occupied", minutes: 42 },
  { number: "T5", capacity: 2, status: "available" },
  { number: "T6", capacity: 4, status: "cleaning" },
];

const STAGES = ["Enquiry", "Interview", "Signed", "Onboarding", "Open"];

export function RestaurantBento() {
  return (
    <section className="mx-auto max-w-7xl px-5 sm:px-8 py-24 sm:py-32">
      <Reveal>
        <h2 className="text-3xl sm:text-5xl font-bold tracking-tighter max-w-[18ch] leading-[1.05]">Running a full restaurant? It grows with you.</h2>
        <p className="mt-4 text-lg text-muted-foreground max-w-[52ch]">Switch to the Restaurant edition for tables, a kitchen display, waiters and more outlets.</p>
      </Reveal>

      <div className="mt-12 grid grid-cols-1 md:grid-cols-6 gap-4">
        <Reveal className="md:col-span-4 md:row-span-2 rounded-3xl bg-muted/60 p-6 sm:p-8 flex flex-col">
          <h3 className="text-xl font-semibold">Every table at a glance</h3>
          <p className="mt-1 text-muted-foreground">Who is seated, for how long, and which tables are free.</p>
          <div className="mt-6 flex-1 grid grid-cols-3 gap-4 sm:gap-6 place-items-center">
            {TABLES.map(t => <TableGraphic key={t.number} {...t} scale={1.5} className="max-w-full h-auto" />)}
          </div>
          <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
            {Object.values(TABLE_STATUS).map(s => (
              <span key={s.label} className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full" style={{ background: s.color }} />{s.label}</span>
            ))}
          </div>
        </Reveal>

        <Reveal delay={0.06} className="md:col-span-2 rounded-3xl bg-emerald-600 text-white p-6 flex flex-col gap-4">
          <div className="self-start rounded-2xl bg-white p-3">
            <QRCodeSVG value="https://restaurant-os-eosin-seven.vercel.app" size={104} />
          </div>
          <div>
            <h3 className="text-xl font-semibold">Guests order from the table</h3>
            <p className="mt-1 text-emerald-50/85 text-sm">Scan, pick, send. It lands in the kitchen.</p>
          </div>
        </Reveal>

        <Reveal delay={0.1} className="md:col-span-2 rounded-3xl bg-foreground text-background p-6 flex flex-col gap-4">
          <div className="rounded-2xl bg-background/10 p-4 space-y-2.5 text-sm">
            <div className="flex justify-between font-semibold"><span>Table 4</span><span className="opacity-60">6 min</span></div>
            {[["Paneer Tikka", true], ["Butter Naan × 3", true], ["Dal Makhani", false]].map(([n, done]) => (
              <div key={n as string} className="flex items-center justify-between">
                <span className={done ? "opacity-50 line-through" : ""}>{n}</span>
                <span className={`w-8 h-4 rounded-full p-0.5 flex ${done ? "bg-emerald-500 justify-end" : "bg-background/25"}`}><span className="size-3 rounded-full bg-white" /></span>
              </div>
            ))}
          </div>
          <div>
            <h3 className="text-xl font-semibold">Kitchen display</h3>
            <p className="mt-1 opacity-70 text-sm">Cooks tick each dish. The bill waits until food is served.</p>
          </div>
        </Reveal>

        <Reveal delay={0.06} className="md:col-span-3 rounded-3xl border p-6 sm:p-8 flex flex-col sm:flex-row gap-6 sm:items-center">
          <div className="shrink-0">
            <p className="text-5xl font-bold tracking-tighter tabular-nums">4.6</p>
            <div className="mt-1 flex gap-0.5 text-amber-500">
              {[0, 1, 2, 3].map(i => <Star key={i} className="size-4 fill-current" />)}
              <Star className="size-4 fill-current opacity-40" />
            </div>
          </div>
          <div>
            <h3 className="text-xl font-semibold">Reviews after every bill</h3>
            <p className="mt-1 text-muted-foreground text-sm">A QR on the receipt collects ratings for food, service and each dish. Reply on WhatsApp in one tap.</p>
          </div>
        </Reveal>

        <Reveal delay={0.1} className="md:col-span-3 rounded-3xl border p-6 sm:p-8 flex flex-col gap-5">
          <div className="flex flex-wrap gap-2">
            {STAGES.map((s, i) => (
              <span key={s} className={`h-8 px-3 rounded-full text-xs font-medium inline-flex items-center whitespace-nowrap ${i === STAGES.length - 1 ? "bg-emerald-600 text-white" : "bg-muted"}`}>{s}</span>
            ))}
          </div>
          <div>
            <h3 className="text-xl font-semibold">Franchise, from enquiry to opening day</h3>
            <p className="mt-1 text-muted-foreground text-sm">Track leads, agreements, royalties and audits for every location.</p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
