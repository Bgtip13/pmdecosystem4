import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { dayKeyWIB, isValidDateKey, tanggalOf } from "./lib/jadwalRules";
import { logAudit } from "./lib/audit";
import { notifySupervisors, notifyUser } from "./lib/jadwalOps";

// ==========================================================================
// KUNJUNGAN ULANG — toko yang SUDAH dikunjungi / sudah ada di jadwal bulan ini
// boleh dikunjungi lagi di bulan yang sama, TAPI harus lewat persetujuan
// supervisor.
//
//   • Sales (field)  → mengajukan + mengetik alasan sendiri.
//   • Supervisor/owner → ACC (baris jadwal baru dibuat saat ACC), atau
//                        langsung menambah sendiri (tetap wajib alasan).
//
// Baris yang dibuat ditandai isAdHoc + isRevisit:
//   • isAdHoc   → sync sheet tidak pernah menyentuh / membatalkannya.
//   • isRevisit → boleh check-in walau toko sudah dikunjungi bulan ini
//                 (penjaga "1 toko 1x/bulan" dilewati untuk baris ini saja).
// ==========================================================================

const START_DATE_KEY = "2026-10-01";
const STATUS_V = v.union(v.literal("pending"), v.literal("approved"), v.literal("rejected"));

const nameKeyOf = (s: string) => (s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

function monthRangeMs(dateKey: string) {
  const [y, m] = dateKey.split("-").map(Number);
  return {
    start: Date.UTC(y, m - 1, 1) - 7 * 3600 * 1000,
    end: Date.UTC(y, m, 1) - 7 * 3600 * 1000,
  };
}

const isManager = (me: any) => me?.role === "supervisor" || me?.role === "owner";

async function meOrThrow(ctx: any) {
  const userId = await getAuthUserId(ctx);
  if (userId === null) throw new Error("Belum login.");
  const me: any = await ctx.db.get(userId);
  if (!me) throw new Error("Akun tidak ditemukan.");
  return me;
}

function cleanReason(reason?: string) {
  const r = (reason ?? "").trim();
  if (r.length < 3) throw new Error("Alasan wajib diisi (minimal 3 huruf) supaya supervisor paham.");
  if (r.length > 300) throw new Error("Alasan terlalu panjang (maksimal 300 huruf).");
  return r;
}

// Kunjungan ulang hanya masuk akal kalau toko memang sudah dikunjungi atau
// sudah terjadwal di bulan itu. Kalau belum, pakai "tambah toko" biasa.
async function ensureNeedsRevisit(ctx: any, store: any, dk: string) {
  const { start, end } = monthRangeMs(dk);
  const vs: any[] = await ctx.db.query("visits")
    .withIndex("by_store_checkin", (q: any) => q.eq("storeId", store._id).gte("checkinAt", start))
    .collect();
  const visited = vs.some((x) => x.status === "done" && x.checkinAt < end && (x.metWith ?? "") !== "toko_tutup");

  const storeKey = store.area + "||" + nameKeyOf(store.name);
  const rows: any[] = await ctx.db.query("visit_schedules")
    .withIndex("by_month_store_key", (q: any) => q.eq("monthKey", dk.slice(0, 7)).eq("storeKey", storeKey))
    .collect();
  const live = rows.filter((r) => r.status !== "CANCELLED");

  if (!visited && live.length === 0) {
    throw new Error("Toko ini belum dikunjungi atau dijadwalkan bulan ini — tambahkan seperti biasa, tidak perlu pengajuan.");
  }
  if (live.some((r) => r.dateKey === dk)) {
    throw new Error(`Toko ini sudah ada di jadwal tanggal ${tanggalOf(dk)}. Pilih tanggal lain.`);
  }
}

function checkStoreAndDate(store: any, dk: string, me: any) {
  if (!store) throw new Error("Toko tidak ditemukan.");
  if (store.status !== "active") throw new Error("Toko tidak aktif.");
  if (me.role === "field" && me.area && store.area !== me.area) {
    throw new Error("Toko ini di luar area kamu (" + store.area + ").");
  }
  if (!isValidDateKey(dk)) throw new Error("Tanggal tidak valid.");
  if (dk < START_DATE_KEY) throw new Error("Jadwal baru aktif mulai 1 Oktober.");
  if (dk < dayKeyWIB()) throw new Error("Tidak bisa memilih tanggal yang sudah lewat.");
}

async function ownerSalesOf(ctx: any, store: any, preferred?: any) {
  if (preferred) return preferred;
  const users: any[] = await ctx.db.query("users").collect();
  const c = users.filter((u) => u.role === "field" && u.area === store.area);
  return c.length === 1 ? c[0]._id : undefined;
}

async function insertRevisitRow(ctx: any, store: any, dk: string, salesId: any, reason: string) {
  const now = Date.now();
  return await ctx.db.insert("visit_schedules", {
    monthKey: dk.slice(0, 7),
    dateKey: dk,
    tanggal: tanggalOf(dk),
    area: store.area,
    storeKey: store.area + "||" + nameKeyOf(store.name),
    storeName: store.name,
    nameKey: nameKeyOf(store.name),
    salesId: salesId ?? undefined,
    storeId: store._id,
    status: "PLANNED",
    isAdHoc: true,
    isRevisit: true,
    catatan: `Kunjungan ulang — ${reason}`,
    createdAt: now,
  } as any);
}

// ===== SALES: AJUKAN =====
export const request = mutation({
  args: { storeId: v.id("stores"), dateKey: v.string(), reason: v.string() },
  handler: async (ctx, { storeId, dateKey, reason }) => {
    const me = await meOrThrow(ctx);
    if (me.role !== "field") {
      throw new Error("Pengajuan hanya untuk sales lapangan. Supervisor bisa langsung menambah kunjungan ulang.");
    }
    const alasan = cleanReason(reason);
    const store: any = await ctx.db.get(storeId);
    checkStoreAndDate(store, dateKey, me);
    await ensureNeedsRevisit(ctx, store, dateKey);

    const pending: any[] = await ctx.db.query("jadwal_ulang")
      .withIndex("by_store_status", (q: any) => q.eq("storeId", storeId).eq("status", "pending"))
      .collect();
    if (pending.some((p) => p.dateKey.slice(0, 7) === dateKey.slice(0, 7))) {
      throw new Error("Masih ada pengajuan kunjungan ulang untuk toko ini yang menunggu supervisor.");
    }

    const id = await ctx.db.insert("jadwal_ulang", {
      storeId,
      storeName: store.name,
      area: store.area,
      salesId: me._id,
      requestedBy: me._id,
      requestedByName: me.name ?? "Sales",
      dateKey,
      reason: alasan,
      status: "pending",
      createdAt: Date.now(),
    });

    await notifySupervisors(ctx, {
      fromUserId: me._id,
      fromName: me.name ?? "Sales",
      title: "Pengajuan kunjungan ulang",
      body: `${store.name} (${store.area}) → ${tanggalOf(dateKey)} — ${alasan}`,
      kind: "jadwal_ulang_request",
      link: `/spv-approval?tab=jadwal`,
    });

    await logAudit(ctx, {
      actorId: me._id,
      actorName: me.name ?? "Sales",
      actorRole: me.role,
      action: "jadwal.ulang.request",
      entityType: "jadwal_ulang",
      entityId: String(id),
      area: store.area,
      summary: `Ajukan kunjungan ulang ${store.name} (${store.area}) ${tanggalOf(dateKey)} — ${alasan}`,
    });

    return { ok: true, requestId: id };
  },
});

// ===== SALES: TARIK PENGAJUAN =====
export const withdraw = mutation({
  args: { requestId: v.id("jadwal_ulang") },
  handler: async (ctx, { requestId }) => {
    const me = await meOrThrow(ctx);
    const r: any = await ctx.db.get(requestId);
    if (!r) throw new Error("Pengajuan tidak ditemukan.");
    if (String(r.requestedBy) !== String(me._id) && !isManager(me)) throw new Error("Pengajuan ini bukan milikmu.");
    if (r.status !== "pending") throw new Error("Pengajuan ini sudah diproses.");
    await ctx.db.patch(requestId, { status: "rejected", reviewedAt: Date.now(), reviewNote: "Ditarik oleh pengaju", updatedAt: Date.now() });
    return { ok: true };
  },
});

// ===== SUPERVISOR/OWNER: SETUJUI / TOLAK =====
export const decide = mutation({
  args: {
    requestId: v.id("jadwal_ulang"),
    approve: v.boolean(),
    reviewNote: v.optional(v.string()),
  },
  handler: async (ctx, { requestId, approve, reviewNote }) => {
    const me = await meOrThrow(ctx);
    if (!isManager(me)) throw new Error("Hanya supervisor yang boleh menyetujui kunjungan ulang.");
    const r: any = await ctx.db.get(requestId);
    if (!r) throw new Error("Pengajuan tidak ditemukan.");
    if (r.status !== "pending") throw new Error("Pengajuan ini sudah diproses.");

    const now = Date.now();
    const catatan = (reviewNote ?? "").trim();
    let scheduleId: any = undefined;

    if (approve) {
      const store: any = await ctx.db.get(r.storeId);
      if (!store) throw new Error("Toko sudah tidak ada. Tolak saja pengajuannya.");
      if (store.status !== "active") throw new Error("Toko sudah tidak aktif. Tolak saja pengajuannya.");
      if (!isValidDateKey(r.dateKey) || r.dateKey < dayKeyWIB()) {
        throw new Error("Tanggal pengajuan sudah lewat. Tolak, lalu minta sales mengajukan ulang dengan tanggal baru.");
      }
      const storeKey = store.area + "||" + nameKeyOf(store.name);
      const rows: any[] = await ctx.db.query("visit_schedules")
        .withIndex("by_month_store_key", (q: any) => q.eq("monthKey", r.dateKey.slice(0, 7)).eq("storeKey", storeKey))
        .collect();
      if (rows.some((x) => x.status !== "CANCELLED" && x.dateKey === r.dateKey)) {
        throw new Error(`Toko ini sudah ada di jadwal ${tanggalOf(r.dateKey)}. Tolak saja pengajuannya.`);
      }
      const owner = await ownerSalesOf(ctx, store, r.salesId ?? r.requestedBy);
      scheduleId = await insertRevisitRow(ctx, store, r.dateKey, owner, r.reason);
    }

    await ctx.db.patch(requestId, {
      status: approve ? "approved" : "rejected",
      scheduleId,
      reviewedBy: me._id,
      reviewedByName: me.name ?? "Supervisor",
      reviewedAt: now,
      reviewNote: catatan || undefined,
      updatedAt: now,
    });

    await notifyUser(ctx, {
      toUserId: r.requestedBy,
      fromUserId: me._id,
      fromName: me.name ?? "Supervisor",
      title: approve ? "Kunjungan ulang disetujui" : "Kunjungan ulang ditolak",
      body:
        `${r.storeName}: ${tanggalOf(r.dateKey)} — ` +
        (approve ? "disetujui, sudah masuk jadwal" : "ditolak") +
        (catatan ? ` (${catatan})` : ""),
      kind: approve ? "jadwal_ulang_approved" : "jadwal_ulang_rejected",
      link: approve && scheduleId ? `/jadwal/${scheduleId}?dk=${r.dateKey}` : `/jadwal`,
    });

    await logAudit(ctx, {
      actorId: me._id,
      actorName: me.name ?? "Supervisor",
      actorRole: me.role ?? "supervisor",
      action: approve ? "jadwal.ulang.approve" : "jadwal.ulang.reject",
      entityType: "jadwal_ulang",
      entityId: String(requestId),
      area: r.area,
      summary:
        `${approve ? "Setujui" : "Tolak"} kunjungan ulang ${r.storeName} (${r.area}) ` +
        `${tanggalOf(r.dateKey)} oleh ${r.requestedByName}` + (catatan ? ` — ${catatan}` : ""),
    });

    return { ok: true, status: approve ? "approved" : "rejected", scheduleId: scheduleId ?? null };
  },
});

// ===== SUPERVISOR/OWNER: TAMBAH LANGSUNG (tanpa pengajuan, tetap wajib alasan) =====
export const addDirect = mutation({
  args: {
    storeId: v.id("stores"),
    dateKey: v.string(),
    reason: v.string(),
    salesId: v.optional(v.id("users")),
  },
  handler: async (ctx, { storeId, dateKey, reason, salesId }) => {
    const me = await meOrThrow(ctx);
    if (!isManager(me)) throw new Error("Sales harus mengajukan ke supervisor.");
    const alasan = cleanReason(reason);
    const store: any = await ctx.db.get(storeId);
    checkStoreAndDate(store, dateKey, me);
    await ensureNeedsRevisit(ctx, store, dateKey);

    const owner = await ownerSalesOf(ctx, store, salesId);
    const scheduleId = await insertRevisitRow(ctx, store, dateKey, owner, alasan);

    if (owner && String(owner) !== String(me._id)) {
      await notifyUser(ctx, {
        toUserId: owner,
        fromUserId: me._id,
        fromName: me.name ?? "Supervisor",
        title: "Kunjungan ulang ditambahkan",
        body: `${store.name} (${store.area}) ditambahkan ke ${tanggalOf(dateKey)} — ${alasan}`,
        kind: "jadwal_added",
        link: `/jadwal/${scheduleId}?dk=${dateKey}`,
      });
    }

    await logAudit(ctx, {
      actorId: me._id,
      actorName: me.name ?? "Supervisor",
      actorRole: me.role,
      action: "jadwal.ulang.add_direct",
      entityType: "visit_schedule",
      entityId: String(scheduleId),
      area: store.area,
      summary: `Tambah kunjungan ulang ${store.name} (${store.area}) ${tanggalOf(dateKey)} — ${alasan}`,
    });

    return { ok: true, scheduleId, dateKey };
  },
});

// ===== DAFTAR =====
// Supervisor/owner melihat semua; sales hanya pengajuannya sendiri.
export const list = query({
  args: { status: v.optional(STATUS_V), limit: v.optional(v.number()) },
  handler: async (ctx, { status, limit }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return [];
    const me: any = await ctx.db.get(userId);
    if (!me) return [];
    const take = Math.min(limit ?? 60, 120);

    let rows: any[];
    if (isManager(me)) {
      rows = status
        ? await ctx.db.query("jadwal_ulang").withIndex("by_status_created", (q: any) => q.eq("status", status)).order("desc").take(take)
        : await ctx.db.query("jadwal_ulang").order("desc").take(take);
    } else {
      rows = await ctx.db.query("jadwal_ulang")
        .withIndex("by_requested_created", (q: any) => q.eq("requestedBy", userId))
        .order("desc")
        .take(take);
      if (status) rows = rows.filter((r) => r.status === status);
    }

    return rows.map((r) => ({
      _id: r._id,
      kind: "revisit" as const,
      status: r.status,
      area: r.area,
      storeId: r.storeId,
      storeName: r.storeName,
      dateKey: r.dateKey,
      reason: r.reason ?? "",
      requestedBy: r.requestedBy,
      requestedByName: r.requestedByName ?? "-",
      createdAt: r.createdAt,
      reviewedAt: r.reviewedAt ?? null,
      reviewedByName: r.reviewedByName ?? null,
      reviewNote: r.reviewNote ?? null,
      scheduleId: r.scheduleId ?? null,
    }));
  },
});
