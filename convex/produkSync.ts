import { action, internalAction, internalMutation, internalQuery } from "./_generated/server";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { api, internal } from "./_generated/api";
import { parseMoney } from "./lib/money";
import { parseTanggal } from "./lib/orderEngine";

// ===== SUMBER DATA: spreadsheet penjualan produk, satu tab per bulan =====
// Nama tab: Januari, Februari, … Desember (tahun = tahun berjalan, WIB).
// Sheet harus dibagikan "Anyone with the link → Viewer".
// Kolom dikenali dari JUDUL kolom (Area, Kabupaten, Kecamatan, Kategori, Brand,
// Nama Barang, Pelanggan, Qty, Penjualan). Kalau judul tidak ketemu, dipakai urutan
// bawaan: Area | Kabupaten | Kecamatan | Kategori | Brand | Nama Barang | Pelanggan | Qty | Penjualan.
export const PRODUK_SHEET_ID = "1yumKCH7XRdxCx0qc_JeIMNw1JaOvt1nbS3fNRym0BRk";

const NAMA_BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

const BATCH = 300; // dokumen per mutation — jauh di bawah batas Convex

// ---------- util ----------
function parseCsv(text: string): string[][] {
  const out: string[][] = [];
  let row: string[] = [];
  let cur = "";
  let inQ = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQ) {
      if (c === '"') {
        if (text[i + 1] === '"') { cur += '"'; i++; } else inQ = false;
      } else cur += c;
    } else if (c === '"') inQ = true;
    else if (c === ",") { row.push(cur); cur = ""; }
    else if (c === "\n") { row.push(cur); out.push(row); row = []; cur = ""; }
    else if (c !== "\r") cur += c;
  }
  if (cur.length > 0 || row.length > 0) { row.push(cur); out.push(row); }
  return out.filter((r) => r.some((c) => c.trim() !== ""));
}

const teks = (s: unknown) => String(s ?? "").replace(/\s+/g, " ").trim();
const nameKey = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");

// Sidik jari sederhana (FNV-1a) — kalau isi CSV sama dengan sinkron sebelumnya, tidak ada yang ditulis ulang.
function hashText(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16) + ":" + s.length;
}

function wibNow() {
  return new Date(Date.now() + 7 * 3600 * 1000);
}

async function getCsv(tab: string, opsi = ""): Promise<string | null> {
  const url =
    `https://docs.google.com/spreadsheets/d/${PRODUK_SHEET_ID}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(tab)}${opsi}`;
  for (let coba = 0; coba < 2; coba++) {
    try {
      const res = await fetch(url);
      if (res.ok) return await res.text();
    } catch {
      // coba sekali lagi
    }
    await new Promise((r) => setTimeout(r, 600));
  }
  return null;
}

type Agg = {
  tokoKey: string; toko: string; area: string;
  brands: Map<string, { qty: number; rp: number; items: Map<string, { qty: number; rp: number; kategori: string }> }>;
};

// Baca satu tab bulan → agregat per toko → brand → barang.
function aggregate(csv: string) {
  const grid = parseCsv(csv);
  if (grid.length < 2) return null;

  const header = grid[0].map((h) => norm(h));
  const find = (names: string[], fallback: number) => {
    const i = header.findIndex((h) => names.includes(h));
    return i === -1 ? fallback : i;
  };
  const cArea = find(["area"], 0);
  const cKategori = find(["kategori", "category"], 3);
  const cBrand = find(["brand", "merk"], 4);
  const cBarang = find(["namabarang", "barang", "nama"], 5);
  const cToko = find(["pelanggan", "toko", "namatoko"], 6);
  const cQty = find(["qty", "kuantitas", "jumlah"], 7);
  const cRp = find(["penjualan", "total", "nominal"], 8);

  const tokos = new Map<string, Agg>();
  for (const r of grid.slice(1)) {
    const toko = teks(r[cToko]);
    if (!toko) continue;
    const area = teks(r[cArea]).toUpperCase() || "LAIN";
    const brand = teks(r[cBrand]) || "TANPA BRAND";
    const barang = teks(r[cBarang]) || "(tanpa nama)";
    const kategori = teks(r[cKategori]) || "Lainnya";
    const qty = parseMoney(r[cQty]) ?? 0;
    const rp = parseMoney(r[cRp]) ?? 0;

    const tokoKey = `${area}||${nameKey(toko)}`;
    let t = tokos.get(tokoKey);
    if (!t) { t = { tokoKey, toko, area, brands: new Map() }; tokos.set(tokoKey, t); }
    let b = t.brands.get(brand);
    if (!b) { b = { qty: 0, rp: 0, items: new Map() }; t.brands.set(brand, b); }
    b.qty += qty; b.rp += rp;
    const it = b.items.get(barang);
    if (it) { it.qty += qty; it.rp += rp; } else b.items.set(barang, { qty, rp, kategori });
  }
  return tokos.size > 0 ? [...tokos.values()] : null;
}

// Penjualan per tanggal (dipakai CRM Orderan): satu dokumen per toko per bulan.
function harian(csv: string, bulan: string, gen: number) {
  const [head, ...rows] = parseCsv(csv);
  const h = head.map(norm);
  const col = (n: string[], d: number) => { const i = h.findIndex((x) => n.includes(x)); return i < 0 ? d : i; };
  const cTgl = col(["tanggal", "tgl"], -1);
  const out = new Map<string, Map<string, { tanggal: string; barang: string; qty: number; rp: number }>>();
  if (cTgl < 0) return [];
  const cArea = col(["area"], 0), cBarang = col(["namabarang", "barang", "nama"], 5), cToko = col(["pelanggan", "toko", "namatoko"], 6);
  const cQty = col(["qty", "kuantitas", "jumlah"], 8), cRp = col(["penjualan", "total", "nominal"], 9);
  for (const r of rows) {
    const toko = teks(r[cToko]), tanggal = parseTanggal(r[cTgl]), barang = teks(r[cBarang]);
    if (!toko || !tanggal || !barang) continue;
    const key = `${teks(r[cArea]).toUpperCase() || "LAIN"}||${nameKey(toko)}`;
    const m = out.get(key) ?? new Map();
    out.set(key, m);
    const x = m.get(`${tanggal}|${barang}`) ?? { tanggal, barang, qty: 0, rp: 0 };
    x.qty += parseMoney(r[cQty]) ?? 0; x.rp += parseMoney(r[cRp]) ?? 0;
    m.set(`${tanggal}|${barang}`, x);
  }
  return [...out].map(([tokoKey, m]) => ({ tokoKey, bulan, gen, rows: [...m.values()] }));
}

export const insertHarian = internalMutation({
  args: { rows: v.array(v.object({ tokoKey: v.string(), bulan: v.string(), gen: v.number(),
    rows: v.array(v.object({ tanggal: v.string(), barang: v.string(), qty: v.number(), rp: v.number() })) })) },
  handler: async (ctx, { rows }) => { for (const r of rows) await ctx.db.insert("produk_harian", r); },
});

// ---------- mutation penulis (kecil & berbatch) ----------
const RINCIAN_V = v.object({
  tokoKey: v.string(), area: v.string(), bulan: v.string(), brand: v.string(),
  barang: v.string(), toko: v.optional(v.string()), kategori: v.optional(v.string()), qty: v.number(), rp: v.number(), gen: v.number(),
});
const BULAN_V = v.object({
  tokoKey: v.string(), area: v.string(), bulan: v.string(), qty: v.number(), rp: v.number(),
  brands: v.array(v.object({ brand: v.string(), qty: v.number(), rp: v.number() })),
  gen: v.number(),
});

export const insertRincian = internalMutation({
  args: { rows: v.array(RINCIAN_V) },
  handler: async (ctx, { rows }) => {
    for (const r of rows) await ctx.db.insert("produk_rincian", r);
  },
});

export const insertBulan = internalMutation({
  args: { rows: v.array(BULAN_V) },
  handler: async (ctx, { rows }) => {
    for (const r of rows) await ctx.db.insert("produk_bulan", r);
  },
});

export const upsertToko = internalMutation({
  args: { rows: v.array(v.object({ tokoKey: v.string(), toko: v.string(), area: v.string() })) },
  handler: async (ctx, { rows }) => {
    for (const r of rows) {
      const ada = await ctx.db.query("produk_toko").withIndex("by_key", (q) => q.eq("tokoKey", r.tokoKey)).first();
      if (!ada) await ctx.db.insert("produk_toko", r);
    }
  },
});

export const upsertKatalog = internalMutation({
  args: {
    brands: v.array(v.string()),
    pairs: v.array(v.object({ brand: v.string(), barang: v.string() })),
  },
  handler: async (ctx, { brands, pairs }) => {
    for (const b of brands) {
      const ada = await ctx.db.query("produk_brand").withIndex("by_brand", (q) => q.eq("brand", b)).first();
      if (!ada) await ctx.db.insert("produk_brand", { brand: b });
    }
    for (const p of pairs) {
      const ada = await ctx.db.query("produk_katalog")
        .withIndex("by_brand", (q) => q.eq("brand", p.brand).eq("barang", p.barang)).first();
      if (!ada) await ctx.db.insert("produk_katalog", p);
    }
  },
});

export const getMeta = internalQuery({
  args: { bulan: v.string() },
  handler: async (ctx, { bulan }) =>
    await ctx.db.query("produk_meta").withIndex("by_bulan", (q) => q.eq("bulan", bulan)).first(),
});

// Per batch (500), idempoten: baris yang sudah ada dilewati.
export const bangunRingkas = internalMutation({
  args: { bulan: v.string(), gen: v.number(), cursor: v.union(v.string(), v.null()) },
  handler: async (ctx, { bulan, gen, cursor }) => {
    const p = await ctx.db.query("produk_bulan")
      .withIndex("by_bulan_gen", (q) => q.eq("bulan", bulan).eq("gen", gen))
      .paginate({ cursor, numItems: 500 });
    for (const r of p.page) {
      const ada = await ctx.db.query("produk_toko_bulan")
        .withIndex("by_month_gen_store", (q) => q.eq("monthKey", bulan).eq("gen", gen).eq("storeKey", r.tokoKey)).first();
      if (ada) continue;
      await ctx.db.insert("produk_toko_bulan", {
        monthKey: bulan, gen, storeKey: r.tokoKey, area: r.area,
        totalRp: r.rp, totalQty: r.qty, statusSudahOrder: r.rp > 0 || r.qty > 0,
      });
    }
    return { cursor: p.continueCursor, done: p.isDone };
  },
});

async function buatRingkas(ctx: any, bulan: string, gen: number) {
  let cursor: string | null = null;
  for (;;) {
    const r: any = await ctx.runMutation(internal.produkSync.bangunRingkas, { bulan, gen, cursor });
    if (r.done) return;
    cursor = r.cursor;
  }
}

export const tandaiRingkas = internalMutation({
  args: { bulan: v.string(), gen: v.number() },
  handler: async (ctx, { bulan, gen }) => {
    const m = await ctx.db.query("produk_meta").withIndex("by_bulan", (q) => q.eq("bulan", bulan)).first();
    if (m && m.gen === gen) await ctx.db.patch(m._id, { ringkasGen: gen });
  },
});

export const daftarMeta = internalQuery({
  args: {},
  handler: async (ctx) => (await ctx.db.query("produk_meta").collect()).map((m) => ({ bulan: m.bulan, gen: m.gen })),
});

// Sekali jalan setelah deploy: npx convex run produkSync:backfillRingkas
export const backfillRingkas = internalAction({
  args: {},
  handler: async (ctx): Promise<number> => {
    const metas: { bulan: string; gen: number }[] = await ctx.runQuery(internal.produkSync.daftarMeta, {});
    for (const m of metas) {
      await buatRingkas(ctx, m.bulan, m.gen);
      await ctx.runMutation(internal.produkSync.tandaiRingkas, m);
    }
    return metas.length;
  },
});

// Titik "ganti data" — setelah ini, data gen baru langsung terlihat oleh semua HP.
export const commitMeta = internalMutation({
  args: { bulan: v.string(), gen: v.number(), hash: v.string(), rincianCount: v.number(), tokoCount: v.number(), harian: v.optional(v.boolean()) },
  handler: async (ctx, a) => {
    const ada = await ctx.db.query("produk_meta").withIndex("by_bulan", (q) => q.eq("bulan", a.bulan)).first();
    const doc = { ...a, ringkasGen: a.gen, syncedAt: Date.now() };
    if (ada) await ctx.db.replace(ada._id, doc);
    else await ctx.db.insert("produk_meta", doc);
    // Realisasi order diperbarui sesudah penjualan berubah.
    await ctx.scheduler.runAfter(0, internal.orderCrm.segarkanSemua, { hari: 14 });
  },
});

// Sheet tidak berubah: cukup catat bahwa sudah disinkron.
export const sentuhMeta = internalMutation({
  args: { id: v.id("produk_meta") },
  handler: async (ctx, { id }) => { await ctx.db.patch(id, { syncedAt: Date.now() }); },
});

// Hapus data gen lama untuk satu bulan, sedikit demi sedikit.
export const purgeOld = internalMutation({
  args: { bulan: v.string(), gen: v.number() },
  handler: async (ctx, { bulan, gen }) => {
    const r = await ctx.db.query("produk_rincian")
      .withIndex("by_bulan_gen", (q) => q.eq("bulan", bulan).lt("gen", gen)).take(BATCH);
    for (const d of r) await ctx.db.delete(d._id);
    const b = await ctx.db.query("produk_bulan")
      .withIndex("by_bulan_gen", (q) => q.eq("bulan", bulan).lt("gen", gen)).take(BATCH);
    for (const d of b) await ctx.db.delete(d._id);
    const s = await ctx.db.query("produk_toko_bulan")
      .withIndex("by_month_gen_store", (q) => q.eq("monthKey", bulan).lt("gen", gen)).take(BATCH);
    for (const d of s) await ctx.db.delete(d._id);
    const h = await ctx.db.query("produk_harian")
      .withIndex("by_bulan_gen", (q) => q.eq("bulan", bulan).lt("gen", gen)).take(100);
    for (const d of h) await ctx.db.delete(d._id);
    return { more: h.length === 100 || r.length === BATCH || b.length === BATCH || s.length === BATCH };
  },
});

// ---------- update baru: ganti data satu toko saja ----------
export const gantiToko = internalMutation({
  args: { tokoKey: v.string(), bulan: v.string(), gen: v.number(), rincian: v.array(RINCIAN_V), ringkas: v.array(BULAN_V),
    hari: v.array(v.object({ tanggal: v.string(), barang: v.string(), qty: v.number(), rp: v.number() })) },
  handler: async (ctx, { tokoKey, bulan, gen, rincian, ringkas, hari }) => {
    const lama = [
      ...await ctx.db.query("produk_rincian").withIndex("by_toko_bulan_brand", (q) => q.eq("tokoKey", tokoKey).eq("bulan", bulan)).collect(),
      ...await ctx.db.query("produk_bulan").withIndex("by_toko_bulan", (q) => q.eq("tokoKey", tokoKey).eq("bulan", bulan)).collect(),
      ...await ctx.db.query("produk_harian").withIndex("by_toko_bulan", (q) => q.eq("tokoKey", tokoKey).eq("bulan", bulan)).collect(),
      ...await ctx.db.query("produk_toko_bulan").withIndex("by_month_gen_store", (q) => q.eq("monthKey", bulan).eq("gen", gen).eq("storeKey", tokoKey)).collect(),
    ];
    for (const d of lama) await ctx.db.delete(d._id);
    for (const r of rincian) await ctx.db.insert("produk_rincian", r);
    for (const r of ringkas) {
      await ctx.db.insert("produk_bulan", r);
      await ctx.db.insert("produk_toko_bulan", { monthKey: bulan, gen, storeKey: tokoKey, area: r.area, totalRp: r.rp, totalQty: r.qty, statusSudahOrder: r.rp > 0 || r.qty > 0 });
    }
    if (hari.length) await ctx.db.insert("produk_harian", { tokoKey, bulan, gen, rows: hari });
  },
});

export const getHash = internalQuery({
  args: { bulan: v.string() },
  handler: async (ctx, { bulan }) =>
    (await ctx.db.query("produk_hash").withIndex("by_bulan", (q) => q.eq("bulan", bulan)).collect()).flatMap((d) => d.items),
});

export const simpanHash = internalMutation({
  args: { bulan: v.string(), items: v.array(v.object({ k: v.string(), h: v.string() })) },
  handler: async (ctx, { bulan, items }) => {
    for (const d of await ctx.db.query("produk_hash").withIndex("by_bulan", (q) => q.eq("bulan", bulan)).collect()) await ctx.db.delete(d._id);
    for (let i = 0; i < items.length; i += 4000) await ctx.db.insert("produk_hash", { bulan, items: items.slice(i, i + 4000) });
  },
});

// ---------- inti sinkron ----------
async function syncBulan(ctx: any, idx: number, tahun: number, force: boolean, fingerprintPalsu: string | null) {
  const nama = NAMA_BULAN[idx];
  const bulan = `${tahun}-${String(idx + 1).padStart(2, "0")}`;

  const csv = await getCsv(nama);
  if (!csv) return { bulan: nama, status: "gagal dibaca" };
  // Google diam-diam mengembalikan tab PERTAMA kalau nama tab tidak ada → anggap tab belum dibuat.
  if (fingerprintPalsu && csv === fingerprintPalsu) return { bulan: nama, status: "tab tidak ada" };

  const hash = hashText(csv);
  const meta: any = await ctx.runQuery(internal.produkSync.getMeta, { bulan });
  if (!force && meta && meta.hash === hash && meta.harian) { await ctx.runMutation(internal.produkSync.sentuhMeta, { id: meta._id }); return { bulan: nama, status: "tidak berubah" }; }

  const tokos = aggregate(csv);
  if (!tokos) return { bulan: nama, status: "tab kosong" };

  const gen = Date.now();
  const rincian: any[] = [];
  const bulanDocs: any[] = [];
  for (const t of tokos) {
    let qty = 0, rp = 0;
    const brands: { brand: string; qty: number; rp: number }[] = [];
    for (const [brand, b] of t.brands) {
      qty += b.qty; rp += b.rp;
      brands.push({ brand, qty: b.qty, rp: b.rp });
      for (const [barang, it] of b.items) {
        rincian.push({ tokoKey: t.tokoKey, area: t.area, bulan, brand, barang, toko: t.toko, kategori: it.kategori, qty: it.qty, rp: it.rp, gen });
      }
    }
    brands.sort((a, b) => b.rp - a.rp);
    bulanDocs.push({ tokoKey: t.tokoKey, area: t.area, bulan, qty, rp, brands, gen });
  }

  const hari = harian(csv, bulan, gen);

  const perToko = new Map(tokos.map((t) => [t.tokoKey, { rincian: [] as any[], ringkas: [] as any[], hari: [] as any[] }]));
  for (const r of rincian) perToko.get(r.tokoKey)!.rincian.push(r);
  for (const r of bulanDocs) perToko.get(r.tokoKey)!.ringkas.push(r);
  for (const r of hari) perToko.get(r.tokoKey)!.hari = r.rows;
  const urut = (a: any[]) => a.map((x) => JSON.stringify({ ...x, gen: 0, brands: x.brands && [...x.brands].sort((p: any, q: any) => p.brand.localeCompare(q.brand)) })).sort();
  const hashes = [...perToko].map(([k, d]) => ({ k, h: hashText(JSON.stringify([urut(d.rincian), urut(d.ringkas), urut(d.hari)])) }));
  const lama = new Map<string, string>(!force && meta?.harian
    ? (await ctx.runQuery(internal.produkSync.getHash, { bulan })).map((x: any) => [x.k, x.h]) : []);
  if (lama.size) {
    const baru = new Map(hashes.map((x) => [x.k, x.h]));
    const ubah = [...new Set([...baru.keys(), ...lama.keys()])].filter((k) => baru.get(k) !== lama.get(k));
    for (const tokoKey of ubah) {
      const d = perToko.get(tokoKey) ?? { rincian: [], ringkas: [], hari: [] };
      const g = meta.gen;
      await ctx.runMutation(internal.produkSync.gantiToko, { tokoKey, bulan, gen: g, hari: d.hari,
        rincian: d.rincian.map((r) => ({ ...r, gen: g })), ringkas: d.ringkas.map((r) => ({ ...r, gen: g })) });
    }
    const kena = new Set(ubah);
    const toko = tokos.filter((t) => kena.has(t.tokoKey)).map((t) => ({ tokoKey: t.tokoKey, toko: t.toko, area: t.area }));
    for (let i = 0; i < toko.length; i += BATCH) await ctx.runMutation(internal.produkSync.upsertToko, { rows: toko.slice(i, i + BATCH) });
    const pasangan = [...new Map(rincian.filter((r) => kena.has(r.tokoKey)).map((r) => [`${r.brand}||${r.barang}`, { brand: r.brand, barang: r.barang }])).values()];
    const merek = [...new Set(pasangan.map((p) => p.brand))];
    for (let i = 0; i < pasangan.length; i += BATCH)
      await ctx.runMutation(internal.produkSync.upsertKatalog, { brands: i ? [] : merek, pairs: pasangan.slice(i, i + BATCH) });
    await ctx.runMutation(internal.produkSync.commitMeta, { bulan, gen: meta.gen, hash, rincianCount: rincian.length, tokoCount: tokos.length, harian: true });
    await ctx.runMutation(internal.produkSync.simpanHash, { bulan, items: hashes });
    return { bulan: nama, status: "diperbarui", toko: ubah.length };
  }

  for (let i = 0; i < rincian.length; i += BATCH)
    await ctx.runMutation(internal.produkSync.insertRincian, { rows: rincian.slice(i, i + BATCH) });
  for (let i = 0; i < bulanDocs.length; i += BATCH)
    await ctx.runMutation(internal.produkSync.insertBulan, { rows: bulanDocs.slice(i, i + BATCH) });
  const tokoRows = tokos.map((t) => ({ tokoKey: t.tokoKey, toko: t.toko, area: t.area }));
  for (let i = 0; i < tokoRows.length; i += BATCH)
    await ctx.runMutation(internal.produkSync.upsertToko, { rows: tokoRows.slice(i, i + BATCH) });
  const brandSet = new Set<string>();
  const pairs: { brand: string; barang: string }[] = [];
  const seen = new Set<string>();
  for (const r of rincian) {
    brandSet.add(r.brand);
    const k = r.brand + "||" + r.barang;
    if (!seen.has(k)) { seen.add(k); pairs.push({ brand: r.brand, barang: r.barang }); }
  }
  const brandList = [...brandSet];
  await ctx.runMutation(internal.produkSync.upsertKatalog, { brands: brandList, pairs: [] });
  for (let i = 0; i < pairs.length; i += BATCH)
    await ctx.runMutation(internal.produkSync.upsertKatalog, { brands: [], pairs: pairs.slice(i, i + BATCH) });

  for (let i = 0; i < hari.length; i += 100)
    await ctx.runMutation(internal.produkSync.insertHarian, { rows: hari.slice(i, i + 100) });
  await buatRingkas(ctx, bulan, gen);
  await ctx.runMutation(internal.produkSync.commitMeta, {
    bulan, gen, hash, rincianCount: rincian.length, tokoCount: tokos.length, harian: true,
  });
  await ctx.runMutation(internal.produkSync.simpanHash, { bulan, items: hashes });
  for (let n = 0; n < 200; n++) {
    const r: any = await ctx.runMutation(internal.produkSync.purgeOld, { bulan, gen });
    if (!r.more) break;
  }
  return { bulan: nama, status: "diperbarui", baris: rincian.length, toko: tokos.length };
}

// ---------- master barang & toko (saran input orderan) ----------
export const gantiMaster = internalMutation({
  args: { jenis: v.string(), rows: v.array(v.object({ nama: v.string(), area: v.string() })) },
  handler: async (ctx, { jenis, rows }) => {
    for (const d of await ctx.db.query("master_data").withIndex("by_jenis", (q) => q.eq("jenis", jenis)).collect()) await ctx.db.delete(d._id);
    // Toko tanpa kolom area: ambil area dari data penjualan dengan nama yang sama.
    const area = new Map<string, string>();
    const ada = new Set<string>();
    if (jenis === "toko")
      for (const t of await ctx.db.query("produk_toko").collect()) { area.set(nameKey(t.toko), t.area); ada.add(t.tokoKey); }
    const isi = rows.map((r) => ({ nama: r.nama, area: jenis !== "toko" ? "" : ada.has(`${r.area}||${nameKey(r.nama)}`) ? r.area : area.get(nameKey(r.nama)) || r.area || "LAIN" }));
    for (let i = 0; i < isi.length; i += 2000) await ctx.db.insert("master_data", { jenis, rows: isi.slice(i, i + 2000) });
  },
});

const MASTER = [
  { tab: "MASTER_BARANG", jenis: "barang", kolom: ["namabarang", "barang", "namaproduk", "produk", "nama"] },
  { tab: "MASTER_TOKO", jenis: "toko", kolom: ["namatoko", "toko", "namapelanggan", "pelanggan", "customer", "nama"] },
];

async function syncMaster(ctx: any, m: (typeof MASTER)[number]) {
  const csv = await getCsv(m.tab, "&headers=1");
  if (!csv) return { bulan: m.tab, status: "gagal dibaca" };
  const grid = parseCsv(csv);
  // Judul kolom dicari di 5 baris pertama. Kolom "penjualan" berarti Google mengembalikan tab lain.
  let baris = -1, kolom = -1, cArea = -1;
  for (let i = 0; i < Math.min(5, grid.length) && kolom < 0; i++) {
    const h = grid[i].map(norm);
    if (h.includes("penjualan")) break;
    const nama = m.kolom.find((k) => h.includes(k));
    if (nama) { baris = i; kolom = h.indexOf(nama); cArea = h.findIndex((x) => ["area", "wilayah", "cabang"].includes(x)); }
  }
  if (kolom < 0) return { bulan: m.tab, status: "tab / judul kolom tidak ditemukan" };
  const unik = new Map<string, { nama: string; area: string }>();
  const cStatus = grid[baris].map(norm).indexOf("status");
  for (const r of grid.slice(baris + 1)) {
    if (cStatus >= 0 && teks(r[cStatus]).toUpperCase() !== "AKTIF") continue;
    const nama = teks(r[kolom]);
    const area = cArea < 0 ? "" : teks(r[cArea]).toUpperCase();
    if (nama) unik.set(`${area}|${nama}`, { nama, area });
  }
  if (!unik.size) return { bulan: m.tab, status: "tab kosong" };
  await ctx.runMutation(internal.produkSync.gantiMaster, { jenis: m.jenis, rows: [...unik.values()] });
  return { bulan: m.tab, status: "diperbarui", baris: unik.size };
}

async function jalankan(ctx: any, semua: boolean, force: boolean) {
  const now = wibNow();
  const tahun = now.getUTCFullYear();
  const bulanIni = now.getUTCMonth();
  // Otomatis: bulan berjalan + bulan sebelumnya. "semua": Januari sampai bulan berjalan.
  const dari = semua ? 0 : Math.max(0, bulanIni - 1);
  const palsu = await getCsv("__tab_tidak_ada__");
  const hasil: any[] = [];
  for (let i = dari; i <= bulanIni; i++) hasil.push(await syncBulan(ctx, i, tahun, force, palsu));
  // Sesudah penjualan, supaya area toko bisa dicocokkan.
  for (const m of MASTER) hasil.push(await syncMaster(ctx, m));
  // Selalu hitung ulang realisasi, walau isi sheet tidak berubah.
  await ctx.scheduler.runAfter(0, internal.orderCrm.segarkanSemua, { hari: 31 });
  return { ok: true, hasil };
}

// Cron: dipanggil server, HP tidak ikut bekerja.
// Tombol "Sinkron" di layar (hanya supervisor).
export const manualSync = action({
  args: { semua: v.optional(v.boolean()) },
  handler: async (ctx, { semua }): Promise<any> => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Belum login.");
    const me: any = await ctx.runQuery(api.users.getUserById, { userId });
    if (me?.role !== "supervisor") {
      throw new Error("Hanya supervisor yang bisa menyinkron.");
    }
    return jalankan(ctx, !!semua, !!semua);
  },
});
