import Image from "next/image";
import { AlertTriangle, Check, Minus, Plus } from "lucide-react";
import { Parallax, Reveal } from "./reveal";
import type { Edition } from "./story-content";

// "Inside Restos": the real screens, rebuilt with sample data (Stock, Recipes /
// Items left to sell, Franchise), next to photos of the raw materials they track.
// Photos: Unsplash (free licence), resized into /public/landing.

type Ing = { name: string; photo: string; qty: string; unit: string; min: string; level: number; low?: boolean };
type Dish = { name: string; photo?: string; uses: string; sold?: number; make: number; limit?: string };

const TEA_STOCK: Ing[] = [
  { name: "Milk", photo: "/landing/milk.webp", qty: "2.6", unit: "litres", min: "5 litres", level: 0.26, low: true },
  { name: "Tea powder", photo: "/landing/tea-leaves.webp", qty: "0.77", unit: "kg", min: "0.5 kg", level: 0.62 },
  { name: "Sugar", photo: "/landing/sugar.webp", qty: "2", unit: "kg", min: "1 kg", level: 0.7 },
  { name: "Coffee powder", photo: "/landing/coffee-beans.webp", qty: "0.21", unit: "kg", min: "0.25 kg", level: 0.18, low: true },
];
const RESTO_STOCK: Ing[] = [
  { name: "Tomatoes", photo: "/landing/tomatoes.webp", qty: "1.8", unit: "kg", min: "5 kg", level: 0.2, low: true },
  { name: "Basmati rice", photo: "/landing/rice.webp", qty: "14", unit: "kg", min: "5 kg", level: 0.8 },
  { name: "Milk", photo: "/landing/milk.webp", qty: "9", unit: "litres", min: "4 litres", level: 0.68 },
  { name: "Paneer", photo: "/landing/paneer-tikka.webp", qty: "0.9", unit: "kg", min: "2 kg", level: 0.24, low: true },
];
const TEA_DISHES: Dish[] = [
  { name: "Masala Chai", photo: "/landing/chai.webp", uses: "120 ml milk, 4 g tea powder, 8 g sugar", make: 21, limit: "Milk" },
  { name: "Filter Coffee", photo: "/landing/coffee-beans.webp", uses: "100 ml milk, 7 g coffee powder, 10 g sugar", make: 30 },
  { name: "Ginger Tea", photo: "/landing/tea-leaves.webp", uses: "120 ml milk, 4 g tea powder, 5 g ginger", make: 21, limit: "Milk" },
  { name: "Lemon Tea", photo: "/landing/sugar.webp", uses: "3 g tea powder, 10 g sugar, half a lemon", make: 96 },
];
const RESTO_DISHES: Dish[] = [
  { name: "Paneer Tikka", photo: "/landing/paneer-tikka.webp", uses: "200 g paneer, 40 g curd", sold: 18, make: 4, limit: "Paneer" },
  { name: "Paneer Butter Masala", photo: "/landing/paneer-butter-masala.webp", uses: "150 g paneer, 120 g tomatoes", sold: 14, make: 6, limit: "Paneer" },
  { name: "Jeera Rice", photo: "/landing/rice.webp", uses: "180 g basmati rice", sold: 31, make: 77 },
  { name: "Tomato Soup", photo: "/landing/tomatoes.webp", uses: "250 g tomatoes", sold: 9, make: 7, limit: "Tomatoes" },
];

const PATH: Record<string, string> = { "Stock & Recipes": "stock", "Dashboard": "dashboard", "Franchise": "franchise" };

/** A browser window: traffic lights, address bar, then the app's own header */
function Window({ title, tabs, active, children }: { title: string; tabs?: string[]; active?: string; children: React.ReactNode }) {
  return (
    <div className="rounded-[16px] bg-white text-charcoal ring-1 ring-charcoal/10 shadow-[0_50px_90px_-45px_rgb(18_20_24/0.5),0_20px_30px_-25px_rgb(18_20_24/0.25)] overflow-hidden">
      <div className="h-10 px-4 flex items-center gap-2 bg-[#f3f3f2] border-b border-charcoal/[0.07]">
        <span className="size-[11px] rounded-full bg-[#ff5f57] ring-1 ring-black/10" /><span className="size-[11px] rounded-full bg-[#febc2e] ring-1 ring-black/10" /><span className="size-[11px] rounded-full bg-[#28c840] ring-1 ring-black/10" />
        <span className="mx-auto hidden sm:flex items-center gap-1.5 h-6 w-[46%] justify-center rounded-md bg-white text-[11.5px] text-charcoal/55 ring-1 ring-charcoal/[0.06]">
          <span className="size-2.5 rounded-[3px] bg-forest" />app.restos.in/{PATH[title] ?? "stock"}
        </span>
        <span className="w-[45px] hidden sm:block" />
      </div>
      <div className="h-14 px-5 flex items-center gap-3 border-b border-charcoal/[0.07]">
        <p className="font-semibold text-[15px] tracking-[-0.01em]">{title}</p>
        <span className="text-[11px] text-charcoal/45">Sample data</span>
        {tabs && (
          <div className="ml-auto hidden sm:flex rounded-full bg-charcoal/[0.05] p-1 text-[12.5px]">
            {tabs.map(t => <span key={t} className={`px-3 py-1 rounded-full ${t === active ? "bg-white shadow-sm font-medium" : "text-charcoal/55"}`}>{t}</span>)}
          </div>
        )}
      </div>
      <div className="p-4 sm:p-6 bg-[#fafafa]">{children}</div>
    </div>
  );
}

function StockScreen({ items }: { items: Ing[] }) {
  const low = items.filter(i => i.low);
  return (
    <Window title="Stock & Recipes" tabs={["Stock", "Recipes"]} active="Stock">
      <div className="flex gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-[13.5px] text-red-700">
        <AlertTriangle className="size-4 shrink-0 mt-0.5" strokeWidth={2} />
        <p><span className="font-semibold">Running low: {low.map(i => i.name).join(", ")}.</span> Reorder before the evening rush.</p>
      </div>
      <div className="mt-4 grid sm:grid-cols-2 gap-3">
        {items.map(i => (
          <div key={i.name} className={`rounded-2xl border bg-white p-4 ${i.low ? "border-red-300" : "border-charcoal/10"}`}>
            <div className="flex items-start gap-3">
              <Image src={i.photo} alt="" width={56} height={56} className="size-14 rounded-xl object-cover shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-[14.5px] truncate">{i.name}</p>
                <p className={`text-[1.6rem] font-bold tabular-nums leading-tight ${i.low ? "text-red-600" : ""}`}>
                  {i.qty} <span className="text-[13px] font-medium text-charcoal/50">{i.unit}</span>
                </p>
                <p className="text-[12px] text-charcoal/50">Reorder below {i.min}</p>
              </div>
            </div>
            <div className="mt-3 h-1.5 rounded-full bg-charcoal/[0.07] overflow-hidden">
              <div className={`h-full rounded-full ${i.low ? "bg-red-500" : "bg-forest"}`} style={{ width: `${i.level * 100}%` }} />
            </div>
            <div className="mt-3 flex gap-2 text-[12.5px]">
              <span className="h-8 px-2.5 rounded-md border border-charcoal/12 inline-flex items-center gap-1"><Plus className="size-3" />1 {i.unit === "litres" ? "L" : i.unit}</span>
              <span className="h-8 px-2.5 rounded-md border border-charcoal/12 inline-flex items-center gap-1"><Plus className="size-3" />5 {i.unit === "litres" ? "L" : i.unit}</span>
              <span className="h-8 px-2.5 rounded-md text-charcoal/50 inline-flex items-center gap-1"><Minus className="size-3" />1</span>
            </div>
          </div>
        ))}
      </div>
    </Window>
  );
}

function RecipesScreen({ dishes, edition }: { dishes: Dish[]; edition: Edition }) {
  const resto = edition === "restaurant";
  return (
    <Window title={resto ? "Dashboard" : "Stock & Recipes"} tabs={resto ? ["Today", "7 days", "30 days"] : ["Stock", "Recipes"]} active={resto ? "Today" : "Recipes"}>
      {resto && <p className="mb-3 text-[13px] font-semibold">Items left to sell</p>}
      <div className="space-y-2.5">
        {dishes.map(d => {
          const low = d.make < 10;
          return (
            <div key={d.name} className="rounded-2xl border border-charcoal/10 bg-white p-3 sm:p-4 flex items-center gap-3 sm:gap-4">
              {d.photo && <Image src={d.photo} alt="" width={64} height={64} className="size-12 sm:size-16 rounded-xl object-cover shrink-0" />}
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-[14.5px]">{d.name}</p>
                <p className="text-[12.5px] text-charcoal/55 truncate">1 uses {d.uses}</p>
              </div>
              {d.sold !== undefined && (
                <div className="text-right shrink-0 hidden sm:block w-16">
                  <p className="text-[1.15rem] font-bold tabular-nums leading-tight">{d.sold}</p>
                  <p className="text-[11.5px] text-charcoal/50">sold today</p>
                </div>
              )}
              <div className="text-right shrink-0 w-24">
                <p className={`text-[1.35rem] font-bold tabular-nums leading-tight ${low ? "text-red-600" : ""}`}>{d.make}</p>
                <p className="text-[11.5px] text-charcoal/50">can make</p>
                {low && d.limit && <p className="text-[11px] font-medium text-red-600">{d.limit} short</p>}
              </div>
            </div>
          );
        })}
      </div>
    </Window>
  );
}

function FranchiseScreen() {
  const kpis = [["Franchisees", "6"], ["Network sales, Dec", "₹38.4L"], ["Royalties due", "₹1.92L"], ["Avg audit score", "86%"]];
  const stages: [string, string[]][] = [
    ["Enquiry", ["Karthik R, Madurai", "Priya S, Coimbatore"]],
    ["Interview", ["Arun M, Trichy"]],
    ["Proposal & FDD", ["Meena K, Salem"]],
    ["Onboarding", ["OMR, 18 of 27 tasks"]],
  ];
  const royalties: [string, string, "Paid" | "Due 5 Jan" | "Overdue"][] = [
    ["Velachery", "₹41,300", "Paid"], ["OMR", "₹26,400", "Due 5 Jan"], ["Tambaram", "₹19,850", "Overdue"],
  ];
  const tone = { Paid: "bg-forest/10 text-forest", "Due 5 Jan": "bg-amber-100 text-amber-800", Overdue: "bg-red-100 text-red-700" };
  return (
    <Window title="Franchise" tabs={["Overview", "Pipeline", "Royalties", "Audits"]} active="Overview">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {kpis.map(([k, v]) => (
          <div key={k} className="rounded-2xl border border-charcoal/10 bg-white p-3.5">
            <p className="text-[11.5px] text-charcoal/50">{k}</p>
            <p className="mt-1 text-[1.35rem] font-bold tabular-nums tracking-[-0.02em]">{v}</p>
          </div>
        ))}
      </div>
      <div className="mt-3 grid sm:grid-cols-[1.35fr_1fr] gap-3">
        <div className="rounded-2xl border border-charcoal/10 bg-white p-3.5">
          <p className="text-[13px] font-semibold">Pipeline</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {stages.map(([s, leads]) => (
              <div key={s} className="rounded-xl bg-charcoal/[0.035] p-2.5">
                <p className="text-[11px] font-medium text-charcoal/55">{s} · {leads.length}</p>
                {leads.map(l => <p key={l} className="mt-1.5 rounded-lg bg-white border border-charcoal/8 px-2 py-1.5 text-[11.5px] truncate">{l}</p>)}
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-2xl border border-charcoal/10 bg-white p-3.5">
          <p className="text-[13px] font-semibold">Royalty invoices, Dec</p>
          <div className="mt-2 divide-y divide-charcoal/8">
            {royalties.map(([o, amt, st]) => (
              <div key={o} className="py-2.5 flex items-center gap-2 text-[13px]">
                <span className="flex-1">{o}</span>
                <span className="tabular-nums font-medium">{amt}</span>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${tone[st]}`}>{st}</span>
              </div>
            ))}
          </div>
          <div className="mt-2 flex gap-2 rounded-xl bg-red-50 px-2.5 py-2 text-[12px] text-red-700">
            <AlertTriangle className="size-3.5 shrink-0 mt-0.5" />Tambaram is 6 days late. Send a reminder.
          </div>
        </div>
      </div>
    </Window>
  );
}

function Row({ title, body, points, flip, aside, children }: {
  title: string; body: string; points: string[]; flip?: boolean; aside?: React.ReactNode; children: React.ReactNode;
}) {
  return (
    <div className="grid lg:grid-cols-12 gap-10 lg:gap-16 items-center py-14 sm:py-20">
      <Reveal className={`lg:col-span-4 ${flip ? "lg:order-2" : ""}`}>
        <h3 className="text-[2rem] sm:text-[2.6rem] font-semibold tracking-[-0.035em] leading-[1.02] text-balance">{title}</h3>
        <p className="mt-5 text-[1.02rem] text-charcoal/65 leading-relaxed max-w-[42ch]">{body}</p>
        <ul className="mt-7 space-y-2.5">
          {points.map(p => (
            <li key={p} className="flex gap-3 text-[14.5px] text-charcoal/80"><Check className="size-4 mt-0.5 text-forest shrink-0" strokeWidth={2} />{p}</li>
          ))}
        </ul>
        {aside && <div className="mt-9">{aside}</div>}
      </Reveal>
      <Reveal delay={0.08} className={`lg:col-span-8 min-w-0 ${flip ? "lg:order-1" : ""}`}>
        <div className="rounded-[2rem] bg-paper-2 px-3 py-6 sm:p-10 overflow-hidden">
          <Parallax distance={28}>{children}</Parallax>
        </div>
      </Reveal>
    </div>
  );
}

function PhotoStrip({ items }: { items: { photo: string; label: string; low?: boolean }[] }) {
  return (
    <div className="grid grid-cols-3 gap-2.5">
      {items.map(i => (
        <figure key={i.label} className="relative aspect-[3/4] overflow-hidden rounded-2xl bg-paper-2">
          <Image src={i.photo} alt="" fill sizes="(min-width: 1024px) 140px, 30vw" className="object-cover" />
          <figcaption className={`absolute left-2 right-2 bottom-2 rounded-lg px-2 py-1 text-[11.5px] font-medium backdrop-blur-md ${i.low ? "bg-red-600/85 text-white" : "bg-white/80 text-charcoal"}`}>{i.label}</figcaption>
        </figure>
      ))}
    </div>
  );
}

export function Snapshots({ edition }: { edition: Edition }) {
  const resto = edition === "restaurant";
  const stock = resto ? RESTO_STOCK : TEA_STOCK;
  return (
    <section id="inside" className="mx-auto max-w-[1320px] px-5 sm:px-8 pt-24 sm:pt-36 pb-8 scroll-mt-16">
      <Reveal className="grid lg:grid-cols-12 gap-8 items-end pb-12 sm:pb-16">
        <div className="lg:col-span-8">
          <h2 className="text-[2.3rem] sm:text-[3.2rem] lg:text-[3.7rem] font-semibold tracking-[-0.04em] leading-[1.02] text-balance">
            {resto ? "The back office of your restaurant." : "The back room of your cafe."}
          </h2>
        </div>
        <p className="lg:col-span-4 text-[1.05rem] text-charcoal/65 leading-relaxed">
          {resto ? "What runs low, what you can still cook tonight, and how every franchise is doing." : "What runs low, how many cups you can still make, and what to buy tomorrow."}
        </p>
      </Reveal>

      <Row
        title={resto ? "Know what is running low before service." : "We warn you before the milk runs out."}
        body={resto
          ? "Set a reorder level for each ingredient. Anything below it turns red on the stock screen, so the morning purchase list writes itself."
          : "Every bill takes milk, tea powder and sugar out of stock using your recipes. When something drops below your reorder level, Restos tells you."}
        points={resto
          ? ["Reorder level per ingredient", "Low items flagged in red", "Update stock when a delivery comes in"]
          : ["Stock goes down with every sale", "Warning before you run out", "Add today's milk delivery in one tap"]}
        aside={<PhotoStrip items={stock.slice(0, 3).map(i => ({ photo: i.photo, label: `${i.name} ${i.qty}${i.unit === "litres" ? " L" : ` ${i.unit}`}`, low: i.low }))} />}
      >
        <StockScreen items={stock} />
      </Row>

      <Row flip
        title={resto ? "See how many plates you can still send out." : "See how many cups are left in the kitchen."}
        body={resto
          ? "Link each dish to its recipe and Restos works out how many portions your current stock can make, next to how many you sold today."
          : "Tell Restos what goes into each drink once. It works out how many you can still make, and which ingredient will run out first."}
        points={resto
          ? ["Portions left for every dish", "Sold today, this week, this month", "The ingredient holding you back"]
          : ["Cups left for every drink", "The ingredient that runs out first", "Ingredient cost and margin per cup"]}
      >
        <RecipesScreen dishes={resto ? RESTO_DISHES : TEA_DISHES} edition={edition} />
      </Row>

      {resto && (
        <Row
          title="Grow into a franchise without the spreadsheets."
          body="Track every enquiry from first call to opening day, then watch each franchise's sales, royalties and audits from one screen."
          points={["Lead pipeline with interview scorecards", "27 step onboarding checklist", "Royalty invoices with GST, overdue alerts", "Store audits and scores"]}
        >
          <FranchiseScreen />
        </Row>
      )}
    </section>
  );
}
