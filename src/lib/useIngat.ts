// useState yang diingat selama aplikasi terbuka (filter & toko yang sedang dibuka).
import { useState } from "react";
const simpanan = new Map<string, unknown>();
export function useIngat<T>(kunci: string, awal: T): [T, (v: T) => void] {
  const [nilai, setNilai] = useState<T>(() => (simpanan.has(kunci) ? (simpanan.get(kunci) as T) : awal));
  return [nilai, (v: T) => { simpanan.set(kunci, v); setNilai(v); }];
}
