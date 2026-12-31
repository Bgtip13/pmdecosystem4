// Hemat database: ambil data SEKALI (bukan langganan realtime), simpan 10 menit, perbarui bila diminta.
import { useCallback, useEffect, useState } from "react";
import { useConvex, useQuery } from "convex/react";
import { useFocusEffect } from "expo-router";
import { getFunctionName } from "convex/server";
import { api } from "../../convex/_generated/api";

const TTL = 10 * 60000;
const cache = new Map<string, { data?: any; at: number; janji?: Promise<any> }>();
const pendengar = new Set<() => void>();
const kabari = () => pendengar.forEach((f) => f());

export function perbarui() {
  cache.forEach((c) => (c.at = 0)); // data lama tetap tampil selama memuat
  kabari();
}

export function useSekali(ref: any, args: any = {}, umur: number = TTL): any {
  const convex = useConvex();
  const me = useQuery(api.users.viewer) as any;
  const [, set] = useState(0);
  const kunci = me ? `${me._id}|${getFunctionName(ref)}|${JSON.stringify(args)}` : null;

  const muat = useCallback(() => {
    if (!kunci) return;
    const c = cache.get(kunci) ?? { at: 0 };
    if (c.janji || Date.now() - c.at < umur) return;
    c.janji = convex.query(ref, args)
      .then((data) => { c.data = data; })
      .catch(() => { if (c.data === undefined) c.data = null; })
      .finally(() => { c.at = Date.now(); c.janji = undefined; kabari(); });
    cache.set(kunci, c);
  }, [kunci]);

  useEffect(() => {
    const dengar = () => { set((n) => n + 1); muat(); };
    pendengar.add(dengar);
    muat();
    return () => { pendengar.delete(dengar); };
  }, [muat]);
  useFocusEffect(useCallback(() => { muat(); }, [muat]));

  return kunci ? cache.get(kunci)?.data : undefined;
}

export function waktuData(): number {
  return Math.max(0, ...[...cache.values()].map((c) => c.at));
}
