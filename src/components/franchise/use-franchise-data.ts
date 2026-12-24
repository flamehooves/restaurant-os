"use client";

import { useCallback, useEffect, useState } from "react";
import { format } from "date-fns";
import { EMPTY_DATA, loadFranchiseData, MigrationMissingError, type FranchiseData } from "@/lib/franchise";

/** Everything a franchise tab needs. `today` is a state clock (yyyy-MM-dd) so render stays pure. */
export interface FranchiseCtx {
  orgId: string;
  staffName: string;
  data: FranchiseData;
  today: string;
  reload: () => void;
}

export function useFranchiseData(orgId: string) {
  const [data, setData] = useState<FranchiseData>(EMPTY_DATA);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [today, setToday] = useState(() => format(new Date(), "yyyy-MM-dd"));

  // Roll the clock over at midnight-ish (checked every 10 min)
  useEffect(() => {
    const t = setInterval(() => setToday(format(new Date(), "yyyy-MM-dd")), 600000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadFranchiseData(orgId)
      .then(d => {
        if (cancelled) return;
        setData(d); setMissing(false); setError(null); setLoading(false);
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        if (e instanceof MigrationMissingError) setMissing(true);
        else setError(e instanceof Error ? e.message : "Failed to load franchise data");
        setLoading(false);
      });
    return () => { cancelled = true; };
  }, [orgId, version]);

  const reload = useCallback(() => setVersion(v => v + 1), []);

  return { data, loading, missing, error, today, reload };
}
