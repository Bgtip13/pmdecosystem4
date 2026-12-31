// Keterangan hasil tiap sinkron manual, disimpan sebagai riwayat.
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";

const JENIS = ["piutang", "orderan", "piutangAll", "jadwal", "fuDap", "produk", "peta"];

async function supervisor(ctx: any): Promise<any> {
  const id = await getAuthUserId(ctx);
  const me: any = id ? await ctx.db.get(id) : null;
  return me?.role === "supervisor" ? me : null;
}

export const catat = mutation({
  args: { jenis: v.string(), pesan: v.string(), gagal: v.boolean() },
  handler: async (ctx, a) => {
    const me = await supervisor(ctx);
    if (!me || !JENIS.includes(a.jenis)) return;
    await ctx.db.insert("sinkron_log", { ...a, pesan: a.pesan.slice(0, 1000), oleh: me.name ?? "Supervisor", at: Date.now() });
    // Simpan 30 terakhir per jenis.
    const semua = await ctx.db.query("sinkron_log").withIndex("by_jenis", (q) => q.eq("jenis", a.jenis)).order("desc").take(50);
    for (const lama of semua.slice(30)) await ctx.db.delete(lama._id);
  },
});

export const riwayat = query({
  args: {},
  handler: async (ctx) => {
    if (!(await supervisor(ctx))) return {};
    const hasil: Record<string, { pesan: string; gagal: boolean; oleh: string; at: number }[]> = {};
    for (const jenis of JENIS) {
      hasil[jenis] = await ctx.db.query("sinkron_log").withIndex("by_jenis", (q) => q.eq("jenis", jenis)).order("desc").take(30);
    }
    return hasil;
  },
});
