import { useEffect, useState } from "react";
import { useAction } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { RAPOR_MULAI, shiftMonth } from "../../lib/rapor";

// Memuat rapor satu bulan + (diam-diam) bulan sebelumnya untuk pembanding.
// Bulan lalu dibaca dari arsip terkunci di server, jadi murah.
export function useRapor(mk: string, enabled: boolean) {
  const run = useAction(api.penilaian.monthly);
  const [data, setData] = useState<any>(null);
  const [prev, setPrev] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    setErr(null);
    setLoading(true);
    setData(null);
    setPrev(null);
    run({ monthKey: mk })
      .then((r: any) => {
        if (!alive) return;
        setData(r);
        const pk = shiftMonth(mk, -1);
        if (pk >= RAPOR_MULAI) {
          run({ monthKey: pk })
            .then((p: any) => { if (alive) setPrev(p); })
            .catch(() => {});
        }
      })
      .catch((e: any) => { if (alive) setErr(e?.message ? String(e.message) : "Gagal memuat penilaian."); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [enabled, mk, tick]);

  return { data, prev, err, loading, reload: () => setTick((t) => t + 1) };
}
