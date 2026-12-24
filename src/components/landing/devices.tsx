// Device frames for the landing page. Pure layout; screens go inside.
import { cn } from "@/lib/utils";

const bezel = "bg-zinc-900 ring-1 ring-black/5 dark:ring-white/10 shadow-[0_50px_90px_-40px_rgb(24_24_27/0.55)]";

export function Phone({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("relative w-[250px] h-[520px] rounded-[44px] p-[10px]", bezel, className)}>
      <div className="relative h-full rounded-[34px] bg-background overflow-hidden">
        <div className="absolute top-2 left-1/2 -translate-x-1/2 w-20 h-5 rounded-full bg-zinc-900 z-10" />
        {children}
      </div>
    </div>
  );
}

export function Tablet({ children }: { children: React.ReactNode }) {
  return (
    <div className={cn("w-[600px] h-[410px] rounded-[30px] p-3", bezel)}>
      <div className="h-full rounded-[20px] bg-background overflow-hidden">{children}</div>
    </div>
  );
}

export function Tv({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center">
      <div className={cn("w-[660px] h-[380px] rounded-[14px] p-2", bezel)}>
        <div className="h-full rounded-[8px] overflow-hidden">{children}</div>
      </div>
      <div className="w-24 h-8 bg-zinc-800 dark:bg-zinc-700" />
      <div className="w-56 h-2 rounded-full bg-zinc-800 dark:bg-zinc-700" />
    </div>
  );
}

export function Laptop({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center">
      <div className={cn("w-[570px] h-[360px] rounded-t-[18px] p-3 pb-4", bezel)}>
        <div className="h-full rounded-[6px] bg-background overflow-hidden">{children}</div>
      </div>
      <div className="w-[680px] h-4 rounded-b-2xl bg-gradient-to-b from-zinc-300 to-zinc-400 dark:from-zinc-600 dark:to-zinc-700" />
    </div>
  );
}
