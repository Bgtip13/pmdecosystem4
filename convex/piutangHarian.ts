// Daftar AR Follow-Up harian, disusun dari sinkron "Piutang Semua Area" hari ini.
import { internalMutation } from "./_generated/server";
import { USIA_MIN, hariWIB, iso, jadwalLostOrder } from "./lib/jadwalAR";

export const susun = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const day = new Date(now + 7 * 3600000).toISOString().slice(0, 10);

    // 1) Belum disetujui sampai ganti hari → otomatis CLSD.
    const antre = await ctx.db.query("piutang_tasks").withIndex("by_workflow", (q) => q.eq("workflowStatus", "INPG")).take(1000);
    for (const t of antre) {
      if (t.day < day) await ctx.db.patch(t._id, { status: "done", workflowStatus: "CLSD", reviewNote: "Otomatis CLSD (ganti hari)", reviewedAt: now, updatedAt: now });
    }
    if (hariWIB(now) === 0) return { inserted: 0, total: 0, deleted: 0 }; // Minggu libur

    const snapshot = await ctx.db.query("piutang_all").collect();
    // Daftar tetap kosong sampai piutang disinkron manual pada hari ini (WIB).
    const hariSinkron = (ms: number) => new Date(ms + 7 * 3600000).toISOString().slice(0, 10);
    if (!snapshot.some((r) => hariSinkron(r.syncedAt) === day)) return { inserted: 0, total: 0, deleted: 0 };

    // 2) Faktur yang masih dalam masa janji bayar (tanggal janji belum tiba).
    const kunci = (t: any) => `${t.storeName}|${t.faktur || t.tanggal || ""}`.toLowerCase();
    const janji = await ctx.db.query("piutang_tasks").withIndex("by_hasil", (q) => q.eq("hasil", "janji_bayar")).order("desc").take(4000);
    const terbaru = new Map<string, any>();
    for (const t of janji) if (t.workflowStatus !== "VOID" && !terbaru.has(kunci(t))) terbaru.set(kunci(t), t);

    const hitung = new Map<string, number>();
    for (const t of janji) if (t.workflowStatus !== "VOID" && t.day < day) hitung.set(kunci(t), (hitung.get(kunci(t)) ?? 0) + 1);

    const hariIni = await ctx.db.query("piutang_tasks").withIndex("by_day", (q) => q.eq("day", day)).collect();
    const sudah = new Map(hariIni.map((t) => [kunci(t), t]));
    const layak = new Set<string>();
    let inserted = 0, deleted = 0;

    // 3) Faktur berusia >= 8 hari.
    for (const r of snapshot) {
      const usia = r.usia ?? 0;
      if (usia < USIA_MIN || (r.piutang ?? 0) <= 0) continue;
      const k = kunci(r);
      if (iso(terbaru.get(k)?.promiseDate) > day) continue;
      layak.add(k);
      const libur = jadwalLostOrder(r.area);
      const data = {
        area: r.area, storeName: r.storeName, faktur: r.faktur, tanggal: r.tanggal, total: r.total,
        piutang: r.piutang, cicil: r.cicil, retur: r.retur, usia, janjiSebelumnya: hitung.get(k) ?? 0,
      };
      const batal = { status: "done" as const, workflowStatus: "VOID" as const, reviewNote: "Otomatis VOID: jadwal Lost Order", doneAt: now, reviewedAt: now };
      const lama = sudah.get(k);
      if (!lama) {
        const baru = { ...data, day, createdAt: now, ...(libur ? batal : { status: "pending" as const, workflowStatus: "OPEN" as const }) };
        await ctx.db.insert("piutang_tasks", baru);
        sudah.set(k, baru as any);
        inserted++;
      } else if (lama._id && lama.status === "pending" && lama.workflowStatus !== "INPG") {
        await ctx.db.patch(lama._id, { ...data, ...(libur ? batal : {}), updatedAt: now });
      }
    }

    // 4) Yang belum dikerjakan tetapi sudah tidak ada di data (lunas) dihapus.
    for (const t of hariIni) {
      if (t.status === "pending" && t.workflowStatus !== "INPG" && !layak.has(kunci(t))) { await ctx.db.delete(t._id); deleted++; }
    }
    return { inserted, total: layak.size, deleted };
  },
});
