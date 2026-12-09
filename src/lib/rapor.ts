// ==========================================================================
// Helper rapor performa (dipakai layar HP & web)
// ==========================================================================
export const ON_TRACK_MIN = 70;
// Bulan pertama yang punya data rapor (sistem baru mulai Oktober 2026).
export const RAPOR_MULAI = "2026-10";

const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

export const monthKeyNow = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 7);

export function shiftMonth(key: string, delta: number) {
  const [y, m] = key.split("-").map((x) => parseInt(x, 10));
  return new Date(Date.UTC(y, m - 1 + delta, 1)).toISOString().slice(0, 7);
}
export function monthLabel(key: string) {
  const [y, m] = key.split("-").map((x) => parseInt(x, 10));
  return `${MONTHS[(m || 1) - 1]} ${y}`;
}
export function monthShort(key: string) {
  const [y, m] = key.split("-").map((x) => parseInt(x, 10));
  return `${MONTHS_SHORT[(m || 1) - 1]} ${String(y).slice(2)}`;
}
// "2026-11-30" → "30 November 2026"
export function fmtDay(dk?: string | null) {
  if (!dk) return "-";
  const [y, m, d] = dk.split("-").map((x) => parseInt(x, 10));
  return `${d} ${MONTHS[(m || 1) - 1]} ${y}`;
}
export function fmtDateTime(ms?: number | null) {
  if (!ms) return "-";
  return new Date(ms).toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

// Daftar bulan untuk pemilih periode: dari bulan ini mundur sampai RAPOR_MULAI (maks n).
export function daftarBulan(now: string, n = 6) {
  const out: string[] = [];
  let k = now;
  for (let i = 0; i < n && k >= RAPOR_MULAI; i++) {
    out.push(k);
    k = shiftMonth(k, -1);
  }
  return out.reverse();
}

// ===== Kontribusi tiap komponen ke skor =====
// Skor = Σ pct × bobot ÷ Σ bobot(komponen yang punya data). Jadi "poin" tiap komponen
// = pct × bobot ÷ W, dan jumlah semua poin = skor. "Potensi" = poin yang masih bisa
// didapat kalau komponen itu 100%.
export type KomponenX = any & {
  aktif: boolean; poin: number; maks: number; potensi: number; bobotEfektif: number;
};
export function kontribusi(komponen: any[] | undefined | null): { list: KomponenX[]; fokus: KomponenX | null; W: number } {
  const ks = komponen ?? [];
  const W = ks.reduce((a, k) => a + (k.pct != null ? Number(k.bobot) || 0 : 0), 0);
  const list: KomponenX[] = ks.map((k) => {
    const aktif = k.pct != null && W > 0;
    const pct = aktif ? Math.max(0, Math.min(100, Number(k.pct))) : 0;
    const b = Number(k.bobot) || 0;
    return {
      ...k,
      aktif,
      poin: aktif ? (pct * b) / W : 0,
      maks: aktif ? (100 * b) / W : 0,
      potensi: aktif ? ((100 - pct) * b) / W : 0,
      bobotEfektif: aktif ? Math.round((b / W) * 100) : 0,
    };
  });
  const kandidat = list.filter((k) => k.aktif && k.potensi >= 0.5);
  kandidat.sort((a, b) => b.potensi - a.potensi);
  return { list, fokus: kandidat[0] ?? null, W };
}

export const fmtPoin = (n: number) => (Math.round(n * 10) / 10).toString().replace(".", ",");
export const pctText = (p: any) => (p == null ? "-" : `${p}%`);

// Selisih skor dibanding bulan sebelumnya untuk orang yang sama (cari lewat id).
export function bandingSkor(cur: any, prevData: any, kind: "field" | "tele") {
  if (!cur || !prevData) return null;
  const list: any[] = (kind === "field" ? prevData.field : prevData.tele) ?? [];
  const p = list.find((x) => String(x.id) === String(cur.id));
  if (!p) return null;
  return { prevSkor: p.skor as number, delta: (cur.skor as number) - (p.skor as number), prevKey: prevData.monthKey as string };
}
