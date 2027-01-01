import { tglJam } from "../../../convex/lib/tgl";
import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";

export type PiutangArea = "SOLO" | "DIY" | "SEMARANG" | "TAB";

// Ringkasan piutang semua area (kartu Beranda). `null` = peran tidak berhak, `undefined` = memuat.
export function usePiutangAll() {
  const summary = useQuery(api.piutangAll.summary, {}) as any;
  return { summary };
}

// Daftar piutang per pelanggan (halaman /piutang-semua).
export function usePiutangList(area: PiutangArea | "ALL", search: string) {
  return useQuery(api.piutangAll.list, {
    area: area === "ALL" ? undefined : area,
    search: search.trim() || undefined,
  }) as any[] | undefined;
}

// Popup 1: daftar TOKO pada satu kategori umur + rincian tagihannya. `bucket` null = tidak memuat apa-apa.
export function usePiutangAging(bucket: string | null) {
  return useQuery(api.piutangAll.agingStores, bucket ? { bucket } : "skip") as any[] | undefined;
}

// Popup 2: riwayat follow-up telemarketing satu toko (dimuat hanya saat toko diklik).
export function useStoreFollowups(store: { storeName: string; tagihan: any[] } | null) {
  return useQuery(
    api.piutangAll.storeFollowups,
    store
      ? { storeName: store.storeName, tagihan: store.tagihan.map((t: any) => ({ tanggal: t.tanggal ?? null, piutang: t.piutang ?? 0 })) }
      : "skip",
  ) as any[] | undefined;
}

export const HASIL_FU: Record<string, string> = {
  janji_bayar: "Janji bayar", lunas: "Lunas", cicil: "Cicil", no_respon: "Tidak ada respon",
};
export const WF_FU: Record<string, string> = {
  INPG: "Menunggu review", CLSD: "Disetujui", OPEN: "Terbuka",
};
export const fmtFuTime = (ms?: number | null) =>
  ms ? tglJam(ms) : "";

export const fmtSynced = (ms?: number | null) =>
  ms
    ? tglJam(ms)
    : "belum pernah";


// Tanggal nota untuk tampilan: selalu dd-mm-yyyy (timestamp ISO dibaca dalam WIB).
export const fmtTagihanTgl = (raw?: string | null) => {
  const t = String(raw ?? "").trim();
  if (!t) return "";
  const p = (n: string | number) => String(n).padStart(2, "0");
  if (/^\d{4}-\d{2}-\d{2}T.*(Z|[+-]\d{2}:?\d{2})$/i.test(t)) {
    const ms = Date.parse(t);
    if (!isNaN(ms)) {
      const w = new Date(ms + 7 * 3600 * 1000);
      return `${p(w.getUTCDate())}-${p(w.getUTCMonth() + 1)}-${w.getUTCFullYear()}`;
    }
  }
  const iso = t.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (iso) return `${p(iso[3])}-${p(iso[2])}-${iso[1]}`;
  const dmy = t.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  if (dmy) return `${p(dmy[1])}-${p(dmy[2])}-${dmy[3]}`;
  return t;
};
