// Status "terakhir sinkron" tiap data untuk menu Sinkronisasi Data (khusus supervisor).
// Semua sinkron dijalankan MANUAL dari menu itu — jangan dipasang di cron / saat layar dibuka.
import { query } from "./_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";

export const status = query({
  args: {},
  handler: async (ctx) => {
    const id = await getAuthUserId(ctx);
    const me: any = id && (await ctx.db.get(id));
    if (!me || me.role !== "supervisor") return null;

    const piutang: any = await ctx.db.query("piutang_sync_runs")
      .withIndex("by_role_requested", (q) => q.eq("requestedByRole", "supervisor"))
      .order("desc").first();
    const jadwal: any = await ctx.db.query("visit_schedule_sync_runs")
      .withIndex("by_requested").order("desc").first();
    const piutangAll = await ctx.db.query("piutang_all_meta").first();
    const fuDap = await ctx.db.query("fu_dap_meta").first();
    const peta = await ctx.db.query("peta_meta").first();
    const produk = await ctx.db.query("produk_meta").collect();
    // Orderan tidak punya catatan "run": pakai waktu tugas terbaru yang terbentuk.
    const orderan: any = await ctx.db.query("order_followups").order("desc").first();

    const run = (r: any) => ({ at: (r?.finishedAt ?? r?.requestedAt ?? null) as number | null, failed: r?.status === "failed" });
    const at = (n?: number | null) => ({ at: n ?? null, failed: false });
    return {
      piutang: run(piutang),
      orderan: at(orderan?.createdAt),
      piutangAll: at(piutangAll?.syncedAt),
      jadwal: run(jadwal),
      fuDap: at(fuDap?.syncedAt),
      produk: at(produk.length ? Math.max(...produk.map((m) => m.syncedAt)) : null),
      peta: at(peta?.syncedAt),
    };
  },
});
