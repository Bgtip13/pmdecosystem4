// Mode offline sales lapangan: bekal data untuk disimpan di HP, dan penerima kunjungan yang dibuat tanpa sinyal.
import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { syncJadwalRow } from "./visits";
import { logAudit } from "./lib/audit";
import { tglTeks } from "./lib/tgl";

const RADIUS_M = 200;
const hariWIB = (ms: number) => new Date(ms + 7 * 3600_000).toISOString().slice(0, 10);
function jarak(a: number, b: number, c: number, d: number) {
  const r = (x: number) => (x * Math.PI) / 180;
  const h = Math.sin(r(c - a) / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(r(d - b) / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}

async function sales(ctx: any) {
  const userId = await getAuthUserId(ctx);
  if (userId === null) return null;
  const me: any = await ctx.db.get(userId);
  return me?.role === "field" ? { userId, me } : null;
}

/** Jadwal hari ini + 3 hari ke depan dan kunjungan yang sedang berjalan. Dipanggil sekali, tidak berlangganan. */
export const paket = query({
  args: {},
  handler: async (ctx) => {
    const a = await sales(ctx);
    if (!a) return null;
    const jadwal: any[] = [];
    const toko = async (id: any) => (id ? ((await ctx.db.get(id)) as any) : null);
    for (let n = 0; n < 4; n++) {
      const dateKey = hariWIB(Date.now() + n * 86400000);
      const rows: any[] = await ctx.db.query("visit_schedules")
        .withIndex("by_date_sales", (q: any) => q.eq("dateKey", dateKey).eq("salesId", a.userId)).collect();
      for (const r of rows) {
        if (r.status === "CANCELLED") continue;
        const s = await toko(r.storeId);
        jadwal.push({ scheduleId: r._id, dateKey, toko: r.storeName, status: r.status,
          storeId: s?.status === "active" ? r.storeId : undefined, lat: s?.lat, lng: s?.lng });
      }
    }
    const recent: any[] = await ctx.db.query("visits").withIndex("by_sales_checkin", (q: any) => q.eq("salesId", a.userId)).order("desc").take(5);
    const v0 = recent.find((x) => x.status === "ongoing");
    const s0 = v0 ? await toko(v0.storeId) : null;
    return {
      userId: a.userId as string, nama: (a.me.name ?? "") as string, diambil: Date.now(), jadwal,
      berjalan: v0 ? { visitId: v0._id, storeId: v0.storeId, toko: (s0?.name ?? "Toko") as string, checkinAt: v0.checkinAt, lat: s0?.lat, lng: s0?.lng } : null,
    };
  },
});

/**
 * Terima satu kunjungan offline. Aman dipanggil berulang (clientId).
 * Pelanggaran aturan TIDAK membuang data: kunjungan tetap masuk (INPG) dengan catatan untuk supervisor.
 */
export const kirim = mutation({
  args: {
    clientId: v.string(),
    scheduleId: v.optional(v.id("visit_schedules")),
    visitId: v.optional(v.id("visits")),
    checkinAt: v.number(), checkinLat: v.number(), checkinLng: v.number(),
    checkoutAt: v.number(), checkoutLat: v.number(), checkoutLng: v.number(),
    mock: v.boolean(),
    hasil: v.object({
      metWith: v.union(v.literal("owner"), v.literal("karyawan"), v.literal("pic"), v.literal("keluarga"), v.literal("toko_tutup")),
      paid: v.optional(v.boolean()), noDebt: v.optional(v.boolean()), paidAmount: v.optional(v.number()),
      payMethod: v.optional(v.union(v.literal("tunai"), v.literal("transfer"))),
      promiseDate: v.optional(v.string()), ordered: v.optional(v.boolean()),
      orderItems: v.optional(v.array(v.object({ product: v.string(), qty: v.optional(v.number()) }))),
      noOrderReason: v.optional(v.union(v.literal("stok_cukup"), v.literal("baru_order"), v.literal("kalah_harga"),
        v.literal("harga_dipelajari"), v.literal("owner_tidak_ada"), v.literal("piutang"))),
      productTrend: v.optional(v.string()), productSearched: v.optional(v.string()), notes: v.optional(v.string()),
      photoStock: v.optional(v.array(v.string())), photoSelfie: v.optional(v.string()),
    }),
  },
  handler: async (ctx, a) => {
    const u = await sales(ctx);
    if (!u) throw new Error("Hanya sales lapangan yang bisa mengirim kunjungan offline.");
    const sudah = await ctx.db.query("visits").withIndex("by_offline_client", (q: any) => q.eq("offline.clientId", a.clientId)).first();
    if (sudah) return { visitId: sudah._id };

    const now = Date.now();
    const peringatan: string[] = [];
    let visit: any = null, jadwal: any = null, store: any = null;
    if (a.visitId) {
      visit = await ctx.db.get(a.visitId);
      if (!visit || visit.salesId !== u.userId) throw new Error("Kunjungan tidak ditemukan.");
      if (visit.status !== "ongoing") throw new Error("Kunjungan ini sudah ditutup di server.");
      store = await ctx.db.get(visit.storeId);
    } else {
      jadwal = a.scheduleId ? await ctx.db.get(a.scheduleId) : null;
      if (!jadwal) throw new Error("Jadwal tidak ditemukan.");
      if (jadwal.salesId && jadwal.salesId !== u.userId) throw new Error("Jadwal ini bukan milikmu.");
      store = jadwal.storeId ? await ctx.db.get(jadwal.storeId) : null;
      if (!store) throw new Error("Toko pada jadwal ini belum terhubung.");
      if (jadwal.status === "CANCELLED") peringatan.push("jadwal sudah dibatalkan");
    }
    const checkinAt: number = visit?.checkinAt ?? a.checkinAt;
    const durasi = a.checkoutAt - checkinAt;
    if (durasi < 0 || a.checkoutAt > now + 600_000 || now - checkinAt > 7 * 86400000) peringatan.push("jam HP perlu dicek");
    if (a.hasil.metWith !== "toko_tutup" && durasi < 300_000) peringatan.push("durasi di bawah 5 menit");
    if (store?.lat != null && store?.lng != null) {
      const titik = visit ? [[a.checkoutLat, a.checkoutLng]] : [[a.checkinLat, a.checkinLng]];
      const m = Math.round(jarak(titik[0][0], titik[0][1], store.lat, store.lng));
      if (m > RADIUS_M) peringatan.push(`lokasi ${m} m dari toko`);
    }
    if (!visit) {
      const bulan = hariWIB(checkinAt).slice(0, 7);
      const awal = Date.parse(bulan + "-01T00:00:00+07:00");
      const lain: any[] = await ctx.db.query("visits")
        .withIndex("by_store_checkin", (q: any) => q.eq("storeId", store._id).gte("checkinAt", awal)).collect();
      if (!jadwal.isRevisit && lain.some((x) => x.status === "done" && hariWIB(x.checkinAt).startsWith(bulan) && x.metWith !== "toko_tutup"))
        peringatan.push("toko sudah dikunjungi bulan ini");
    }

    const h = a.hasil;
    const cek = peringatan.join(", ");
    const isi = {
      ...h, paid: h.noDebt ? true : h.paid,
      notes: [h.notes, cek ? `[OFFLINE, perlu dicek: ${cek}]` : ""].filter(Boolean).join(" ") || undefined,
      status: "done" as const, workflowStatus: "INPG" as const,
      checkoutAt: a.checkoutAt, checkoutLat: a.checkoutLat, checkoutLng: a.checkoutLng,
      durationMin: Math.max(0, Math.round(durasi / 60000)),
      isMock: visit?.isMock === true || a.mock, updatedAt: now,
      offline: { clientId: a.clientId, syncedAt: now, peringatan: cek || undefined },
    };
    let visitId: any = visit?._id;
    if (visit) await ctx.db.patch(visit._id, isi as any);
    else visitId = await ctx.db.insert("visits", {
      ...isi, salesId: u.userId, storeId: store._id, area: store.area, source: "jadwal",
      checkinAt, checkinLat: a.checkinLat, checkinLng: a.checkinLng,
    } as any);

    if (jadwal) await ctx.db.patch(jadwal._id, { status: "DONE", visitId, updatedAt: now });
    else await syncJadwalRow(ctx, { _id: visitId, storeId: store._id, checkinAt }, "DONE");

    await logAudit(ctx, {
      actorId: u.userId, action: "visit.finish", entityType: "visit", entityId: String(visitId),
      summary: `Kunjungan offline ${store.name} (${tglTeks(hariWIB(checkinAt))}) terkirim`,
    });
    return { visitId };
  },
});
