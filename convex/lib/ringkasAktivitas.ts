// Ringkasan harian audit_events (WIB). audit_events tetap sumber utama.
const OFFSET = 7 * 3600 * 1000;
export const HARI = 86400000;
export const hariWIB = (ms: number) => new Date(ms + OFFSET).toISOString().slice(0, 10);
export const awalHari = (day: string) => Date.parse(day + "T00:00:00+07:00");

export type Ringkas = {
  total: number;
  aksi: { a: string; n: number }[];
  aktor: { k: string; name: string; role: string | null; count: number; last: number }[];
};
export const kosong = (): Ringkas => ({ total: 0, aksi: [], aktor: [] });

export function gabung(t: Ringkas, s: Ringkas) {
  t.total += s.total;
  for (const x of s.aksi) {
    const y = t.aksi.find((i) => i.a === x.a);
    if (y) y.n += x.n; else t.aksi.push({ ...x });
  }
  for (const x of s.aktor) {
    const y = t.aktor.find((i) => i.k === x.k);
    if (!y) t.aktor.push({ ...x });
    else {
      y.count += x.count;
      if (x.last >= y.last) { y.last = x.last; y.name = x.name; y.role = x.role; }
    }
  }
}
export const dariEvent = (r: any): Ringkas => ({
  total: 1,
  aksi: [{ a: r.action, n: 1 }],
  aktor: [{ k: String(r.actorId ?? r.actorName), name: r.actorName, role: r.actorRole ?? null, count: 1, last: r.createdAt }],
});

export const ambilHari = (ctx: any, day: string) =>
  ctx.db.query("audit_harian").withIndex("by_day", (q: any) => q.eq("day", day)).unique();

export const eventAntara = (ctx: any, dari: number, sampai: number) =>
  ctx.db.query("audit_events").withIndex("by_created", (q: any) => q.gte("createdAt", dari).lt("createdAt", sampai));

// Hitung satu hari yang SUDAH LEWAT dari sumber (idempoten, tanpa batas diam-diam).
export async function bangunHari(ctx: any, day: string, paksa = false) {
  if (day >= hariWIB(Date.now())) return;
  const ada = await ambilHari(ctx, day);
  if (ada && !paksa) return;
  const r = kosong();
  for (const e of await eventAntara(ctx, awalHari(day), awalHari(day) + HARI).collect()) gabung(r, dariEvent(e));
  if (ada) await ctx.db.replace(ada._id, { day, ...r });
  else if (r.total) await ctx.db.insert("audit_harian", { day, ...r });
}
