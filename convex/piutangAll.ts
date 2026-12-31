import { action, internalMutation, internalQuery, query } from "./_generated/server";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { api, internal } from "./_generated/api";
import { logAudit } from "./lib/audit";
import { parseMoney } from "./lib/money";
import { HEADER_FAKTUR, cleanFaktur } from "./lib/faktur";

// Variabel lingkungan Convex (tipe node tidak dipasang di proyek ini).
declare const process: { env: Record<string, string | undefined> };

// ===== PIUTANG SEMUA AREA =====
// Sumber data: tab ALL_PIUTANG di Google Sheet yang sama, lewat Apps Script
// (parameter ?sheet=ALL_PIUTANG, pola yang sama dengan ?sheet=toko_aktif).
// Respons yang diterima: JSON {ok, header:[...], rows:[[...]]} atau CSV.
// URL bisa diganti lewat variabel lingkungan Convex PIUTANG_ALL_URL (opsional).
// Kolom dikenali dari header (huruf besar/kecil bebas) — lihat HEADER_* di bawah.

const DEFAULT_URL =
  "https://script.google.com/macros/s/AKfycbzV3bAYc6uf-xDa5OHNHXfhxViE6cys4wl-HxQ6eMGJKp6B3ZEZPKlooeXJCuVpDnw/exec?sheet=ALL_PIUTANG";

const AREAS = ["SOLO", "DIY", "SEMARANG", "TAB"] as const;
type Area = (typeof AREAS)[number];
const CHUNK = 400;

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

type Parsed = {
  area: Area; storeName: string; faktur?: string; tanggal?: string;
  total?: number; piutang?: number; cicil?: number; retur?: number; usia?: number;
};

const HEADER_AREA = ["area", "wilayah"];
const HEADER_NAME = ["pelanggan", "nama pelanggan", "nama toko", "toko", "nama", "customer"];
const HEADER_TGL = ["tanggal", "tgl", "tanggal tagihan", "tgl tagihan", "tgl faktur", "tanggal faktur"];
const HEADER_TOTAL = ["total", "total tagihan", "nilai tagihan", "nilai faktur"];
const HEADER_PIUTANG = ["piutang", "sisa piutang", "sisa tagihan", "sisa", "saldo", "outstanding"];
const HEADER_CICIL = ["cicil", "cicilan", "bayar", "pembayaran", "terbayar"];
const HEADER_RETUR = ["retur"];
const HEADER_USIA = ["usia", "umur", "usia piutang", "umur piutang", "aging", "hari"];

type ParseResult = { rows: Parsed[]; skipped: number; header: string[]; sampleAreas: string[] };

function parseGrid(grid: any[][]): ParseResult {
  if (grid.length < 2) return { rows: [], skipped: 0, header: [], sampleAreas: [] };
  const header = grid[0].map((h) => String(h ?? "").trim().toLowerCase());
  const find = (names: string[]) => header.findIndex((h) => names.includes(h));
  const iArea = find(HEADER_AREA);
  const iName = find(HEADER_NAME);
  const iTgl = find(HEADER_TGL);
  const iFaktur = find(HEADER_FAKTUR);
  const iTotal = find(HEADER_TOTAL);
  const iPiutang = find(HEADER_PIUTANG);
  const iCicil = find(HEADER_CICIL);
  const iRetur = find(HEADER_RETUR);
  const iUsia = find(HEADER_USIA);
  if (iArea < 0 || iName < 0) {
    throw new Error(
      `Header tab ALL_PIUTANG tidak sesuai — kolom AREA / PELANGGAN tidak ditemukan. Header terbaca: ${header.filter(Boolean).join(", ") || "(kosong)"}.`
    );
  }
  if (iPiutang < 0) {
    throw new Error(
      `Kolom PIUTANG tidak ditemukan di tab ALL_PIUTANG. Header terbaca: ${header.filter(Boolean).join(", ")}.`
    );
  }

  const out: Parsed[] = [];
  let skipped = 0;
  const sampleAreas = new Set<string>();
  for (let i = 1; i < grid.length; i++) {
    const c = grid[i] ?? [];
    const txt = (ix: number) => (ix >= 0 ? String(c[ix] ?? "").trim() : "");
    const areaRaw = txt(iArea).toUpperCase();
    const storeName = txt(iName);
    if (!areaRaw && !storeName) continue;                       // baris kosong
    if (!(AREAS as readonly string[]).includes(areaRaw) || !storeName) {
      skipped++;
      if (areaRaw && sampleAreas.size < 5) sampleAreas.add(areaRaw);
      continue;
    }
    out.push({
      area: areaRaw as Area,
      storeName,
      faktur: cleanFaktur(txt(iFaktur)),
      tanggal: txt(iTgl) || undefined,
      total: iTotal >= 0 ? parseMoney(c[iTotal]) : undefined,
      piutang: parseMoney(c[iPiutang]),
      cicil: iCicil >= 0 ? parseMoney(c[iCicil]) : undefined,
      retur: iRetur >= 0 ? parseMoney(c[iRetur]) : undefined,
      usia: iUsia >= 0 ? parseInt(txt(iUsia), 10) || undefined : undefined,
    });
  }
  return { rows: out, skipped, header, sampleAreas: Array.from(sampleAreas) };
}

async function fetchRows(url: string): Promise<ParseResult> {
  const res = await fetch(url);
  if (!res.ok) throw new Error("Gagal menarik tab ALL_PIUTANG (" + res.status + ").");
  const text = await res.text();
  let grid: any[][];
  try {
    const json: any = JSON.parse(text);
    if (json && json.ok === false) throw new Error(String(json.error ?? "Respons tab ALL_PIUTANG tidak valid."));
    const header: any[] = Array.isArray(json?.header) ? json.header : [];
    const rows: any[][] = Array.isArray(json?.rows) ? json.rows : [];
    grid = header.length ? [header, ...rows] : rows;
  } catch (e: any) {
    if (e instanceof SyntaxError) grid = parseCsv(text);   // bukan JSON → anggap CSV
    else throw e;
  }
  return parseGrid(grid);
}

// ---- tulis snapshot (dipecah supaya tidak melewati batas tulis satu mutation) ----
export const clearChunk = internalMutation({
  args: {},
  handler: async (ctx) => {
    const rows = await ctx.db.query("piutang_all").take(CHUNK * 5);
    for (const r of rows) await ctx.db.delete(r._id);
    return { deleted: rows.length, more: rows.length === CHUNK * 5 };
  },
});

export const insertChunk = internalMutation({
  args: {
    rows: v.array(v.object({
      area: v.union(v.literal("SOLO"), v.literal("DIY"), v.literal("SEMARANG"), v.literal("TAB")),
      storeName: v.string(),
      faktur: v.optional(v.string()),
      tanggal: v.optional(v.string()),
      total: v.optional(v.number()),
      piutang: v.optional(v.number()),
      cicil: v.optional(v.number()),
      retur: v.optional(v.number()),
      usia: v.optional(v.number()),
    })),
    syncedAt: v.number(),
  },
  handler: async (ctx, { rows, syncedAt }) => {
    for (const r of rows) await ctx.db.insert("piutang_all", { ...r, syncedAt });
    return rows.length;
  },
});

export const writeMeta = internalMutation({
  args: { syncedAt: v.number(), syncedBy: v.id("users"), source: v.string(), rowCount: v.number() },
  handler: async (ctx, args) => {
    const old = await ctx.db.query("piutang_all_meta").collect();
    for (const o of old) await ctx.db.delete(o._id);
    await ctx.db.insert("piutang_all_meta", { ...args, ringkasan: ringkas(await ctx.db.query("piutang_all").collect()) });
    const me: any = await ctx.db.get(args.syncedBy);
    await logAudit(ctx, {
      actorId: args.syncedBy,
      action: "piutang.sync_all",
      entityType: "piutang_all",
      entityId: "snapshot",
      area: me?.area ?? undefined,
      summary: `Sinkron piutang semua area — ${args.rowCount} tagihan (${args.source}).`,
    });
  },
});

// ===== SINKRON (supervisor) =====
export const sync = action({
  args: {},
  handler: async (ctx): Promise<{ rows: number; source: string }> => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Belum login.");
    const me: any = await ctx.runQuery(api.users.getUserById, { userId });
    if (me?.role !== "supervisor") throw new Error("Hanya supervisor yang boleh menyinkronkan piutang semua area.");

    const custom = process.env.PIUTANG_ALL_URL;
    const url = custom && custom.trim() ? custom.trim() : DEFAULT_URL;
    const source = "ALL_PIUTANG";

    const parsed = await fetchRows(url);
    const rows = parsed.rows;
    if (!rows.length) {
      throw new Error(
        parsed.skipped > 0
          ? `Tab ALL_PIUTANG terbaca tetapi ${parsed.skipped} baris dilewati — area harus SOLO / DIY / SEMARANG / TAB${parsed.sampleAreas.length ? ` (nilai yang ditemukan: ${parsed.sampleAreas.join(", ")})` : ""}.`
          : "Tab ALL_PIUTANG tidak berisi baris data."
      );
    }

    // Hapus snapshot lama hanya setelah data baru berhasil dibaca & valid.
    for (let guard = 0; guard < 50; guard++) {
      const r: any = await ctx.runMutation(internal.piutangAll.clearChunk, {});
      if (!r.more) break;
    }
    const syncedAt = Date.now();
    for (let i = 0; i < rows.length; i += CHUNK) {
      await ctx.runMutation(internal.piutangAll.insertChunk, { rows: rows.slice(i, i + CHUNK), syncedAt });
    }
    await ctx.runMutation(internal.piutangAll.writeMeta, { syncedAt, syncedBy: userId, source, rowCount: rows.length });
    await ctx.runMutation(internal.piutangHarian.susun, {});
    return { rows: rows.length, source };
  },
});

// ===== AKSES =====
async function viewerOk(ctx: any) {
  const userId = await getAuthUserId(ctx);
  if (userId === null) return null;
  const me: any = await ctx.db.get(userId);
  const role = me?.role;
  if (!role) return null;   // semua role boleh melihat; sinkron tetap khusus supervisor
  return me;
}

// Kategori umur piutang (hari sejak tagihan). `max` = batas atas inklusif.
const AGING = [
  { key: "0-7", label: "Piutang 0-7 hari", max: 7 },
  { key: "8-14", label: "Rencana WO 8-14 hari", max: 14 },
  { key: "15-21", label: "WO 15-21 hari", max: 21 },
  { key: "22-30", label: "WO 22-30 hari", max: 30 },
  { key: "31-44", label: "Rencana NPL 31-44 hari", max: 44 },
  { key: ">=45", label: "NPL >45 hari", max: Infinity },
] as const;

function ringkas(rows: any[]) {
    const byArea = new Map<string, { area: string; piutang: number; tagihan: number; pelanggan: Set<string> }>();
    for (const a of AREAS) byArea.set(a, { area: a, piutang: 0, tagihan: 0, pelanggan: new Set() });
    const aging = AGING.map((a) => ({ key: a.key as string, label: a.label as string, piutang: 0, tagihan: 0 }));
    let total = 0;
    const all = new Set<string>();

    for (const r of rows) {
      const amt = r.piutang ?? 0;
      const cur = byArea.get(r.area)!;
      cur.piutang += amt; cur.tagihan++; cur.pelanggan.add(r.storeName.toLowerCase());
      all.add(r.area + "|" + r.storeName.toLowerCase());
      total += amt;
      const usia = r.usia ?? 0;
      const b = aging[AGING.findIndex((a) => usia <= a.max)];
      b.piutang += amt; b.tagihan++;
    }

    return {
      hasData: rows.length > 0,
      total,
      tagihan: rows.length,
      pelanggan: all.size,
      areas: Array.from(byArea.values()).map((a) => ({
        area: a.area, piutang: a.piutang, tagihan: a.tagihan, pelanggan: a.pelanggan.size,
      })),
      aging,
    };
}

// ===== RINGKASAN UNTUK KARTU BERANDA =====
export const summary = query({
  args: {},
  handler: async (ctx) => {
    const me = await viewerOk(ctx);
    if (!me) return null;
    const meta: any = await ctx.db.query("piutang_all_meta").first();
    // Normalnya sudah dihitung saat sinkron (1 dokumen). Hitung langsung hanya untuk data sinkron lama.
    const r = meta?.ringkasan ?? ringkas(await ctx.db.query("piutang_all").collect());
    return { ...r, syncedAt: meta?.syncedAt ?? null, source: meta?.source ?? null };
  },
});

// ===== DAFTAR PER PELANGGAN (halaman /piutang-semua) =====
export const list = query({
  args: {
    area: v.optional(v.union(v.literal("SOLO"), v.literal("DIY"), v.literal("SEMARANG"), v.literal("TAB"))),
    search: v.optional(v.string()),
  },
  handler: async (ctx, { area, search }) => {
    const me = await viewerOk(ctx);
    if (!me) return [];
    const base = area
      ? ctx.db.query("piutang_all").withIndex("by_area", (q) => q.eq("area", area))
      : ctx.db.query("piutang_all");
    const rows: any[] = await base.collect();
    const needle = (search ?? "").trim().toLowerCase();

    const map = new Map<string, any>();
    for (const r of rows) {
      if (needle && !r.storeName.toLowerCase().includes(needle)) continue;
      const k = r.area + "|" + r.storeName.toLowerCase();
      const cur = map.get(k) ?? { key: k, area: r.area, storeName: r.storeName, piutang: 0, total: 0, cicil: 0, retur: 0, tagihan: 0, usiaMax: 0 };
      cur.piutang += r.piutang ?? 0;
      cur.total += r.total ?? 0;
      cur.cicil += r.cicil ?? 0;
      cur.retur += r.retur ?? 0;
      cur.tagihan++;
      cur.usiaMax = Math.max(cur.usiaMax, r.usia ?? 0);
      map.set(k, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.piutang - a.piutang).slice(0, 500);
  },
});

// ===== DAFTAR TOKO PER KATEGORI UMUR + RIWAYAT FOLLOW-UP TELEMARKETING =====
// Satu baris = satu tagihan di kategori itu. Riwayat follow-up (piutang_tasks yang sudah diisi)
// dicocokkan lewat NAMA TOKO + TANGGAL NOTA (bukan nominal), supaya tagihan yang sudah dicicil —
// nominalnya berubah — tetap terhubung ke follow-up sebelumnya.
// Kedua sisi dinormalkan dulu: nama toko (huruf kecil, tanda baca & spasi ganda dibuang) dan
// tanggal (dd/mm/yy, dd-mm-yyyy, yyyy-mm-dd, "5-Okt-26", serial Excel, timestamp ISO UTC → yyyy-mm-dd WIB), karena
// keduanya berasal dari tab sheet yang berbeda dan formatnya bisa tidak sama.
const normName = (s: string) =>
  (s ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

const BULAN: Record<string, number> = {
  jan: 1, januari: 1, january: 1, feb: 2, februari: 2, february: 2, mar: 3, maret: 3, march: 3,
  apr: 4, april: 4, mei: 5, may: 5, jun: 6, juni: 6, june: 6, jul: 7, juli: 7, july: 7,
  agu: 8, agt: 8, agustus: 8, aug: 8, august: 8, sep: 9, sept: 9, september: 9,
  okt: 10, oktober: 10, oct: 10, october: 10, nov: 11, november: 11, des: 12, desember: 12, dec: 12, december: 12,
};
const pad2 = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) =>
  m >= 1 && m <= 12 && d >= 1 && d <= 31 ? `${y}-${pad2(m)}-${pad2(d)}` : "";
const fullYear = (y: number) => (y < 100 ? 2000 + y : y);

function normTgl(raw?: string | null): string {
  const t = String(raw ?? "").trim();
  if (!t) return "";
  let m: RegExpMatchArray | null;
  // Timestamp ISO dari Apps Script, mis. "2026-11-27T17:00:00.000Z" = 28 Nov 2026 00:00 WIB.
  // Berzona (Z / +hh:mm) → geser ke WIB (UTC+7) dulu, baru ambil tanggalnya.
  if ((m = t.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?\s*(Z|[+-]\d{2}:?\d{2})?$/i))) {
    if (m[7]) {
      const ms = Date.parse(t.replace(" ", "T"));
      if (!isNaN(ms)) {
        const w = new Date(ms + 7 * 3600 * 1000);
        return iso(w.getUTCFullYear(), w.getUTCMonth() + 1, w.getUTCDate());
      }
    }
    return iso(+m[1], +m[2], +m[3]);                       // tanpa zona → tanggalnya apa adanya
  }
  if ((m = t.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/))) return iso(+m[1], +m[2], +m[3]) || t.toLowerCase();
  if ((m = t.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})/))) return iso(fullYear(+m[3]), +m[2], +m[1]) || t.toLowerCase();
  if ((m = t.match(/^(\d{1,2})[\s\-\/.,]+([A-Za-z]+)[\s\-\/.,]+(\d{2,4})/))) {
    const bln = BULAN[m[2].toLowerCase()];
    if (bln) return iso(fullYear(+m[3]), bln, +m[1]) || t.toLowerCase();
  }
  if (/^\d{5}(\.\d+)?$/.test(t)) {                       // serial tanggal Excel/Sheets
    const d = new Date(Math.round((parseFloat(t) - 25569) * 86400000));
    return iso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  }
  return t.toLowerCase();
}

// Popup 1 — daftar TOKO pada satu kategori umur beserta rincian tagihannya.
// Sengaja TIDAK memuat riwayat follow-up di sini (dulu memuat sampai 9.000 tugas sekaligus dan bisa
// melewati batas baca Convex → query error → layar putih). Follow-up dimuat per toko lewat `storeFollowups`.
export const agingStores = query({
  args: { bucket: v.string() },
  handler: async (ctx, { bucket }) => {
    const me = await viewerOk(ctx);
    if (!me) return [];
    const idx = AGING.findIndex((a) => a.key === bucket);
    if (idx < 0) return [];
    const lo = idx === 0 ? -Infinity : AGING[idx - 1].max;     // batas bawah eksklusif
    const hi = AGING[idx].max;                                  // batas atas inklusif

    const all: any[] = await ctx.db.query("piutang_all").collect();
    const stores = new Map<string, any>();
    for (const r of all) {
      const usia = r.usia ?? 0;
      if (!(usia > lo && usia <= hi)) continue;
      const k = `${r.area}|${normName(r.storeName)}`;
      const cur = stores.get(k) ?? { key: k, area: r.area, storeName: r.storeName, piutang: 0, usiaMax: 0, tagihan: [] as any[] };
      cur.piutang += r.piutang ?? 0;
      cur.usiaMax = Math.max(cur.usiaMax, usia);
      cur.tagihan.push({
        key: `${r._id}`,
        faktur: r.faktur ?? null,
        tanggal: r.tanggal ?? null,
        usia,
        total: r.total ?? null,
        cicil: r.cicil ?? null,
        retur: r.retur ?? null,
        piutang: r.piutang ?? 0,
      });
      stores.set(k, cur);
    }
    const out = Array.from(stores.values());
    for (const st of out) st.tagihan.sort((a: any, b: any) => b.usia - a.usia);
    out.sort((a, b) => b.piutang - a.piutang);
    return out.slice(0, 300);
  },
});

// Popup 2 — riwayat follow-up telemarketing SATU toko. Dicari lewat search index nama toko (hanya
// beberapa dokumen), lalu disaring nama ternormalisasi yang sama persis. `cocok` = follow-up itu
// untuk salah satu tagihan toko di kategori terpilih (nama toko + tanggal nota; cadangan nominal).
export const storeFollowups = query({
  args: {
    storeName: v.string(),
    tagihan: v.array(v.object({
      faktur: v.optional(v.union(v.string(), v.null())),
      tanggal: v.optional(v.union(v.string(), v.null())),
      piutang: v.optional(v.number()),
    })),
  },
  handler: async (ctx, { storeName, tagihan }) => {
    const me = await viewerOk(ctx);
    if (!me) return [];
    const nm = normName(storeName);
    if (!nm) return [];

    const found: any[] = [];
    for (const status of ["done", "pending"] as const) {      // CLSD/VOID = done, INPG = pending
      const rows: any[] = await ctx.db
        .query("piutang_tasks")
        .withSearchIndex("search_store", (q: any) => q.search("storeName", storeName).eq("status", status))
        .take(80);
      found.push(...rows);
    }

    const tasks = found.filter((t) => t.hasil && t.workflowStatus !== "VOID" && normName(t.storeName) === nm);
    const tagihanNorm = tagihan.map((x) => ({ tgl: normTgl(x.tanggal), nominal: Math.round(x.piutang ?? 0) }));
    tasks.sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0));

    const nameCache = new Map<string, string>();
    const userName = async (id: any) => {
      if (!id) return "";
      const key = String(id);
      if (!nameCache.has(key)) nameCache.set(key, ((await ctx.db.get(id)) as any)?.name ?? "");
      return nameCache.get(key)!;
    };

    const out: any[] = [];
    for (const t of tasks.slice(0, 40)) {
      const tglT = normTgl(t.tanggal);
      const nominalT = Math.round(t.piutang ?? 0);
      const cocok = tagihanNorm.some((x) => (x.tgl && tglT ? x.tgl === tglT : x.nominal === nominalT));
      out.push({
        taskId: t._id,
        hasil: t.hasil,
        doneAt: t.doneAt ?? null,
        doneByName: await userName(t.doneBy),
        workflowStatus: t.workflowStatus ?? null,
        promiseDate: t.promiseDate ?? null,
        notes: t.notes ?? null,
        faktur: t.faktur ?? null,
        tanggal: t.tanggal ?? null,
        piutang: t.piutang ?? null,
        cocok,
      });
    }
    return out;
  },
});

// ===== DIAGNOSA (jalankan dari Convex Dashboard → Functions → cekCocok) =====
// Contoh argumen: { "cari": "sumber rejeki" } — menampilkan tagihan di piutang_all dan tugas follow-up
// toko itu berdampingan, lengkap dengan tanggal mentah & hasil normalisasinya, untuk melihat kenapa
// tidak cocok.
export const cekCocok = internalQuery({
  args: { cari: v.string() },
  handler: async (ctx, { cari }) => {
    const q = normName(cari);
    const all: any[] = await ctx.db.query("piutang_all").collect();
    const tasks: any[] = [
      ...(await ctx.db.query("piutang_tasks").withIndex("by_status", (x) => x.eq("status", "done")).order("desc").take(6000)),
      ...(await ctx.db.query("piutang_tasks").withIndex("by_status", (x) => x.eq("status", "pending")).order("desc").take(3000)),
    ];
    return {
      totalPiutangAll: all.length,
      totalTugasDimuat: tasks.length,
      piutang_all: all.filter((r) => normName(r.storeName).includes(q)).map((r) => ({
        area: r.area, nama: r.storeName, namaNorm: normName(r.storeName),
        tanggalMentah: r.tanggal ?? null, tanggalNorm: normTgl(r.tanggal), usia: r.usia, piutang: r.piutang,
      })),
      tugas: tasks.filter((t) => normName(t.storeName).includes(q)).map((t) => ({
        id: t._id, area: t.area, nama: t.storeName, namaNorm: normName(t.storeName),
        tanggalMentah: t.tanggal ?? null, tanggalNorm: normTgl(t.tanggal), piutang: t.piutang,
        status: t.status, workflowStatus: t.workflowStatus ?? null, hasil: t.hasil ?? null, day: t.day,
      })),
    };
  },
});
