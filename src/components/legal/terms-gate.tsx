"use client";

// Asks a signed-in user to accept the current Terms and Privacy Policy when they haven't
// (Google sign-up, accounts made before acceptance was recorded, or a new version).
// Cannot be dismissed except by accepting or signing out. Skipped before migration 020.

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useOrg } from "@/contexts/org-context";
import { acceptanceState, recordAcceptance } from "@/lib/acceptance";
import { LAST_UPDATED } from "@/lib/legal";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export function TermsGate() {
  const { orgId } = useOrg();
  const router = useRouter();
  const [needed, setNeeded] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    acceptanceState(createClient()).then(s => { if (live) setNeeded(s === "needed"); });
    return () => { live = false; };
  }, []);

  async function accept() {
    setBusy(true);
    const ok = await recordAcceptance(createClient(), orgId || null);
    setBusy(false);
    if (ok) setNeeded(false);
  }

  async function signOut() {
    await createClient().auth.signOut();
    router.push("/login");
  }

  return (
    <Dialog open={needed} onOpenChange={() => { /* accept or sign out */ }}>
      <DialogContent className="sm:max-w-md [&>button:last-child]:hidden" onEscapeKeyDown={e => e.preventDefault()} onInteractOutside={e => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>Please review our terms</DialogTitle>
          <DialogDescription>
            To keep using Restos, please accept the Terms of Service and Privacy Policy (updated {LAST_UPDATED}).
          </DialogDescription>
        </DialogHeader>
        <label className="flex items-start gap-2.5 text-sm cursor-pointer">
          <input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-foreground" />
          <span>
            I agree to the <Link href="/terms" target="_blank" className="underline underline-offset-2">Terms of Service</Link> and
            the <Link href="/privacy" target="_blank" className="underline underline-offset-2">Privacy Policy</Link>.
          </span>
        </label>
        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="ghost" onClick={signOut}>Sign out</Button>
          <Button onClick={accept} disabled={!agreed || busy}>{busy ? "Saving…" : "Accept and continue"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
