import { useEffect, useState } from "react";

// Nilai yang baru "menetap" setelah pengguna berhenti mengetik (hemat query ke server).
export function useDebounced<T>(value: T, ms = 400): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}
