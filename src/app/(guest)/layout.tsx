import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Order — Restos",
};

export default function GuestLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      {children}
    </div>
  );
}
