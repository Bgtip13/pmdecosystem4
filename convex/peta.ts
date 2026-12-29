// Map kunjungan. Titik toko hanya ditarik ulang saat supervisor menekan Sinkron di menu Sinkronisasi Data.
import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { isOwnerLike } from "./lib/roles";

async function saya(ctx: any) {
  const id = await getAuthUserId(ctx);
  const me: any = id && (await ctx.db.get(id));
  if (!me) return null;
  return { id, me, semua: me.role === "supervisor" || isOwnerLike(me.role), area: me.area ?? "" };
}

export const sinkron = mutation({
  args: {},
  handler: async (ctx) => {
    const s = await saya(ctx);
    if (s?.me.role !== "supervisor") throw new Error("Hanya supervisor yang bisa sinkron peta.");
    const areas: Record<string, { n: string; a: string; lat: number; lng: number }[]> = {};
    let tanpa = 0, toko = 0;
    for await (const t of ctx.db.query("stores")) {
      if (t.status !== "active") continue;
      if (!t.lat || !t.lng) { tanpa++; continue; }
      (areas[t.area] ??= []).push({ n: t.name, a: t.address, lat: t.lat, lng: t.lng });
      toko++;
    }
    for (const d of await ctx.db.query("peta_toko").collect()) await ctx.db.delete(d._id);
    for (const [area, items] of Object.entries(areas)) await ctx.db.insert("peta_toko", { area, items });
    const meta = await ctx.db.query("peta_meta").first();
    const isi = { syncedAt: Date.now(), tanpa };
    if (meta) await ctx.db.patch(meta._id, isi); else await ctx.db.insert("peta_meta", isi);
    return { toko, tanpa };
  },
});

// Penanda kecil: perangkat hanya mengunduh titik kalau syncedAt berubah.
export const info = query({
  args: {},
  handler: async (ctx) => {
    const s = await saya(ctx);
    if (!s) return null;
    const meta = await ctx.db.query("peta_meta").first();
    return { syncedAt: meta?.syncedAt ?? 0, tanpa: meta?.tanpa ?? 0, semua: s.semua, area: s.area, userId: String(s.id), role: s.me.role as string };
  },
});

export const titik = query({
  args: {},
  handler: async (ctx) => {
    const s = await saya(ctx);
    if (!s) return [];
    const docs = s.semua
      ? await ctx.db.query("peta_toko").collect()
      : await ctx.db.query("peta_toko").withIndex("by_area", (q) => q.eq("area", s.area)).collect();
    return docs.flatMap((d) => d.items.map((i) => ({ ...i, area: d.area })));
  },
});

export const daftarSales = query({
  args: {},
  handler: async (ctx) => {
    const s = await saya(ctx);
    if (!s) return [];
    const rows = await ctx.db.query("users").withIndex("by_role", (q) => q.eq("role", "field")).collect();
    return rows.filter((u: any) => s.semua || u.area === s.area)
      .map((u: any) => ({ id: u._id, nama: (u.name ?? "Sales") as string, area: (u.area ?? "") as string }));
  },
});

export const rute = query({
  args: { salesId: v.id("users"), day: v.string() },
  handler: async (ctx, { salesId, day }) => {
    const s = await saya(ctx);
    const sales: any = await ctx.db.get(salesId);
    if (!s || !sales || (!s.semua && sales.area !== s.area)) return [];
    const start = Date.parse(day + "T00:00:00+07:00");
    const visits = await ctx.db.query("visits")
      .withIndex("by_sales_checkin", (q) => q.eq("salesId", salesId).gte("checkinAt", start).lt("checkinAt", start + 86400000))
      .collect();
    return Promise.all(visits.map(async (x) => {
      const t = await ctx.db.get(x.storeId);
      // Titik check-in = posisi nyata; kalau kosong pakai titik toko.
      const ada = x.checkinLat && x.checkinLng;
      return { n: t?.name ?? "Toko", a: t?.address ?? "", at: x.checkinAt,
        lat: ada ? x.checkinLat : t?.lat ?? 0, lng: ada ? x.checkinLng : t?.lng ?? 0,
        tlat: t?.lat ?? x.checkinLat, tlng: t?.lng ?? x.checkinLng };
    }));
  },
});
