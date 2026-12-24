import { OrgProvider } from "@/contexts/org-context";

/**
 * Full-screen staff surfaces without the sidebar: TV order-ready display (/display)
 * and the station screen for the tea master / station cooks (/station).
 * Still behind login (middleware) and inside OrgProvider.
 */
export default function DisplayLayout({ children }: { children: React.ReactNode }) {
  return <OrgProvider>{children}</OrgProvider>;
}
