import { v } from "convex/values";
import { action, internalAction, internalMutation, internalQuery, query } from "./_generated/server";
import { internal } from "./_generated/api";
import { getAuthUserId } from "@convex-dev/auth/server";

declare const process: { env: Record<string, string | undefined> };

const PROMPT = 'Analisis foto produk di toko ini. Sebutkan semua brand dan nama/jenis produk yang terlihat. Balas HANYA dalam format JSON array: [{"brand": "...", "produk": "..."}]';

// string = alasan gagal; null lama = gagal sementara (kuota / timeout / belum dikonfigurasi): dicoba lagi nanti.
async function tanyaGemini(foto: string): Promise<{ brand: string; produk: string }[] | string> {
  const key = process.env.GEMINI_API_KEY, model = process.env.GEMINI_MODEL;
  if (!key || !model) return "GEMINI_API_KEY / GEMINI_MODEL belum diisi di Convex";
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ parts: [{ text: PROMPT }, { inline_data: { mime_type: "image/jpeg", data: foto } }] }],
        generationConfig: { responseMimeType: "application/json" },
      }),
    });
    if (!r.ok) return `Gemini ${r.status}: ${((await r.json().catch(() => null)) as any)?.error?.message?.slice(0, 120) ?? ""}`;
    const j: any = await r.json();
    const hasil = JSON.parse(j.candidates[0].content.parts[0].text);
    return Array.isArray(hasil) ? hasil.slice(0, 30).map((x) => ({ brand: String(x.brand ?? ""), produk: String(x.produk ?? "") })) : "Jawaban AI tidak terbaca";
  } catch (e: any) {
    return String(e?.message ?? e).slice(0, 120);
  }
}

export const analisis = action({
  args: { foto: v.string() },
  handler: async (ctx, { foto }) => {
    if (!(await getAuthUserId(ctx))) throw new Error("Harus login.");
    return tanyaGemini(foto);
  },
});

// Susulan setelah check-out, dari foto yang sudah terunggah.
export const susulan = internalAction({
  args: { visitId: v.id("visits"), coba: v.number() },
  handler: async (ctx, { visitId, coba }) => {
    const ids: string[] = await ctx.runQuery(internal.brandAi.fotoKunjungan, { visitId });
    const semua: { brand: string; produk: string }[] = [];
    for (const id of ids) {
      const blob = await ctx.storage.get(id as any);
      if (!blob) continue;
      const b = new Uint8Array(await blob.arrayBuffer());
      let teks = "";
      for (let i = 0; i < b.length; i += 8192) teks += String.fromCharCode(...b.subarray(i, i + 8192));
      const hasil = await tanyaGemini(btoa(teks));
      if (typeof hasil === "string") {
        if (coba < 5) await ctx.scheduler.runAfter(coba * 10 * 60000, internal.brandAi.susulan, { visitId, coba: coba + 1 });
        return;
      }
      semua.push(...hasil);
    }
    await ctx.runMutation(internal.brandAi.simpan, { visitId, brands: semua });
  },
});

export const fotoKunjungan = internalQuery({
  args: { visitId: v.id("visits") },
  handler: async (ctx, { visitId }) => (await ctx.db.get(visitId))?.photoStock ?? [],
});
export const simpan = internalMutation({
  args: { visitId: v.id("visits"), brands: v.array(v.object({ brand: v.string(), produk: v.string() })) },
  handler: async (ctx, { visitId, brands }) => { await ctx.db.patch(visitId, { photoBrands: brands }); },
});

export const infoTambahan = query({
  args: { visitId: v.id("visits") },
  handler: async (ctx, { visitId }) => {
    const userId = await getAuthUserId(ctx);
    const k = userId ? await ctx.db.get(visitId) : null;
    if (!userId || !k) return null;
    const saya: any = await ctx.db.get(userId);
    if (saya?.role === "field" && k.salesId !== userId) return null;
    return {
      alasan: k.noPayReason, brands: k.photoBrands ?? [],
      bukti: k.photoProof ? await ctx.storage.getUrl(k.photoProof as any) : null,
    };
  },
});
