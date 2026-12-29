// FU Toko otomatis dari spreadsheet DAP. Sinkron HANYA lewat tombol.
import { action, internalMutation, query } from "./_generated/server";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { api, internal } from "./_generated/api";
import { DAP_URL, kolomDap, parseCsv, toInt } from "./laporan";
import { isOwnerLike } from "./lib/roles";

const boleh = (r: string) => r === "supervisor" || r === "telemarketing" || r === "field" || isOwnerLike(r);
const item = v.object({ n: v.string(), v: v.number(), t: v.number() });

export const sync = action({
  args: {},
  handler: async (ctx): Promise<{ toko: number }> => {
    const me: any = await ctx.runQuery(api.users.viewer);
    if (me?.role !== "supervisor") throw new Error("Hanya supervisor yang bisa sinkron FU Toko.");
    const res = await fetch(DAP_URL);
    if (!res.ok) throw new Error("Gagal menarik data DAP (" + res.status + ").");
    const grid = parseCsv(await res.text());
    let bulan = 0;
    for (const r of grid) if ((r[2] || "").trim().toUpperCase().startsWith("BULAN BERJALAN")) bulan = toInt(r[3]) ?? 0;
    if (bulan < 1 || bulan > 12) throw new Error("Sel BULAN BERJALAN tidak terbaca.");
    const wib = new Date(Date.now() + 7 * 3600000);
    const tahun = wib.getUTCFullYear() - (bulan > wib.getUTCMonth() + 1 ? 1 : 0);
    const iTarget = kolomDap(grid, "TARGET TOKO");
    // Simpan tiap bulan Januari s.d. bulan berjalan (bulan lalu untuk rapor).
    let toko = 0;
    for (let m = 1; m <= bulan; m++) {
      const areas: Record<string, { n: string; v: number; t: number }[]> = {};
      for (const c of grid.slice(5)) {
        const area = (c[1] || "").trim().toUpperCase(), n = (c[5] || "").trim();
        if (area && n) (areas[area] ??= []).push({ n, v: toInt(c[9 + m]) ?? 0, t: toInt(c[iTarget]) ?? 0 });
      }
      const list = Object.entries(areas).map(([area, items]) => ({ area, items }));
      if (m === bulan) {
        if (!list.length) throw new Error("Data DAP kosong, data lama dipertahankan.");
        toko = list.reduce((n, a) => n + a.items.length, 0);
      } else if (!list.some((a) => a.items.some((i) => i.v > 0))) continue; // kolom belum terisi
      await ctx.runMutation(internal.fuDap.simpan, {
        monthKey: `${tahun}-${String(m).padStart(2, "0")}`, list, aktif: m === bulan,
      });
    }
    return { toko };
  },
});

export const simpan = internalMutation({
  args: { monthKey: v.string(), list: v.array(v.object({ area: v.string(), items: v.array(item) })), aktif: v.boolean() },
  handler: async (ctx, { monthKey, list, aktif }) => {
    const lama = await ctx.db.query("fu_dap").withIndex("by_month_area", (q) => q.eq("monthKey", monthKey)).collect();
    for (const a of list) {
      const d = lama.find((x) => x.area === a.area);
      if (!d) await ctx.db.insert("fu_dap", { monthKey, ...a });
      else if (JSON.stringify(d.items) !== JSON.stringify(a.items)) await ctx.db.patch(d._id, { items: a.items });
    }
    for (const d of lama) if (d.area !== "_META" && !list.some((a) => a.area === d.area)) await ctx.db.delete(d._id);
    if (!aktif) return; // hanya bulan berjalan yang mengubah penanda
    // Penanda bulan aktif & waktu sinkron terakhir.
    const meta = await ctx.db.query("fu_dap_meta").first();
    const isi = { monthKey, syncedAt: Date.now(),
      ringkas: list.map((a) => ({ area: a.area, total: a.items.length, sudah: a.items.filter((i) => i.v > 0).length })) };
    if (meta) await ctx.db.patch(meta._id, isi);
    else await ctx.db.insert("fu_dap_meta", isi);
  },
});

type Baris = { area: string; nama: string; nilai: number; target: number; sudah: boolean };
async function baca(ctx: any): Promise<{ monthKey: string | null; syncedAt: number | null; rows: Baris[] } | null> {
  const id = await getAuthUserId(ctx);
  const me: any = id && (await ctx.db.get(id));
  if (!me || !boleh(me.role)) return null;
  const meta = await ctx.db.query("fu_dap_meta").first();
  if (!meta) return { monthKey: null, syncedAt: null, rows: [] };
  const semua = me.role === "supervisor" || isOwnerLike(me.role);
  const docs = await ctx.db.query("fu_dap").withIndex("by_month_area", (q: any) =>
    semua ? q.eq("monthKey", meta.monthKey) : q.eq("monthKey", meta.monthKey).eq("area", me.area ?? "")).collect();
  const rows: Baris[] = docs.flatMap((d: any) => d.items.map((i: any) => ({ area: d.area, nama: i.n, nilai: i.v, target: i.t, sudah: i.v > 0 })));
  return { monthKey: meta.monthKey, syncedAt: meta.syncedAt, rows };
}
export const list = query({ args: {}, handler: baca });
// Hanya membaca 1 dokumen. area undefined = semua area.
export async function hitungFu(ctx: any, area?: string) {
  const meta = await ctx.db.query("fu_dap_meta").first();
  const r = (meta?.ringkas ?? []).filter((x: any) => area === undefined || x.area === area);
  const total = r.reduce((n: number, x: any) => n + x.total, 0);
  const clsd = r.reduce((n: number, x: any) => n + x.sudah, 0);
  return { monthKey: meta?.monthKey ?? null, total, open: total - clsd, inpg: 0, clsd, sudahOrder: clsd, pending: total - clsd };
}
export const counts = query({
  args: {},
  handler: async (ctx) => {
    const id = await getAuthUserId(ctx);
    const me: any = id && (await ctx.db.get(id));
    if (!me || !boleh(me.role)) return null;
    return hitungFu(ctx, me.role === "supervisor" || isOwnerLike(me.role) ? undefined : (me.area ?? ""));
  },
});
