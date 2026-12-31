// Rekap order CRM per barang (30 hari) untuk dashboard PPIC.
import { api } from "../../../convex/_generated/api";
import { useSekali } from "../../lib/useSekali";
import { hariKirimAkhir } from "../../../convex/lib/orderSupply";

const hariWIB = (mundur: number) => new Date(Date.now() + 7 * 3600000 - mundur * 86400000).toISOString().slice(0, 10);
export const angka = (n: number) => n.toLocaleString("id-ID", { maximumFractionDigits: 1 });

export function useRekapBarang() {
  const data = useSekali(api.orderCrm.rekap, { dari: hariWIB(29), sampai: hariWIB(0) }) as any[] | null | undefined;
  if (!data) return undefined;
  const map = new Map<string, { order: number; kurang: number; toko: Set<string>; alasan: Map<string, number> }>();
  let order = 0, kurang = 0;
  // Hanya order yang batas kirimnya (H+1) sudah lewat dan data penjualannya sudah masuk.
  for (const o of data.filter((x) => x.lewat && hariKirimAkhir(x.tanggal) < hariWIB(0))) {
    for (const i of o.items) {
      const k = Math.max(0, i.kurang);
      const b = map.get(i.barang) ?? { order: 0, kurang: 0, toko: new Set<string>(), alasan: new Map<string, number>() };
      b.order += i.qty; b.kurang += k; order += i.qty; kurang += k;
      if (k > 0) {
        b.toko.add(o.toko);
        if (i.alasan) b.alasan.set(i.alasan, (b.alasan.get(i.alasan) ?? 0) + k);
      }
      map.set(i.barang, b);
    }
  }
  const barang = [...map].filter(([, b]) => b.kurang > 0).map(([nama, b]) => ({
    barang: nama, order: b.order, kurang: b.kurang, toko: b.toko.size,
    alasan: [...b.alasan].sort((x, y) => y[1] - x[1])[0]?.[0] ?? "Belum diisi",
  })).sort((a, b) => b.kurang - a.kurang);
  return { order, kurang, persen: order ? Math.floor(((order - kurang) / order) * 100) : 0, barang };
}
