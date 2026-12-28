import { QRCodeSVG } from "qrcode.react";
import { TableGraphic } from "@/components/tables/table-graphic";
import { TABLE_STATUS } from "@/lib/table-status";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Reveal } from "./reveal";
import { EDITION_PATH, type Edition } from "./story-content";

// Restaurant edition features: a floor plan on the left, an indexed list of features on the
// right, separated by rules instead of boxed in cards.

const TABLES = [
  { number: "T1", capacity: 2, status: "occupied", minutes: 18 },
  { number: "T2", capacity: 4, status: "available" },
  { number: "T3", capacity: 4, status: "reserved" },
  { number: "T4", capacity: 6, status: "occupied", minutes: 42 },
  { number: "T5", capacity: 2, status: "available" },
  { number: "T6", capacity: 4, status: "cleaning" },
];

const STAGES = ["Enquiry", "Interview", "Signed", "Onboarding", "Open"];

function Feature({ n, title, body, children }: { n: string; title: string; body: string; children?: React.ReactNode }) {
  return (
    <Reveal className="grid grid-cols-[3rem_minmax(0,1fr)] gap-x-4 py-8 border-t border-charcoal/12">
      <span className="text-[15px] font-medium tabular-nums text-charcoal/35 pt-1">{n}</span>
      <div className="min-w-0">
        <h3 className="text-[1.35rem] font-semibold tracking-[-0.02em]">{title}</h3>
        <p className="mt-2 text-[15px] text-charcoal/65 leading-relaxed max-w-[46ch]">{body}</p>
        {children && <div className="mt-5">{children}</div>}
      </div>
    </Reveal>
  );
}

// On the tea shop page this is the way up ("it grows with you"); on the restaurant
// page it is that edition's own feature list.
const INTRO: Record<Edition, { title: string; body: string }> = {
  tea_shop: {
    title: "Running a full restaurant? It grows with you.",
    body: "Switch to the Restaurant edition for tables, a kitchen display, waiters and more outlets. Your menu and history come with you.",
  },
  restaurant: {
    title: "Everything a dining room needs.",
    body: "Tables, QR ordering, a kitchen display, reviews and franchise tools, all in the Restaurant edition.",
  },
};

export function RestaurantBento({ edition }: { edition: Edition }) {
  const intro = INTRO[edition];
  return (
    <section id="features" className="mx-auto max-w-[1320px] px-5 sm:px-8 py-24 sm:py-36 scroll-mt-16">
      <Reveal className="grid lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8">
          <h2 className="text-[2.3rem] sm:text-[3.2rem] lg:text-[3.7rem] font-semibold tracking-[-0.04em] leading-[1.02] text-balance">{intro.title}</h2>
        </div>
        <div className="lg:col-span-4 lg:pt-3">
          <p className="text-[1.05rem] text-charcoal/65 leading-relaxed">{intro.body}</p>
          {edition === "tea_shop" && (
            <Link href={EDITION_PATH.restaurant} className="mt-6 inline-flex items-center gap-2 text-[15px] font-medium text-charcoal underline decoration-charcoal/25 underline-offset-[6px] hover:decoration-charcoal">
              See the Restaurant edition <ArrowRight className="size-4" strokeWidth={2} />
            </Link>
          )}
        </div>
      </Reveal>

      <div className="mt-16 sm:mt-24 grid lg:grid-cols-12 gap-12 lg:gap-16 items-start">
        <Reveal className="lg:col-span-7 lg:sticky lg:top-24">
          <div className="rounded-[2rem] bg-white ring-1 ring-charcoal/[0.07] shadow-[0_30px_60px_-40px_rgb(18_20_24/0.35)] px-6 sm:px-10 pt-8 pb-7">
            <div className="flex items-baseline justify-between">
              <h3 className="text-[1.35rem] font-semibold tracking-[-0.02em]">Every table at a glance</h3>
              <span className="text-[15px] font-medium tabular-nums text-charcoal/35">1</span>
            </div>
            <p className="mt-2 text-[15px] text-charcoal/65">Who is seated, for how long, and which tables are free.</p>
            <div className="mt-8 grid grid-cols-3 gap-4 sm:gap-8 place-items-center">
              {TABLES.map(t => <TableGraphic key={t.number} {...t} scale={1.5} className="max-w-full h-auto" />)}
            </div>
            <div className="mt-8 pt-5 border-t border-charcoal/10 flex flex-wrap gap-x-6 gap-y-2 text-[12px] text-charcoal/60">
              {Object.values(TABLE_STATUS).map(s => (
                <span key={s.label} className="inline-flex items-center gap-2"><span className="size-2 rounded-full" style={{ background: s.color }} />{s.label}</span>
              ))}
            </div>
          </div>
        </Reveal>

        <div className="lg:col-span-5">
          <Feature n="2" title="Guests order from the table" body="Scan, pick, send. It lands in the kitchen.">
            <div className="inline-block rounded-2xl bg-white p-3 ring-1 ring-charcoal/10">
              <QRCodeSVG value="https://restaurant-os-eosin-seven.vercel.app" size={92} fgColor="#17181a" />
            </div>
          </Feature>
          <Feature n="3" title="Kitchen display" body="Cooks tick each dish. The bill waits until food is served.">
            <div className="rounded-2xl bg-charcoal text-paper px-4 py-3.5 text-[13.5px] space-y-2 max-w-[300px]">
              <div className="flex justify-between font-medium"><span>Table 4</span><span className="tabular-nums text-paper/50">6 min</span></div>
              {[["Paneer Tikka", true], ["Butter Naan × 3", true], ["Dal Makhani", false]].map(([n, done]) => (
                <div key={n as string} className="flex items-center justify-between">
                  <span className={done ? "text-paper/45 line-through" : ""}>{n}</span>
                  <span className={`w-7 h-4 rounded-full p-0.5 flex ${done ? "bg-forest-soft justify-end" : "bg-paper/20"}`}><span className="size-3 rounded-full bg-paper" /></span>
                </div>
              ))}
            </div>
          </Feature>
          <Feature n="4" title="Reviews after every bill" body="A QR on the receipt collects ratings for food, service and each dish. Reply on WhatsApp in one tap.">
            <p className="flex items-baseline gap-3">
              <span className="text-[3rem] font-semibold tracking-[-0.05em] leading-none tabular-nums">4.6</span>
              <span className="text-[13px] text-charcoal/55">out of 5, last 30 days</span>
            </p>
          </Feature>
          <Feature n="5" title="Franchise, from enquiry to opening day" body="Track leads, agreements, royalties and audits for every location.">
            <ol className="flex flex-wrap items-center gap-x-2 gap-y-2 text-[13px]">
              {STAGES.map((s, i) => (
                <li key={s} className="flex items-center gap-2">
                  <span className={i === STAGES.length - 1 ? "text-forest font-semibold" : "text-charcoal/55"}>{s}</span>
                  {i < STAGES.length - 1 && <span className="w-4 h-px bg-charcoal/25" />}
                </li>
              ))}
            </ol>
          </Feature>
        </div>
      </div>
    </section>
  );
}
