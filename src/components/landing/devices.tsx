// Device frames for the landing page, drawn to look like the real hardware:
// a titanium phone with Dynamic Island, status bar and side buttons; a space grey
// tablet; a thin-bezel TV on a pedestal; an aluminium laptop. Pure layout, screens
// go inside. Design sizes are fixed (the story stage scales them as a group).
import { cn } from "@/lib/utils";

// Tinted, layered drop shadow shared by every device
const lift = "shadow-[0_70px_90px_-50px_rgb(18_20_24/0.55),0_30px_40px_-30px_rgb(18_20_24/0.35)]";
// Glass reflection across a screen
function Glare({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn("pointer-events-none absolute inset-0 z-30 bg-[linear-gradient(118deg,rgb(255_255_255/0.16)_0%,rgb(255_255_255/0.04)_28%,transparent_42%)]", className)}
    />
  );
}

function StatusBar() {
  return (
    <div aria-hidden className="absolute inset-x-0 top-0 z-20 h-[34px] px-[22px] flex items-center justify-between text-foreground">
      <span className="text-[11px] font-semibold tracking-[-0.01em] tabular-nums">9:41</span>
      <span className="flex items-center gap-[5px]">
        {/* signal */}
        <span className="flex items-end gap-[1.5px] h-[9px]">
          {[4, 5.5, 7, 9].map(h => <span key={h} className="w-[2.5px] rounded-[1px] bg-current" style={{ height: h }} />)}
        </span>
        {/* wifi */}
        <svg width="12" height="9" viewBox="0 0 12 9" className="fill-current">
          <path d="M6 1.6c1.9 0 3.6.7 4.9 1.9l.9-.9C10.2 1 8.2.2 6 .2S1.8 1 .2 2.6l.9.9C2.4 2.3 4.1 1.6 6 1.6Zm0 2.6c1.2 0 2.2.4 3 1.1l.9-.9C8.9 3.4 7.5 2.8 6 2.8s-2.9.6-3.9 1.6l.9.9c.8-.7 1.8-1.1 3-1.1Zm0 2.5c-.5 0-1 .2-1.3.5L6 8.5l1.3-1.3c-.3-.3-.8-.5-1.3-.5Z" />
        </svg>
        {/* battery */}
        <span className="relative flex items-center">
          <span className="h-[10px] w-[20px] rounded-[3px] border border-current/40 p-[1.5px]">
            <span className="block h-full w-[78%] rounded-[1.5px] bg-current" />
          </span>
          <span className="ml-[1px] h-[3.5px] w-[1.5px] rounded-r-sm bg-current/40" />
        </span>
      </span>
    </div>
  );
}

const titanium = "bg-[linear-gradient(145deg,#77787d_0%,#3a3b3f_14%,#1e1f22_48%,#2c2d31_84%,#8a8b90_100%)]";
const button = "absolute w-[3px] bg-[linear-gradient(90deg,#55565a,#2a2b2e)]";

export function Phone({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div aria-hidden className={cn("relative w-[250px] h-[520px]", className)}>
      {/* side buttons sit just outside the band */}
      <span aria-hidden className={cn(button, "-left-[2px] top-[96px] h-[22px] rounded-l-[2px]")} />
      <span aria-hidden className={cn(button, "-left-[2px] top-[134px] h-[40px] rounded-l-[2px]")} />
      <span aria-hidden className={cn(button, "-left-[2px] top-[182px] h-[40px] rounded-l-[2px]")} />
      <span aria-hidden className={cn(button, "-right-[2px] top-[150px] h-[64px] rounded-r-[2px]")} />
      <div className={cn("relative h-full rounded-[46px] p-[3px] ring-1 ring-black/40", titanium, lift)}>
        <div className="h-full rounded-[43px] bg-[#0b0b0c] p-[7px] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.06)]">
          <div className="relative h-full rounded-[36px] bg-background overflow-hidden">
            <StatusBar />
            {/* Dynamic Island */}
            <div aria-hidden className="absolute left-1/2 top-[9px] z-30 -translate-x-1/2 h-[23px] w-[76px] rounded-full bg-[#0b0b0c]">
              <span className="absolute right-[9px] top-1/2 -translate-y-1/2 size-[8px] rounded-full bg-[radial-gradient(circle_at_35%_35%,#3b4a66,#0e1220_60%)]" />
            </div>
            <div className="h-full pt-[8px] pb-[14px]">{children}</div>
            {/* home indicator */}
            <div aria-hidden className="absolute bottom-[6px] left-1/2 z-20 -translate-x-1/2 h-[4px] w-[86px] rounded-full bg-foreground/85" />
            <Glare />
          </div>
        </div>
      </div>
    </div>
  );
}

const spaceGrey = "bg-[linear-gradient(135deg,#7b7c80_0%,#45464a_22%,#2d2e31_55%,#3d3e42_80%,#85868a_100%)]";

export function Tablet({ children }: { children: React.ReactNode }) {
  return (
    <div aria-hidden className="relative w-[600px] h-[410px]">
      <span aria-hidden className="absolute -top-[2px] right-[70px] h-[3px] w-[34px] rounded-t-[2px] bg-[linear-gradient(#5a5b5f,#2e2f32)]" />
      <span aria-hidden className="absolute -top-[2px] right-[112px] h-[3px] w-[34px] rounded-t-[2px] bg-[linear-gradient(#5a5b5f,#2e2f32)]" />
      <div className={cn("h-full rounded-[30px] p-[3px] ring-1 ring-black/40", spaceGrey, lift)}>
        <div className="relative h-full rounded-[27px] bg-[#0b0b0c] p-[15px] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.06)]">
          {/* front camera on the long edge */}
          <span aria-hidden className="absolute left-1/2 top-[5px] -translate-x-1/2 size-[5px] rounded-full bg-[radial-gradient(circle_at_35%_35%,#3b4a66,#0e1220_65%)]" />
          <div className="relative h-full rounded-[12px] bg-background overflow-hidden">
            {children}
            <Glare />
          </div>
        </div>
      </div>
    </div>
  );
}

export function Tv({ children }: { children: React.ReactNode }) {
  return (
    <div aria-hidden className="flex flex-col items-center">
      <div className={cn("relative w-[660px] h-[380px] rounded-[7px] bg-[linear-gradient(180deg,#2a2b2e,#101113)] p-[5px] ring-1 ring-black/50", lift)}>
        <div className="relative h-full rounded-[3px] overflow-hidden bg-black/90">
          {children}
          <Glare className="bg-[linear-gradient(112deg,rgb(255_255_255/0.10)_0%,rgb(255_255_255/0.02)_30%,transparent_45%)]" />
        </div>
        {/* power light */}
        <span aria-hidden className="absolute bottom-[1.5px] left-1/2 -translate-x-1/2 h-[2px] w-[10px] rounded-full bg-white/25" />
      </div>
      {/* pedestal */}
      <div aria-hidden className="w-[14px] h-[34px] bg-[linear-gradient(90deg,#3a3b3f,#6a6b70_50%,#3a3b3f)]" />
      <div aria-hidden className="relative w-[230px] h-[7px] rounded-[4px] bg-[linear-gradient(180deg,#6d6e72,#2f3034)] shadow-[0_14px_18px_-8px_rgb(18_20_24/0.5)]" />
    </div>
  );
}

export function Laptop({ children }: { children: React.ReactNode }) {
  return (
    <div aria-hidden className="flex flex-col items-center">
      <div className={cn("relative w-[570px] h-[360px] rounded-t-[18px] bg-[#0d0d0e] p-[12px] pt-[14px] pb-[16px] ring-1 ring-[#3a3b3e]", lift)}>
        {/* notch with camera */}
        <div aria-hidden className="absolute left-1/2 top-0 z-30 -translate-x-1/2 h-[14px] w-[92px] rounded-b-[8px] bg-[#0d0d0e]">
          <span className="absolute left-1/2 top-[4px] -translate-x-1/2 size-[5px] rounded-full bg-[radial-gradient(circle_at_35%_35%,#3b4a66,#0e1220_65%)]" />
        </div>
        <div className="relative h-full rounded-[4px] bg-background overflow-hidden">
          {children}
          <Glare />
        </div>
      </div>
      {/* hinge and aluminium base with the finger notch */}
      <div aria-hidden className="w-[540px] h-[5px] bg-[linear-gradient(180deg,#1b1c1e,#4a4b4f)]" />
      <div aria-hidden className="relative w-[680px] h-[13px] rounded-b-[14px] bg-[linear-gradient(180deg,#e6e7e9_0%,#c9cbce_55%,#9ea0a4_100%)] shadow-[0_18px_22px_-10px_rgb(18_20_24/0.45)]">
        <span className="absolute left-1/2 top-0 -translate-x-1/2 h-[5px] w-[110px] rounded-b-[6px] bg-[linear-gradient(180deg,#a9abaf,#c8cacd)]" />
      </div>
    </div>
  );
}
