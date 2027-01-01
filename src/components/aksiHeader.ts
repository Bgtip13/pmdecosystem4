// Ikon aksi yang didaftarkan isi halaman (mis. daftar order) ke GlobalHeader, dicocokkan lewat judul.
import { useEffect, useId, useState } from "react";

export type AksiItem = { icon: string; label: string; onPress: () => void; aktif?: boolean };
const isi = new Map<string, { judul: string; items: AksiItem[] }>();
const pendengar = new Set<() => void>();
const kabari = () => pendengar.forEach((f) => f());

export function useDaftarAksi(judul: string, items: AksiItem[]) {
  const id = useId();
  useEffect(() => { isi.set(id, { judul, items }); kabari(); });
  useEffect(() => () => { isi.delete(id); kabari(); }, [id]);
}

export function useAksiHalaman(judul?: string): AksiItem[] {
  const [, set] = useState(0);
  useEffect(() => {
    const f = () => set((n) => n + 1);
    pendengar.add(f); f();
    return () => { pendengar.delete(f); };
  }, []);
  return [...isi.values()].filter((x) => x.judul === judul).flatMap((x) => x.items);
}
