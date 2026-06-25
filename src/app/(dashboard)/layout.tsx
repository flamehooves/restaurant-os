import { AppShell } from "@/components/layout/app-shell";
import { OrgProvider } from "@/contexts/org-context";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <OrgProvider>
      <AppShell>{children}</AppShell>
    </OrgProvider>
  );
}
