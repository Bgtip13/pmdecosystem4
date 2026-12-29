// Satu-satunya format tanggal yang tampil: dd-mm-yyyy. Penyimpanan tetap YYYY-MM-DD.
const p = (n: number) => String(n).padStart(2, "0");
const keDate = (v: number | Date) => (v instanceof Date ? v : new Date(v));
/** Ganti semua YYYY-MM-DD di dalam teks menjadi dd-mm-yyyy. */
export const tglTeks = (s?: string | null) => String(s ?? "").replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, "$3-$2-$1");
export function tgl(v?: number | Date | string | null): string {
  if (v === null || v === undefined || v === "") return "-";
  if (typeof v === "string") return tglTeks(v);
  const d = keDate(v);
  return isNaN(d.getTime()) ? "-" : `${p(d.getDate())}-${p(d.getMonth() + 1)}-${d.getFullYear()}`;
}
export const tglHari = (v: number | Date) => `${["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"][keDate(v).getDay()]}, ${tgl(v)}`;
export const tglJam = (v?: number | Date | null) => (v ? `${tgl(v)} ${p(keDate(v).getHours())}.${p(keDate(v).getMinutes())}` : "-");
