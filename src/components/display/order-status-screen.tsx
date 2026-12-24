"use client";

import { useOrg } from "@/contexts/org-context";
import { OrderStatusBoard } from "./order-status-board";
import { useDisplayTickets } from "./use-display-tickets";

/** Live /display screen: org branding + realtime ticket feed → board */
export function OrderStatusScreen() {
  const { outletId, orgName, orgLogo, businessType } = useOrg();
  const { tickets, loading, error } = useDisplayTickets(outletId);
  return (
    <OrderStatusBoard
      tickets={tickets}
      loading={loading}
      error={error}
      orgName={orgName}
      orgLogo={orgLogo}
      businessType={businessType}
      backHref="/pos"
    />
  );
}
