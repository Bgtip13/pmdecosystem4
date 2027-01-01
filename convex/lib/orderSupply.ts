// Aturan supply CRM Orderan: barang dianggap terkirim bila terjual pada tanggal order atau hari kirim berikutnya.
import type { Sale } from "./orderEngine";

export const ALASAN = ["Stok Selisih", "Stok Kosong", "Stok Belum Bongkar", "Cancel dari toko", "Lainnya"] as const;

export const geserHari = (t: string, n: number) => new Date(Date.parse(t + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
export const hariIniWIB = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
/** Batas realisasi: H+1 (hari kirim), atau H+2 bila order ditandai pending. Minggu & tanggal merah dilewati. */
export const hariKirimAkhir = (t: string, libur?: Set<string>, pending?: boolean) => {
  let d = t;
  for (let n = pending ? 2 : 1; n > 0; n--) {
    do d = geserHari(d, 1); while (new Date(d + "T00:00:00Z").getUTCDay() === 0 || libur?.has(d));
  }
  return d;
};

type Order = { _id: string; tanggal: string; createdAt: number; items: { barang: string; qty: number }[] };

/** Bagikan penjualan SATU toko ke order-ordernya (order terlama dulu). Kunci hasil: "<orderId>#<n>". */
export function alokasi(orders: Order[], sales: Sale[], sisaKeluar: Sale[] = [], libur?: Set<string>) {
  const sisa = sales.map((s) => ({ ...s })).sort((a, b) => a.date.localeCompare(b.date));
  const hasil = new Map<string, number>();
  for (const o of [...orders].sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.createdAt - b.createdAt)) {
    const batas = hariKirimAkhir(o.tanggal, libur, (o as any).pending);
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
  // Sisa penjualan yang tidak dipakai order mana pun (amount ikut diproporsikan).
  const asal = new Map(sales.map((s) => [s.id, s]));
  for (const s of sisa) {
    const a = asal.get(s.id)!;
    if (s.qty > 0) sisaKeluar.push({ ...s, amount: a.qty ? (a.amount * s.qty) / a.qty : 0 });
  }
  return hasil;
}

/** Penjualan melebihi order: qty order dinaikkan (di order terakhir tanggal itu) dan langsung terealisasi. */
export function naikkan<T extends { tanggal: string; createdAt: number; items: { barang: string; qty: number; qtyAwal?: number; ada?: number }[] }>(orders: T[], sales: Sale[]) {
  const bulat = (n: number) => Math.round(n * 1000) / 1000;
  const urut = [...orders].sort((a, b) => a.createdAt - b.createdAt);
  const terakhir = new Map<string, T["items"][number]>();
  for (const o of urut) for (const i of o.items) {
    const k = `${o.tanggal}|${i.barang}`;
    terakhir.set(k, i);
  }
  for (const [k, item] of terakhir) {
    // `sales` di sini = sisa sesudah alokasi, jadi kiriman pending kemarin tidak terhitung dua kali.
    const lebih = bulat(sales.reduce((n, s) => (`${s.date}|${s.productId}` === k ? n + s.qty : n), 0));
    if (lebih <= 0) continue;
    item.qtyAwal = item.qty;
    item.qty = bulat(item.qty + lebih);
    item.ada = bulat((item.ada ?? 0) + lebih);
  }
}
