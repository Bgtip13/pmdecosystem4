import { internalMutation, internalQuery, mutation, query } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { akses } from "./produk";
import { priceAt, type Sale } from "./lib/orderEngine";
import { frasaDari } from "./lib/saranBarang";
import { ALASAN, alokasi, naikkan, geserHari, hariKirimAkhir, hariIniWIB } from "./lib/orderSupply";

async function boleh(ctx: any, tokoKey?: string) {
  let a = await akses(ctx);
  const userId = await getAuthUserId(ctx);
  const me: any = userId && (await ctx.db.get(userId));
  // Peran kantor lain melihat semua area; sales & telemarketing wajib punya area.
  if (!a && me && !["field", "telemarketing"].includes(me.role)) a = { semuaArea: true, area: "" };
  if (!a || !userId || me?.permDenied?.includes(me?.role === "telemarketing" ? "menu:spk-orderan" : "menu:crm-order") || (tokoKey && !a.semuaArea && !tokoKey.startsWith(a.area + "||")))
    throw new Error("Tidak punya akses CRM Orderan.");
  // Telemarketing selalu dibatasi ke areanya sendiri.
  return { ...a, semuaArea: me.role === "telemarketing" ? true : a.semuaArea, userId, role: me.role as string, nama: (me.name ?? "") as string };
}

// Input, rapikan, dan hapus order: hanya supervisor.
async function supervisor(ctx: any, tokoKey?: string) {
  const me = await boleh(ctx, tokoKey);
  if (me.role !== "supervisor") throw new Error("Input order WhatsApp hanya untuk supervisor.");
  return me;
}

// Penjualan toko dari hasil sinkron Produk per Toko (hanya generasi yang berlaku).
async function penjualan(ctx: any, tokoKey: string, bulan: string[]): Promise<Sale[]> {
  const gen = new Map((await ctx.db.query("produk_meta").collect()).map((m: any) => [m.bulan, m.gen]));
  const docs = (await Promise.all([...new Set(bulan)].map((b) =>
    ctx.db.query("produk_harian").withIndex("by_toko_bulan", (q: any) => q.eq("tokoKey", tokoKey).eq("bulan", b)).collect()))).flat();
  return docs.filter((d: any) => gen.get(d.bulan) === d.gen).flatMap((d: any) => d.rows.map((r: any) => ({
    id: `${tokoKey}|${r.tanggal}|${r.barang}`, customerId: tokoKey, productId: r.barang,
    date: r.tanggal, qty: r.qty, amount: r.rp, unit: "QTY",
  })));
}

const master = async (ctx: any, jenis: string): Promise<{ nama: string; area: string }[]> =>
  (await ctx.db.query("master_data").withIndex("by_jenis", (q: any) => q.eq("jenis", jenis)).collect()).flatMap((d: any) => d.rows);
const kunciNama = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

// Saran toko dari MASTER_TOKO. null = master belum disinkron (pakai data penjualan).
export const cariToko = query({
  args: { q: v.string() },
  handler: async (ctx, { q }) => {
    const me = await boleh(ctx);
    const semua = await master(ctx, "toko");
    if (!semua.length) return null;
    const kata = kunciNama(q).split(" ");
    return semua.filter((t) => (me.semuaArea || t.area === me.area) && kata.every((w) => kunciNama(t.nama).includes(w)))
      .slice(0, 30).map((t) => ({ tokoKey: `${t.area}||${kunciNama(t.nama)}`, toko: t.nama, area: t.area }));
  },
});

async function kamusBarang(ctx: any) {
  // MASTER_BARANG; sebelum pernah disinkron, pakai katalog penjualan.
  let katalog = (await master(ctx, "barang")).map((b) => b.nama);
  if (!katalog.length) katalog = [...new Set<string>((await ctx.db.query("produk_katalog").collect()).map((p: any) => p.barang))];
  const belajar = await ctx.db.query("order_belajar").collect();
  return { katalog, belajar };
}

const bulanSekitar = (tanggal: string) => {
  const [th, bl] = tanggal.split("-").map(Number);
  return [0, 1, 2].map((n) => new Date(Date.UTC(th, bl - 1 - n, 1)).toISOString().slice(0, 7));
};
const hargaToko = (sales: Sale[], tokoKey: string, barang: string, tanggal: string) =>
  priceAt(sales, { customerId: tokoKey, productId: barang, orderDate: tanggal, unit: "QTY" }).price;

// Estimasi untuk barang yang belum pernah dibeli toko itu: harga tengah toko lain (3 bulan terakhir).
async function estimasiHarga(ctx: any, barang: string[], tanggal: string) {
  const hasil = new Map<string, number>();
  if (!barang.length) return hasil;
  const gen = new Map((await ctx.db.query("produk_meta").collect()).map((m: any) => [m.bulan, m.gen]));
  for (const b of new Set(barang)) {
    const k = await ctx.db.query("produk_katalog").withIndex("by_barang", (q: any) => q.eq("barang", b)).first();
    if (!k) continue;
    for (const bulan of bulanSekitar(tanggal)) {
      const rows = await ctx.db.query("produk_rincian")
        .withIndex("by_bulan_brand_barang", (q: any) => q.eq("bulan", bulan).eq("brand", k.brand).eq("barang", b)).take(20);
      const h = rows.filter((r: any) => r.gen === gen.get(bulan) && r.qty > 0 && r.rp > 0).map((r: any) => r.rp / r.qty).sort((x: number, y: number) => x - y);
      if (h.length) { hasil.set(b, Math.round(h[Math.floor(h.length / 2)])); break; }
    }
  }
  return hasil;
}

// Harga untuk form input, sebelum order disimpan.
export const harga = query({
  args: { tokoKey: v.string(), tanggal: v.string(), barang: v.array(v.string()) },
  handler: async (ctx, { tokoKey, tanggal, barang }) => {
    await supervisor(ctx, tokoKey);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) return [];
    const sales = await penjualan(ctx, tokoKey, bulanSekitar(tanggal));
    const toko = barang.map((b) => hargaToko(sales, tokoKey, b, tanggal));
    const est = await estimasiHarga(ctx, barang.filter((b, i) => b && toko[i] == null), tanggal);
    return barang.map((b, i) => ({ barang: b, harga: toko[i] ?? est.get(b) ?? null, estimasi: toko[i] == null }));
  },
});

export const kamus = query({
  args: {},
  handler: async (ctx) => {
    if (!["supervisor", "telemarketing"].includes((await boleh(ctx)).role)) throw new Error("Tidak punya akses.");
    return kamusBarang(ctx);
  },
});

// Realisasi disimpan di order, dihitung hanya saat order disimpan dan setelah sinkron penjualan.
async function bacaLibur(ctx: any): Promise<Set<string>> {
  return new Set((await ctx.db.query("hari_libur").collect()).map((x: any) => x.tanggal as string));
}

async function segarkan(ctx: any, tokoKey: string, hari: number) {
  const dari = geserHari(hariIniWIB(), -hari);
  const semua: any[] = await ctx.db.query("order_crm").withIndex("by_toko", (q: any) => q.eq("tokoKey", tokoKey).gte("tanggal", geserHari(dari, -7))).collect();
  if (!semua.length) return;
  // Baris (Tambahan) disusun ulang tiap kali; alokasi hanya untuk baris yang benar-benar diorder.
  const orders = semua.filter((o) => !o.batal).map((o) => ({ ...o, asal: o.items, items: o.items.filter((i: any) => !i.tambahan).map(({ qtyAwal, ...i }: any) => ({ ...i, qty: qtyAwal ?? i.qty })) }));
  const libur = await bacaLibur(ctx);
  const sales = await penjualan(ctx, tokoKey, orders.flatMap((o) => [o.tanggal.slice(0, 7), hariKirimAkhir(o.tanggal, libur, true).slice(0, 7)]));
  const nama = new Map<string, string>(orders.flatMap((o) => o.items.map((i: any) => [kunciNama(i.barang), i.barang] as [string, string])));
  for (const s of sales) s.productId = nama.get(kunciNama(s.productId)) ?? s.productId;
  const sisa: Sale[] = []; // penjualan yang belum terpakai order (termasuk order kemarin)
  const alok = alokasi(orders, sales, sisa, libur);
  for (const o of orders) o.items = o.items.map((i: any, n: number) => ({ ...i, ada: alok.get(`${o._id}#${n}`) ?? 0 }));
  naikkan(orders, sisa);
  const sudah = new Set<string>(); // tambahan cukup dicatat di satu order per tanggal
  for (const o of orders) {
    // Order pada 7 hari konteks hanya ikut alokasi, tidak ditulis ulang.
    if (o.tanggal < dari) continue;
    const items = [...o.items];
    const dipesan = new Set(orders.filter((x) => x.tanggal === o.tanggal).flatMap((x) => x.items.map((i: any) => i.barang)));
    const jual = new Map<string, { qty: number; rp: number }>();
    if (!sudah.has(o.tanggal)) for (const s of sisa) if (s.date === o.tanggal && !dipesan.has(s.productId)) {
      const j = jual.get(s.productId) ?? { qty: 0, rp: 0 };
      jual.set(s.productId, { qty: j.qty + s.qty, rp: j.rp + s.amount });
    }
    sudah.add(o.tanggal);
    for (const [barang, j] of jual) if (j.qty > 0) items.push({ barang, qty: j.qty, ada: j.qty, harga: Math.round(j.rp / j.qty), estimasi: false, tambahan: true });
    // Terpenuhi = alasan dihapus. Tanda MIX dilepas bila barisnya sudah diganti barang asli.
    const ubah = ((o as any).riwayat ?? []).map((r: any) => r.ubah).join("; ");
    items.forEach((x: any, n: number) => {
      const y = { ...x };
      if ((y.ada ?? 0) >= y.qty) { delete y.alasan; delete y.catatan; delete y.alasanOleh; delete y.alasanAt; }
      if (y.mix && (ubah.includes(`→ ${y.barang} (`) || ubah.includes(`tambah ${y.barang} (`))) y.mix = false;
      items[n] = y;
    });
    if (JSON.stringify(items) !== JSON.stringify(o.asal)) await ctx.db.patch(o._id, { items });
  }
}

export const segarkanToko = internalMutation({
  args: { tokoKey: v.string(), hari: v.number() },
  handler: async (ctx, { tokoKey, hari }) => segarkan(ctx, tokoKey, hari),
});

// Satu transaksi per toko supaya tidak menabrak batas baca Convex.
export const segarkanSemua = internalMutation({
  args: { hari: v.number() },
  handler: async (ctx, { hari }) => {
    const orders = await ctx.db.query("order_crm").withIndex("by_tanggal", (q) => q.gte("tanggal", geserHari(hariIniWIB(), -hari))).collect();
    for (const tokoKey of new Set(orders.map((o) => o.tokoKey))) await ctx.scheduler.runAfter(0, internal.orderCrm.segarkanToko, { tokoKey, hari });
  },
});

// Penjualan belum disinkron sesudah masa kirim order terbaru yang sudah jatuh tempo?
export const perluSinkron = query({
  args: {},
  handler: async (ctx) => {
    await boleh(ctx);
    const baru = await ctx.db.query("order_crm").withIndex("by_tanggal", (q) => q.lt("tanggal", geserHari(hariIniWIB(), -1))).order("desc").take(1);
    if (!baru.length) return null;
    const batas = hariKirimAkhir(baru[0].tanggal);
    if (hariIniWIB() <= batas) return null;
    const meta = await ctx.db.query("produk_meta").withIndex("by_bulan", (q) => q.eq("bulan", batas.slice(0, 7))).first();
    return !meta || new Date(meta.syncedAt + 7 * 3600000).toISOString().slice(0, 10) <= batas ? batas : null;
  },
});

export const simpan = mutation({
  args: { tokoKey: v.string(), toko: v.string(), tanggal: v.string(), pesan: v.string(), paksa: v.boolean(),
    items: v.array(v.object({ barang: v.string(), qty: v.number(), raw: v.optional(v.string()), mix: v.optional(v.boolean()), ket: v.optional(v.string()) })) },
  handler: async (ctx, { paksa, ...a }) => {
    const me = await supervisor(ctx, a.tokoKey);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(a.tanggal) || !a.items.length || a.items.some((i) => !i.barang || !(i.qty > 0)))
      throw new Error("Tanggal, barang, dan qty wajib benar.");
    const sama = await ctx.db.query("order_crm").withIndex("by_toko", (q) => q.eq("tokoKey", a.tokoKey).eq("tanggal", a.tanggal)).collect();
    if (!paksa && sama.some((o) => o.items.some((i) => a.items.some((x) => x.barang === i.barang)))) return { duplikat: true };
    // harga dicari di bulan order dan 2 bulan sebelumnya
    const [th, bl] = a.tanggal.split("-").map(Number);
    const sales = await penjualan(ctx, a.tokoKey, [0, 1, 2].map((n) => new Date(Date.UTC(th, bl - 1 - n, 1)).toISOString().slice(0, 7)));
    const harga = a.items.map((i) => hargaToko(sales, a.tokoKey, i.barang, a.tanggal));
    const est = await estimasiHarga(ctx, a.items.filter((_, n) => harga[n] == null).map((i) => i.barang), a.tanggal);
    const items = a.items.map((i, n) => {
      const p = harga[n] ?? est.get(i.barang);
      return p == null ? i : { ...i, harga: p, estimasi: harga[n] == null };
    });
    await ctx.db.insert("order_crm", { ...a, items, area: a.tokoKey.split("||")[0], createdBy: me.userId, createdAt: Date.now() });
    // Belajar: ingat tulisan toko -> barang yang dipilih.
    const dariMaster = new Set((await master(ctx, "barang")).map((b) => b.nama));
    for (const { raw, barang } of a.items) {
      const frasa = raw ? frasaDari(raw) : "";
      if (!frasa) continue;
      // Hanya pelajari barang yang memang ada di katalog.
      if (!dariMaster.has(barang) && !(await ctx.db.query("produk_katalog").withIndex("by_barang", (q) => q.eq("barang", barang)).first())) continue;
      const ada = await ctx.db.query("order_belajar").withIndex("by_frasa", (q) => q.eq("frasa", frasa).eq("barang", barang)).first();
      if (ada) await ctx.db.patch(ada._id, { n: ada.n + 1 });
      else await ctx.db.insert("order_belajar", { frasa, barang, n: 1 });
    }
    await ctx.scheduler.runAfter(0, internal.orderCrm.segarkanToko, { tokoKey: a.tokoKey, hari: 31 });
    return { duplikat: false };
  },
});

// Edit tanggal & barang order (supervisor). Harga lama dipertahankan bila tanggal dan barang tidak berubah.
export const ubah = mutation({
  args: { id: v.id("order_crm"), tanggal: v.string(), items: v.array(v.object({ barang: v.string(), qty: v.number(), ket: v.optional(v.string()), asal: v.optional(v.number()), raw: v.optional(v.string()) })) },
  handler: async (ctx, { id, tanggal, items }) => {
    const o = await ctx.db.get(id);
    if (!o) throw new Error("Order tidak ditemukan.");
    const me = await boleh(ctx, o.tokoKey);
    if (!["supervisor", "telemarketing"].includes(me.role)) throw new Error("CRM Orderan hanya bisa dilihat.");
    // Admin boleh ganti nama/varian, ubah qty, dan tambah baris; tidak boleh hapus atau ganti tanggal.
    if (me.role === "telemarketing") {
      const ada = new Set(items.map((i) => i.asal));
      if (tanggal !== o.tanggal || o.items.some((x: any, n: number) => !x.tambahan && !ada.has(n))) throw new Error("Hapus barang dan ganti tanggal hanya untuk supervisor.");
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal) || !items.length || items.some((i) => !i.barang || !(i.qty > 0)))
      throw new Error("Tanggal, barang, dan qty wajib benar.");
    const tetap = tanggal === o.tanggal;
    const sisa = [...o.items];
    const lama = items.map((i) => {
      const n = tetap ? sisa.findIndex((x) => x.barang === i.barang && !x.tambahan) : -1;
      return n < 0 ? null : sisa.splice(n, 1)[0];
    });
    // Catatan perubahan: siapa, kapan, dari apa menjadi apa.
    const ubahan: string[] = [];
    for (const i of items) {
      const x: any = i.asal === undefined ? null : o.items[i.asal];
      if (!x) ubahan.push(`tambah ${i.barang} (${i.qty})`);
      else if (x.barang !== i.barang) ubahan.push(`${x.barang} → ${i.barang} (${i.qty})`);
      else if (x.qty !== i.qty) ubahan.push(`${x.barang}: qty ${x.qty} → ${i.qty}`);
    }
    const dipakai = new Set(items.map((i) => i.asal));
    o.items.forEach((x: any, n: number) => { if (!x.tambahan && !dipakai.has(n)) ubahan.push(`hapus ${x.barang}`); });
    const sales = await penjualan(ctx, o.tokoKey, bulanSekitar(tanggal));
    const data = items.map(({ asal, raw, ...i }) => i);
    const harga = items.map((i, n) => (lama[n] ? null : hargaToko(sales, o.tokoKey, i.barang, tanggal)));
    const est = await estimasiHarga(ctx, items.filter((_, n) => !lama[n] && harga[n] == null).map((i) => i.barang), tanggal);
    const baru = data.map((i: any, n) => {
      const l = lama[n];
      if (l) return { ...l, qty: i.qty, ket: i.ket, qtyAwal: i.qty === l.qty ? l.qtyAwal : undefined };
      const ind = items[n].asal;
      const asal: any = ind === undefined ? o.items.find((x) => x.barang === i.barang) : o.items[ind];
      const raw = asal?.raw ?? items[n].raw;
      if (raw !== undefined) i = { ...i, raw, mix: asal?.barang === i.barang ? asal?.mix : false };
      const p = harga[n] ?? est.get(i.barang);
      return p == null ? i : { ...i, harga: p, estimasi: harga[n] == null };
    });
    const riwayat = ubahan.length ? [...((o as any).riwayat ?? []), { oleh: me.nama || me.role, at: Date.now(), ubah: ubahan.join("; ").slice(0, 600) }].slice(-20) : (o as any).riwayat;
    await ctx.db.patch(id, { tanggal, items: baru, riwayat });
    // Hitung ulang realisasi mulai dari tanggal yang paling lama (lama atau baru).
    const awal = tanggal < o.tanggal ? tanggal : o.tanggal;
    const hari = Math.max(31, Math.ceil((Date.parse(hariIniWIB()) - Date.parse(awal)) / 86400000));
    await ctx.scheduler.runAfter(0, internal.orderCrm.segarkanToko, { tokoKey: o.tokoKey, hari });
  },
});

// Daftar order untuk Cek, Lost Order, Revisi, dan Reminder. Dibatasi 400 order terbaru.
export const daftar = query({
  args: {},
  handler: async (ctx) => {
    const me = await boleh(ctx);
    const orders = await (me.semuaArea
      ? ctx.db.query("order_crm").withIndex("by_tanggal")
      : ctx.db.query("order_crm").withIndex("by_area", (q) => q.eq("area", me.area))).order("desc").take(800);
    const brand = new Map((await ctx.db.query("produk_katalog").collect()).map((p) => [p.barang, p.brand]));
    const libur = await bacaLibur(ctx);
    const bisa = await cekSinkron(ctx);
    // Kategori diambil dari rincian penjualan (kolom di samping brand pada spreadsheet).
    const kategori = new Map<string, string>();
    const bulan = bulanSekitar(hariIniWIB());
    for (const barang of new Set(orders.flatMap((o) => o.items.map((i) => i.barang)))) {
      const b = brand.get(barang);
      if (!b) continue;
      for (const bl of bulan) {
        const r = await ctx.db.query("produk_rincian").withIndex("by_bulan_brand_barang", (q) => q.eq("bulan", bl).eq("brand", b).eq("barang", barang)).first();
        if (r?.kategori) { kategori.set(barang, r.kategori); break; }
      }
    }
    return orders.map((o) => ({ ...o, bisa: true, belumSinkron: !bisa(o.tanggal, o.pending), bisaPending: hariIniWIB() <= hariKirimAkhir(o.tanggal, libur, true), items: o.items.map((i, n) => ({ ...i, n, brand: brand.get(i.barang) ?? "Lainnya", kategori: kategori.get(i.barang) ?? "Lainnya" })) }));
  },
});

// Satu kali simpan untuk semua alasan yang dipilih.
export const simpanAlasan = mutation({
  args: { isi: v.array(v.object({ id: v.id("order_crm"), n: v.number(), barang: v.string(), alasan: v.string(), catatan: v.string() })) },
  handler: async (ctx, { isi }) => {
    if (!["supervisor", "telemarketing"].includes((await boleh(ctx)).role)) throw new Error("CRM Orderan hanya bisa dilihat.");
    for (const id of new Set(isi.map((x) => x.id))) {
      const o = await ctx.db.get(id);
      if (!o) throw new Error("Order tidak ditemukan.");
      const me = await boleh(ctx, o.tokoKey);
      if (me.role !== "telemarketing" && me.role !== "supervisor") throw new Error("Hanya telemarketing atau supervisor yang bisa mengisi alasan.");
      const items = o.items.map((i, n) => {
        const x = isi.find((y) => y.id === id && y.n === n);
        if (!x) return i;
        if (x.barang !== i.barang) throw new Error("Order sudah diubah pengguna lain. Pilih ulang alasannya.");
        const catatan = x.catatan.trim().slice(0, 300);
        if (!(ALASAN as readonly string[]).includes(x.alasan) || (x.alasan === "Lainnya" && !catatan)) throw new Error("Lengkapi alasannya.");
        return { ...i, alasan: x.alasan, catatan: x.alasan === "Lainnya" ? catatan : "", alasanOleh: me.nama, alasanAt: Date.now() };
      });
      await ctx.db.patch(id, { items });
    }
  },
});

// Hitung ulang realisasi order 31 hari terakhir dari data penjualan yang sudah disinkron.
export const hitungUlang = mutation({
  args: {},
  handler: async (ctx) => {
    await supervisor(ctx);
    await ctx.scheduler.runAfter(0, internal.orderCrm.segarkanSemua, { hari: 31 });
  },
});

// Batalkan / aktifkan lagi satu order, catatan, dan pindah nama toko.
export const aturOrder = mutation({
  args: { id: v.id("order_crm"), batal: v.optional(v.boolean()), catatan: v.optional(v.string()), toko: v.optional(v.object({ tokoKey: v.string(), toko: v.string() })) },
  handler: async (ctx, { id, batal, catatan, toko }) => {
    const o = await ctx.db.get(id);
    if (!o) throw new Error("Order tidak ditemukan.");
    await supervisor(ctx, o.tokoKey);
    const isi: any = {};
    if (batal !== undefined) isi.batal = batal;
    if (catatan !== undefined) isi.catatan = catatan.trim().slice(0, 500);
    if (toko && toko.tokoKey !== o.tokoKey) {
      const me: any = await supervisor(ctx, toko.tokoKey);
      Object.assign(isi, toko, me.area ? { area: me.area } : {});
    }
    await ctx.db.patch(id, isi);
    for (const tokoKey of new Set([o.tokoKey, toko?.tokoKey ?? o.tokoKey])) await ctx.scheduler.runAfter(0, internal.orderCrm.segarkanToko, { tokoKey, hari: 31 });
  },
});

export const hapusBarang = mutation({
  args: { id: v.id("order_crm"), n: v.number() },
  handler: async (ctx, { id, n }) => {
    const o = await ctx.db.get(id);
    if (!o) return;
    await supervisor(ctx, o.tokoKey);
    const items = o.items.filter((_, x) => x !== n);
    if (!items.length) return void (await ctx.db.delete(id));
    await ctx.db.patch(id, { items });
    await ctx.scheduler.runAfter(0, internal.orderCrm.segarkanToko, { tokoKey: o.tokoKey, hari: 31 });
  },
});

export const hapus = mutation({
  args: { id: v.id("order_crm") },
  handler: async (ctx, { id }) => {
    const o = await ctx.db.get(id);
    if (!o) return;
    await supervisor(ctx, o.tokoKey);
    await ctx.db.delete(id);
  },
});

// Alasan boleh diisi untuk order hari ini / mendatang, atau bila penjualan sudah disinkron pada/sesudah hari order.
async function cekSinkron(ctx: any) {
  const meta = await ctx.db.query("produk_meta").collect();
  const hari = new Map<string, string>(meta.map((m: any) => [m.bulan, new Date(m.syncedAt + 7 * 3600000).toISOString().slice(0, 10)]));
  const kini = hariIniWIB();
  // Order lampau baru dinilai setelah data penjualan sampai batas kirimnya (H+1) tersinkron.
  const terbaru = [...hari.values()].sort().pop() ?? "";
  const libur = await bacaLibur(ctx);
  // true = data penjualan sudah mencakup masa kirim. Hanya untuk peringatan; alasan tetap bisa diisi.
  return (tanggal: string, pending?: boolean) => {
    const batas = hariKirimAkhir(tanggal, libur, pending);
    return terbaru >= (batas < kini ? batas : kini);
  };
}

// Order dari..sampai (sesuai area) beserta realisasi dan harganya.
async function hitung(ctx: any, dari: string, sampai: string, tokoKey?: string) {
  const me = await boleh(ctx, tokoKey);
  const awal = dari;
  const semua: any[] = await (tokoKey
    ? ctx.db.query("order_crm").withIndex("by_toko", (q: any) => q.eq("tokoKey", tokoKey).gte("tanggal", awal).lte("tanggal", sampai))
    : me.semuaArea
    ? ctx.db.query("order_crm").withIndex("by_tanggal", (q: any) => q.gte("tanggal", awal).lte("tanggal", sampai))
    : ctx.db.query("order_crm").withIndex("by_area", (q: any) => q.eq("area", me.area).gte("tanggal", awal).lte("tanggal", sampai))
  ).filter((q: any) => q.neq(q.field("batal"), true)).collect();
  const orders = semua.filter((o) => o.tanggal >= dari && !o.batal);
  const bisa = await cekSinkron(ctx);
  return orders.map((o) => ({
    id: o._id, toko: o.toko as string, area: o.area as string, tanggal: o.tanggal as string,
    lewat: bisa(o.tanggal, o.pending),
    items: o.items.map((i: any, n: number) => {
      const ada = (i.ada ?? 0) as number;
      return { n, barang: i.barang as string, qty: i.qty as number, ada, kurang: Math.round((i.qty - ada) * 1000) / 1000,
        harga: (i.harga ?? null) as number | null, estimasi: !!i.estimasi,
        alasan: (i.alasan ?? "") as string, catatan: (i.catatan ?? "") as string, oleh: (i.alasanOleh ?? "") as string };
    }),
  })).sort((a, b) => b.tanggal.localeCompare(a.tanggal) || a.toko.localeCompare(b.toko));
}

// Daftar toko: hanya membaca order (ringan). Realisasi dihitung saat toko dibuka.
export const daftarToko = query({
  args: {},
  handler: async (ctx) => {
    const me = await boleh(ctx);
    const awal = geserHari(hariIniWIB(), -30);
    const orders = await (me.semuaArea
      ? ctx.db.query("order_crm").withIndex("by_tanggal", (q) => q.gte("tanggal", awal))
      : ctx.db.query("order_crm").withIndex("by_area", (q) => q.eq("area", me.area).gte("tanggal", awal))
    ).collect();
    const map = new Map<string, { tokoKey: string; toko: string; area: string; order: number; terakhir: string }>();
    for (const o of orders) {
      const t = map.get(o.tokoKey) ?? { tokoKey: o.tokoKey, toko: o.toko, area: o.area, order: 0, terakhir: "" };
      t.order++; if (o.tanggal > t.terakhir) t.terakhir = o.tanggal;
      map.set(o.tokoKey, t);
    }
    return [...map.values()].sort((a, b) => b.terakhir.localeCompare(a.terakhir) || a.toko.localeCompare(b.toko));
  },
});

export const orderToko = query({
  args: { tokoKey: v.string() },
  handler: async (ctx, { tokoKey }) => hitung(ctx, geserHari(hariIniWIB(), -30), hariIniWIB(), tokoKey),
});

// Semua toko pada satu periode (maks. 31 hari). Dipanggil sekali lewat tombol, tidak berlangganan.
export const rekap = query({
  args: { dari: v.string(), sampai: v.string() },
  handler: async (ctx, { dari, sampai }) => {
    await boleh(ctx);
    const batas = geserHari(sampai, -30);
    return hitung(ctx, dari < batas ? batas : dari, sampai);
  },
});

// Alasan barang tidak tersupply: telemarketing (areanya sendiri) atau supervisor.
export const isiAlasan = mutation({
  args: { id: v.id("order_crm"), ns: v.array(v.number()), alasan: v.string(), catatan: v.optional(v.string()) },
  handler: async (ctx, { id, ns, alasan, catatan }) => {
    if (!["supervisor", "telemarketing"].includes((await boleh(ctx)).role)) throw new Error("CRM Orderan hanya bisa dilihat.");
    const o = await ctx.db.get(id);
    if (!o || ns.some((n) => !o.items[n])) throw new Error("Order tidak ditemukan.");
    const me = await boleh(ctx, o.tokoKey);
    if (me.role !== "telemarketing" && me.role !== "supervisor") throw new Error("Hanya telemarketing atau supervisor yang bisa mengisi alasan.");
    if (!(ALASAN as readonly string[]).includes(alasan)) throw new Error("Alasan tidak dikenal.");
    const teks = (catatan ?? "").trim().slice(0, 300);
    if (alasan === "Lainnya" && !teks) throw new Error("Tulis alasannya.");
    const items = o.items.map((i, x) => ns.includes(x)
      ? { ...i, alasan, catatan: alasan === "Lainnya" ? teks : "", alasanOleh: me.nama, alasanAt: Date.now() } : i);
    await ctx.db.patch(id, { items });
  },
});

// Alat cek Lost Order: npx convex run orderCrm:cekAlasan --prod
export const cekAlasan = internalQuery({
  args: {},
  handler: async (ctx) => {
    const bisa = await cekSinkron(ctx);
    const orders = await ctx.db.query("order_crm").withIndex("by_tanggal").order("desc").take(800);
    const kurang = orders.filter((o) => !o.batal && o.items.some((i) => i.qty > (i.ada ?? 0)));
    return {
      hariIni: hariIniWIB(),
      sinkron: (await ctx.db.query("produk_meta").collect()).map((m) => `${m.bulan}: ${new Date(m.syncedAt + 7 * 3600000).toISOString().slice(0, 16)}`),
      totalOrder: orders.length,
      orderAdaKurang: kurang.length,
      kurangDanBisaDiisi: kurang.filter((o) => bisa(o.tanggal)).length,
      contoh: kurang.slice(0, 5).map((o) => ({ tanggal: o.tanggal, bisa: bisa(o.tanggal) })),
    };
  },
});

// Alat cek: npx convex run orderCrm:diagnosa
export const diagnosa = internalQuery({
  args: {},
  handler: async (ctx) => {
    const orders = await ctx.db.query("order_crm").withIndex("by_tanggal").order("desc").take(8);
    return Promise.all(orders.map(async (o) => {
      const sales = await penjualan(ctx, o.tokoKey, [o.tanggal.slice(0, 7)]);
      const hariItu = sales.filter((s) => s.date === o.tanggal);
      return {
        toko: o.tokoKey, tanggalOrder: o.tanggal,
        dipesan: o.items.filter((i) => !i.tambahan).map((i) => `${i.barang} x${i.qty} (terealisasi ${i.ada ?? 0})`),
        tanggalJualTokoIni: [...new Set(sales.map((s) => s.date))].sort().slice(-6),
        terjualDiTanggalOrder: hariItu.slice(0, 15).map((s) => `${s.productId} x${s.qty}`),
      };
    }));
  },
});

// Order yang kirimannya pending: disembunyikan dari "Perlu alasan" hari ini, dan realisasi dihitung sampai H+2.
export const tunda = mutation({
  args: { id: v.id("order_crm"), tunda: v.boolean() },
  handler: async (ctx, { id, tunda }) => {
    const o = await ctx.db.get(id);
    if (!o) throw new Error("Order tidak ditemukan.");
    const me = await boleh(ctx, o.tokoKey);
    if (me.role !== "supervisor" && me.role !== "telemarketing") throw new Error("Tidak punya akses.");
    if (tunda && hariIniWIB() > hariKirimAkhir(o.tanggal, await bacaLibur(ctx), true)) throw new Error("Batas H+2 sudah lewat, isi alasannya.");
    await ctx.db.patch(id, { pending: tunda || undefined, ditunda: tunda ? hariIniWIB() : undefined });
    await ctx.scheduler.runAfter(0, internal.orderCrm.segarkanToko, { tokoKey: o.tokoKey, hari: 31 });
  },
});

export const daftarLibur = query({
  args: {},
  handler: async (ctx) => { await boleh(ctx); return [...(await bacaLibur(ctx))].sort().reverse().slice(0, 40); },
});

export const aturLibur = mutation({
  args: { tanggal: v.string(), libur: v.boolean() },
  handler: async (ctx, { tanggal, libur }) => {
    if ((await boleh(ctx)).role !== "supervisor") throw new Error("Hanya supervisor.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) throw new Error("Format tanggal: dd-mm-yyyy.");
    const ada = await ctx.db.query("hari_libur").withIndex("by_tanggal", (q) => q.eq("tanggal", tanggal)).first();
    if (libur && !ada) await ctx.db.insert("hari_libur", { tanggal });
    if (!libur && ada) await ctx.db.delete(ada._id);
    await ctx.scheduler.runAfter(0, internal.orderCrm.segarkanSemua, { hari: 31 });
  },
});
