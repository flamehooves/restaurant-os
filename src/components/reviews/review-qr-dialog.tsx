"use client";

import { useCallback, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy, ExternalLink, MessageSquareHeart } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { createReviewRequest, reviewUrl } from "@/lib/reviews";

export interface ReviewQrTarget {
  orgId: string;
  outletId: string | null;
  orderId: string;
  orderNumber?: string | null;
  tableNumber?: string | null;
}

interface ActiveRequest {
  url: string;
  orderNumber?: string | null;
  tableNumber?: string | null;
}

/**
 * Hook + dialog for showing a one-time review QR to a guest.
 * `openFor(order)` creates a review_requests row and opens the dialog.
 */
export function useReviewQr() {
  const [active, setActive] = useState<ActiveRequest | null>(null);
  const [creating, setCreating] = useState(false);

  const openFor = useCallback(async (target: ReviewQrTarget) => {
    setCreating(true);
    try {
      const token = await createReviewRequest({
        orgId: target.orgId,
        outletId: target.outletId,
        orderId: target.orderId,
        tableNumber: target.tableNumber,
      });
      setActive({ url: reviewUrl(token), orderNumber: target.orderNumber, tableNumber: target.tableNumber });
    } catch (e) {
      toast.error("Couldn't create review link", {
        description: e instanceof Error ? e.message : "Has migration 013_reviews.sql been run?",
      });
    } finally {
      setCreating(false);
    }
  }, []);

  const dialog = <ReviewQrDialog request={active} onClose={() => setActive(null)} />;

  return { openFor, creating, dialog };
}

function ReviewQrDialog({ request, onClose }: { request: ActiveRequest | null; onClose: () => void }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    if (!request) return;
    try {
      await navigator.clipboard.writeText(request.url);
      setCopied(true);
      toast.success("Review link copied");
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Couldn't copy — select the link manually");
    }
  }

  return (
    <Dialog open={!!request} onOpenChange={v => { if (!v) onClose(); }}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-sm flex items-center gap-2">
            <MessageSquareHeart className="size-4 text-pink-500" />
            How was your meal?
          </DialogTitle>
          <DialogDescription className="text-xs">
            Show this to the guest — they scan it to rate their food and service.
            {request?.orderNumber ? ` Order ${request.orderNumber}` : ""}
            {request?.tableNumber ? ` · Table ${request.tableNumber}` : ""}
          </DialogDescription>
        </DialogHeader>

        {request && (
          <div className="flex flex-col items-center gap-4">
            <div className="rounded-xl border bg-white p-4">
              <QRCodeSVG value={request.url} size={240} level="M" includeMargin={false} />
            </div>
            <p className="text-[11px] text-muted-foreground text-center">Link works once and expires in 2 days.</p>
            <div className="w-full flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2">
              <span className="flex-1 truncate font-mono text-[11px] select-all">{request.url}</span>
              <Button size="sm" variant="ghost" className="h-7 px-2 text-xs gap-1" onClick={copy}>
                {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
                {copied ? "Copied" : "Copy"}
              </Button>
              <a
                href={request.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-muted-foreground hover:text-foreground"
                aria-label="Open review page"
              >
                <ExternalLink className="size-3.5" />
              </a>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
