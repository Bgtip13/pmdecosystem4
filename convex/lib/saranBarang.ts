// Saran barang CRM Orderan yang belajar dari pilihan yang disimpan.
import { norm, parseMessage } from "./orderEngine";

export type Belajar = { frasa: string; barang: string; n: number };
const SATUAN = /^(\d+)?(pcs|pc|zak|sak|dus|box|karton|ctn|pouch|sachet|can|kaleng)$/;
const UKURAN = /^\d+(l|ml|kg|g|gr)$/;
const kata = (s: string) => norm(s).replace(/(\d+) (l|ml|kg|g|gr)\b/g, "$1$2").split(" ").filter((w) => w && !SATUAN.test(w));
/** Frasa toko tanpa qty & satuan: kunci yang dipelajari. */
export const frasaDari = (raw: string) => kata(parseMessage(raw)[0]?.name ?? raw).join(" ");

const mirip = (a: string, b: string) => {
  if (a.length < 3 || /\d/.test(a)) return false;
  if (b.startsWith(a) || (b.length >= 3 && a.startsWith(b))) return true;
  if (a.length < 4 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  return [[1, 1], [1, 0], [0, 1]].some(([x, y]) => a.slice(i + x) === b.slice(i + y));
};

export function sarankan(teks: string, katalog: string[], belajar: Belajar[]) {
  const q = kata(frasaDari(teks) || teks);
  const frasa = q.join(" ");
  // Kamus kata: "top" -> kata pada nama barang yang pernah dipilih untuk frasa berisi "top".
  const kamus = new Map<string, Set<string>>();
  for (const b of belajar) {
    const nama = kata(b.barang);
    for (const w of b.frasa.split(" ")) {
      if (nama.includes(w) || UKURAN.test(w)) continue;
      const set = kamus.get(w) ?? new Set<string>();
      nama.forEach((x) => set.add(x));
      kamus.set(w, set);
    }
  }
  const saran = katalog.map((barang) => {
    const nama = kata(barang);
    let skor = q.reduce((t, w) => t + (nama.includes(w) ? 1 : nama.some((x) => mirip(w, x)) ? 0.8
      : [...(kamus.get(w) ?? [])].some((x) => nama.includes(x)) ? 0.4 : 0), 0) / (q.length || 1);
    const uq = q.filter((w) => UKURAN.test(w));
    if (uq.length) skor += uq.some((w) => nama.includes(w)) ? 0.3 : -0.3;
    let ingat = 0;
    for (const b of belajar) {
      if (b.barang !== barang) continue;
      const f = b.frasa.split(" ");
      const sama = q.filter((w) => f.includes(w)).length;
      const j = sama / (new Set([...q, ...f]).size || 1);
      if (j >= 0.4) ingat = Math.max(ingat, j * (1 + Math.min(b.n, 10) / 10));
    }
    return { barang, skor: skor + ingat };
  }).filter((x) => x.skor >= 0.4).sort((a, b) => b.skor - a.skor).slice(0, 5).map((x) => x.barang);

  // Isi otomatis hanya bila nama persis, atau frasa ini sudah dipilih mayoritas untuk satu barang.
  const exact = katalog.find((k) => norm(k) === norm(teks));
  const riwayat = belajar.filter((b) => b.frasa === frasa).sort((a, b) => b.n - a.n);
  const total = riwayat.reduce((t, b) => t + b.n, 0);
  const hafal = riwayat[0] && riwayat[0].n * 2 > total && katalog.includes(riwayat[0].barang) ? riwayat[0].barang : null;
  return { barang: exact ?? hafal, saran };
}
