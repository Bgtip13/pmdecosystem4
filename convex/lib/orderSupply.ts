// Aturan supply CRM Orderan: barang dianggap terkirim bila terjual pada tanggal order.
import type { Sale } from "./orderEngine";

export const ALASAN = ["Stok Selisih", "Stok Kosong", "Stok Belum Bongkar", "Cancel dari toko", "Lainnya"] as const;

export const geserHari = (t: string, n: number) => new Date(Date.parse(t + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
export const hariIniWIB = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
/** Batas realisasi: tanggal order itu sendiri. */
export const hariKirimAkhir = (t: string) => {
  return t; // realisasi = penjualan bertanggal SAMA dengan tanggal order
};

type Order = { _id: string; tanggal: string; createdAt: number; items: { barang: string; qty: number }[] };

/** Bagikan penjualan SATU toko ke order-ordernya (order terlama dulu). Kunci hasil: "<orderId>#<n>". */
export function alokasi(orders: Order[], sales: Sale[]) {
  const sisa = sales.map((s) => ({ ...s })).sort((a, b) => a.date.localeCompare(b.date));
  const hasil = new Map<string, number>();
  for (const o of [...orders].sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.createdAt - b.createdAt)) {
    const batas = hariKirimAkhir(o.tanggal);
    o.items.forEach((i, n) => {
      let kurang = i.qty;
      for (const s of sisa) {
        if (kurang <= 0) break;
        if (s.productId !== i.barang || s.qty <= 0 || s.date < o.tanggal || s.date > batas) continue;
        const q = Math.min(kurang, s.qty);
        s.qty -= q; kurang -= q;
      }
      hasil.set(`${o._id}#${n}`, Math.round((i.qty - kurang) * 1000) / 1000);
    });
  }
  return hasil;
}

/** Penjualan melebihi order: qty order dinaikkan (di order terakhir tanggal itu) dan langsung terealisasi. */
export function naikkan<T extends { tanggal: string; createdAt: number; items: { barang: string; qty: number; qtyAwal?: number; ada?: number }[] }>(orders: T[], sales: Sale[]) {
  const bulat = (n: number) => Math.round(n * 1000) / 1000;
  const urut = [...orders].sort((a, b) => a.createdAt - b.createdAt);
  const terakhir = new Map<string, T["items"][number]>();
  const terpakai = new Map<string, number>();
  for (const o of urut) for (const i of o.items) {
    const k = `${o.tanggal}|${i.barang}`;
    terakhir.set(k, i);
    terpakai.set(k, (terpakai.get(k) ?? 0) + (i.ada ?? 0));
  }
  for (const [k, item] of terakhir) {
    const jual = sales.reduce((n, s) => (`${s.date}|${s.productId}` === k ? n + s.qty : n), 0);
    const lebih = bulat(jual - terpakai.get(k)!);
    if (lebih <= 0) continue;
    item.qtyAwal = item.qty;
    item.qty = bulat(item.qty + lebih);
    item.ada = bulat((item.ada ?? 0) + lebih);
  }
}
