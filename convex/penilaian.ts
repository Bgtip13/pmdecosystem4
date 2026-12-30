import { tglTeks } from "./lib/tgl";
import { action, internalAction, internalMutation, internalQuery } from "./_generated/server";
import { v } from "convex/values";
import { loadJadwalAct, orderInfoOf } from "./lib/fuTokoAct";
import { api, internal } from "./_generated/api";
import { isOwnerLike } from "./lib/roles";


// ============================================================================
// PENILAIAN BULANAN SALES (supervisor & owner)
//
// Dua kategori terpisah:
//   1. Sales Field     → kunjungan harian (target mengikuti event supervisor),
//                        absensi, toko tembus order, kelengkapan keterangan,
//                        omset bulanan & mingguan.
//   2. Telemarketing   → FU Toko, SPK penagihan (muncul lagi = belum tertagih),
//                        SPK orderan, omset bulanan & mingguan.
//
// Omset diambil langsung dari sheet PCP (bulanan & mingguan) yang juga dipakai
// halaman Laporan, lalu dicocokkan per nama sales. Kalau sheet tidak bisa
// ditarik, komponen omset dilewati (bobot dinormalisasi ulang), bukan dianggap 0.
//
// Bulan yang sudah lewat TIDAK lagi memakai sheet PCP berjalan (isinya sudah milik bulan
// lain). Omsetnya dibaca dari tab ARSIP OMSET (kolom BULAN = \"YYYY-MM\"), yang memuat omset
// bulanan & mingguan per sales untuk bulan-bulan yang telah lalu.
// ============================================================================

const MIN_KUNJUNGAN = 7;        // target bawaan toko / hari (Senin–Sabtu); Minggu libur
// Target hari tertentu bisa diganti supervisor lewat event (tabel visit_events).
const ON_TRACK_MIN = 70;        // skor minimal untuk "ON TRACK"

const PCP_BULANAN_URL =
  "https://docs.google.com/spreadsheets/d/e/2PACX-1vSGlsTx4NinTEqLvG3W7BjDBmlSKY3WqDpUVGxHR4-o5QCaOFrljy92iXGx8sV5tIkPTRy5KeRlGnS4/pub?gid=137493638&single=true&output=csv";
const PCP_MINGGUAN_URL =
  "https://docs.google.com/spreadsheets/d/e/2PACX-1vSGlsTx4NinTEqLvG3W7BjDBmlSKY3WqDpUVGxHR4-o5QCaOFrljy92iXGx8sV5tIkPTRy5KeRlGnS4/pub?gid=389169579&single=true&output=csv";

// Tab ARSIP OMSET: satu baris per sales per bulan (kolom BULAN = \"YYYY-MM\").
const PCP_ARSIP_URL =
  "https://docs.google.com/spreadsheets/d/e/2PACX-1vSGlsTx4NinTEqLvG3W7BjDBmlSKY3WqDpUVGxHR4-o5QCaOFrljy92iXGx8sV5tIkPTRy5KeRlGnS4/pub?gid=965920826&single=true&output=csv";

function dayKeyWIB(now = Date.now()) {
  return new Date(now + 7 * 3600 * 1000).toISOString().slice(0, 10);
}

function monthRangeWib(key: string) {
  const [y, m] = key.split("-").map((x) => parseInt(x, 10));
  const start = Date.parse(`${key}-01T00:00:00+07:00`);
  const nextMonth = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
  const end = Date.parse(`${nextMonth}T00:00:00+07:00`) - 1;
  return { start, end };
}

// 0 = Minggu, 6 = Sabtu
function weekdayOf(day: string) {
  return new Date(`${day}T00:00:00Z`).getUTCDay();
}

// Hanya hari yang sudah lewat (sampai hari ini) yang dinilai.
function monthDayKeys(monthKey: string, upto: string) {
  const [y, m] = monthKey.split("-").map((x) => parseInt(x, 10));
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const out: string[] = [];
  for (let d = 1; d <= lastDay; d++) {
    const key = `${monthKey}-${String(d).padStart(2, "0")}`;
    if (key > upto) break;
    out.push(key);
  }
  return out;
}

// Target kunjungan satu sales pada satu hari. Event yang berlaku (area kosong = semua
// area, atau sama dengan area sales) mengganti target bawaan; bila ada beberapa event,
// dipakai target terkecil. Tanpa event: 7 toko, Minggu 0.
function targetHari(day: string, area: string, events: any[] | undefined) {
  const berlaku = (events ?? []).filter((e) => !e.area || e.area === area);
  if (berlaku.length > 0) {
    return {
      target: Math.min(...berlaku.map((e) => Number(e.target ?? 0))),
      event: true,
      judul: berlaku.map((e) => String(e.title ?? "")).join(", "),
    };
  }
  return { target: weekdayOf(day) === 0 ? 0 : MIN_KUNJUNGAN, event: false, judul: "" };
}

const normName = (s: any) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

// ===== PARSER CSV (tanpa dependency) =====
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

function toInt(s?: string): number | null {
  if (!s) return null;
  const n = parseInt(String(s).replace(/[^\d]/g, ""), 10);
  return isNaN(n) ? null : n;
}

function toPct(s?: string): number | null {
  if (!s) return null;
  const n = parseFloat(String(s).replace("%", "").replace(/\./g, "").replace(",", "."));
  return isNaN(n) ? null : n;
}

// ===== OMSET (sheet PCP) =====
async function fetchPcpBulanan(): Promise<any[] | null> {
  try {
    const res = await fetch(PCP_BULANAN_URL);
    if (!res.ok) return null;
    const grid = parseCsv(await res.text());
    if (grid.length < 2) return null;
    return grid.slice(1).map((c) => ({
      sdm: c[3]?.trim() ?? "",
      area: c[2]?.trim() ?? "",
      jabatan: c[1]?.trim() ?? "",
      tgt: toInt(c[11]),
      act: toInt(c[12]),
      pcpPct: toPct(c[13]),
    }));
  } catch {
    return null;
  }
}

async function fetchPcpMingguan(): Promise<any[] | null> {
  try {
    const res = await fetch(PCP_MINGGUAN_URL);
    if (!res.ok) return null;
    const grid = parseCsv(await res.text());
    if (grid.length < 2) return null;
    const header = grid[0];
    const weekLabels: string[] = [];
    for (let i = 5; i + 1 < header.length && weekLabels.length < 5; i += 2) {
      const raw = (header[i] || "").replace(/\bACT\b/i, "").trim();
      const mm = raw.match(/m\s*([1-5])/i);
      weekLabels.push(mm ? `M${mm[1]}` : raw || `M${weekLabels.length + 1}`);
    }
    if (weekLabels.length === 0) for (let i = 1; i <= 5; i++) weekLabels.push(`M${i}`);

    return grid.slice(1).map((c) => {
      const weeks: any[] = [];
      for (let wi = 0; wi < weekLabels.length; wi++) {
        const i = 5 + wi * 2;
        weeks.push({ m: weekLabels[wi], act: toInt(c[i]), pct: toPct(c[i + 1]) });
      }
      return { sdm: c[3]?.trim() ?? "", area: c[2]?.trim() ?? "", tgtMgg: toInt(c[4]), weeks };
    });
  } catch {
    return null;
  }
}

// ===== OMSET BULAN LALU (tab ARSIP OMSET) =====
// Kolom dicari lewat NAMA HEADER (bukan nomor kolom) supaya tetap benar bila kolom bergeser.
// Mengembalikan null bila tab tidak bisa ditarik ATAU bulan itu belum ada di tab arsip
// (→ omset dilewati, bukan dianggap 0).
function normBulan(raw: string): string {
  const m = String(raw ?? "").trim().match(/^(\d{4})-(\d{1,2})/);
  return m ? `${m[1]}-${m[2].padStart(2, "0")}` : "";
}

async function fetchPcpArsip(monthKey: string): Promise<{ bulanan: any[]; mingguan: any[] } | null> {
  try {
    const res = await fetch(PCP_ARSIP_URL);
    if (!res.ok) return null;
    const grid = parseCsv(await res.text());
    if (grid.length < 2) return null;
    const header = grid[0].map((h) => String(h ?? "").trim().toUpperCase());
    const col = (name: string) => header.indexOf(name);
    const iBulan = col("BULAN"), iArea = col("AREA"), iSdm = col("NAMA SDM");
    const iTgt = col("TGT"), iAct = col("ACT"), iPcp = col("PCP %"), iTgtMgg = col("TGT/MGG");
    if (iBulan < 0 || iSdm < 0 || iTgt < 0 || iAct < 0) return null;

    const rows = grid.slice(1).filter((c) => normBulan(c[iBulan]) === monthKey);
    if (rows.length === 0) return null;

    const bulanan = rows.map((c) => ({
      sdm: c[iSdm]?.trim() ?? "",
      area: iArea >= 0 ? (c[iArea]?.trim() ?? "") : "",
      tgt: toInt(c[iTgt]),
      act: toInt(c[iAct]),
      pcpPct: iPcp >= 0 ? toPct(c[iPcp]) : null,
    }));
    const mingguan = rows.map((c) => {
      const weeks: any[] = [];
      for (let w = 1; w <= 5; w++) {
        const ia = col(`ACT M${w}`), ip = col(`M${w}%`);
        if (ia < 0) continue;
        weeks.push({ m: `M${w}`, act: toInt(c[ia]), pct: ip >= 0 ? toPct(c[ip]) : null });
      }
      return {
        sdm: c[iSdm]?.trim() ?? "",
        area: iArea >= 0 ? (c[iArea]?.trim() ?? "") : "",
        tgtMgg: iTgtMgg >= 0 ? toInt(c[iTgtMgg]) : null,
        weeks,
      };
    });
    return { bulanan, mingguan };
  } catch {
    return null;
  }
}

// Sheet PCP menulis satu sel untuk dua orang, mis. "ADELIA | SURYA".
// Cocokkan nama utuh dulu, lalu per kata.
function findSdm(rows: any[] | null, name: string) {
  const nk = normName(name);
  if (!nk || !rows) return null;
  const exact = rows.find((r) => normName(r.sdm) === nk);
  if (exact) return exact;
  return (
    rows.find((r) =>
      String(r.sdm ?? "")
        .split(/[^A-Za-z0-9]+/)
        .some((t) => normName(t) === nk)
    ) ?? null
  );
}

function rupiahShort(n: number | null) {
  if (n == null) return "-";
  if (Math.abs(n) >= 1_000_000_000) return `Rp${(n / 1_000_000_000).toFixed(1).replace(".", ",")} M`;
  if (Math.abs(n) >= 1_000_000) return `Rp${(n / 1_000_000).toFixed(1).replace(".", ",")} jt`;
  return `Rp${n.toLocaleString("id-ID")}`;
}

function omsetOf(name: string, area: string, bulanan: any[] | null, mingguan: any[] | null) {
  const b = findSdm(bulanan, name);
  const m = findSdm(mingguan, name);

  let bulanPct: number | null = null;
  if (b) {
    if (b.pcpPct != null) bulanPct = Math.round(b.pcpPct);
    else if (b.tgt && b.act != null) bulanPct = Math.round((b.act / b.tgt) * 100);
  }

  // Rata-rata mingguan: seluruh minggu yang sudah ada ACT-nya.
  const weeks = ((m?.weeks ?? []) as any[]).filter((w) => w.act != null);
  const mingguAct = weeks.length
    ? Math.round(weeks.reduce((a, w) => a + Number(w.act ?? 0), 0) / weeks.length)
    : null;

  // Target mingguan = kolom E (TGT/MGG) pada tab PCP Mingguan, sesuai nama sales.
  const targetMinggu: number | null = m?.tgtMgg ?? null;

  let mingguPct: number | null = null;
  if (mingguAct != null && targetMinggu) {
    mingguPct = Math.round((mingguAct / targetMinggu) * 100);
  }

  return {
    area,
    omsetBulan: b?.act ?? null,
    omsetBulanTarget: b?.tgt ?? null,
    omsetBulanPct: bulanPct,
    omsetMingguAct: mingguAct,
    omsetMingguTarget: targetMinggu,
    omsetMingguPct: mingguPct,
    omsetMingguCount: weeks.length,
    omsetMingguLabel: weeks.length ? `rata-rata ${weeks.map((w) => w.m).join("/")}` : null,
    omsetMingguWeeks: ((m?.weeks ?? []) as any[]).map((w) => ({
      label: w.m,
      act: w.act ?? null,
      pct: w.pct ?? null,
    })),
    omsetRingkas: `${rupiahShort(mingguAct)} / minggu`,
  };
}

// Skor 0..100 dari komponen berbobot. Komponen yang datanya tidak ada
// (mis. sheet omset gagal ditarik) dilewati dan bobotnya dinormalisasi ulang.
function hitungSkor(parts: { label: string; pct: number | null; bobot: number }[]) {
  let sum = 0;
  let wsum = 0;
  const komponen: { label: string; pct: number | null; bobot: number }[] = [];
  for (const p of parts) {
    komponen.push(p);
    if (p.pct == null) continue;
    const val = Math.max(0, Math.min(100, p.pct));
    sum += val * p.bobot;
    wsum += p.bobot;
  }
  const skor = wsum === 0 ? 0 : Math.round(sum / wsum);
  return { skor, status: skor >= ON_TRACK_MIN ? "ON TRACK" : "PERLU PERHATIAN", komponen };
}

// ===== DATA MENTAH (tanpa jaringan, bisa dipakai internal) =====
export const raw = internalQuery({
  args: { monthKey: v.string() },
  handler: async (ctx, { monthKey }) => {
    const { start, end } = monthRangeWib(monthKey);
    const today = dayKeyWIB();
    const days = monthDayKeys(monthKey, today);

    // ===== KEADAAN "PER AKHIR BULAN" untuk bulan yang sudah lewat =====
    // Tugas yang baru disetujui/diisi/di-VOID SESUDAH akhir bulan dikembalikan ke keadaannya
    // saat itu, supaya rapor bulan lalu tidak berubah karena pekerjaan bulan berikutnya.
    const cutoff: number | null = monthKey < today.slice(0, 7) ? end : null;
    const asOf = (r: any): any | null => {
      if (cutoff == null) return r;
      const wf = (r.workflowStatus ?? "OPEN") as string;
      const doneAt = r.doneAt ?? null;
      const doneBefore = doneAt != null && doneAt <= cutoff && r.hasil != null;
      const buka = (x: any) => ({ ...x, workflowStatus: "OPEN", hasil: undefined, doneAt: undefined });
      if (wf === "VOID") {
        if ((r.reviewedAt ?? 0) <= cutoff) return null;               // di-VOID sebelum akhir bulan → tidak dinilai
        return doneBefore ? { ...r, workflowStatus: "INPG" } : buka(r); // VOID sesudahnya → keadaan sebelum VOID
      }
      if (wf === "CLSD" && (r.reviewedAt ?? 0) > cutoff) {
        return doneBefore ? { ...r, workflowStatus: "INPG" } : buka(r);
      }
      if (wf !== "CLSD" && doneAt != null && doneAt > cutoff) return buka(r);
      return r;
    };

    // Event target kunjungan bulan ini (dibuat supervisor).
    const evRows: any[] = await ctx.db
      .query("visit_events")
      .withIndex("by_day", (q) => q.gte("day", `${monthKey}-01`).lte("day", `${monthKey}-31`))
      .collect();
    const eventsByDay = new Map<string, any[]>();
    for (const e of evRows) {
      if (!eventsByDay.has(e.day)) eventsByDay.set(e.day, []);
      eventsByDay.get(e.day)!.push(e);
    }

    const allUsers: any[] = await ctx.db.query("users").collect();
    const fieldUsers = allUsers.filter((u) => u.role === "field");
    const teleUsers = allUsers.filter((u) => u.role === "telemarketing");

    // ---------- SALES FIELD ----------
    const field: any[] = [];
    for (const u of fieldUsers) {
      const visits: any[] = await ctx.db
        .query("visits")
        .withIndex("by_sales_checkin", (q) => q.eq("salesId", u._id).gte("checkinAt", start).lte("checkinAt", end))
        .collect();
      const done = visits.filter((x) => x.status === "done");

      const leaves: any[] = await ctx.db
        .query("sales_leaves")
        .withIndex("by_user_day", (q) =>
          q.eq("salesId", u._id).gte("day", `${monthKey}-01`).lte("day", `${monthKey}-31`)
        )
        .collect();
      const leaveSet = new Set(leaves.map((l) => l.day));

      const perDay = new Map<string, number>();
      for (const x of done) {
        const k = dayKeyWIB(x.checkinAt ?? 0);
        perDay.set(k, (perDay.get(k) ?? 0) + 1);
      }

      // Hari hadir = ada check-in kunjungan pada hari itu (status apa pun).
      const hadirSet = new Set(visits.map((x) => dayKeyWIB(x.checkinAt ?? 0)));

      let hariWajib = 0;
      let hariMemenuhi = 0;
      let hariHadir = 0;
      let hariLibur = 0;
      const eventHari: { day: string; target: number; judul: string; kunjungan: number }[] = [];
      for (const d of days) {
        if (leaveSet.has(d)) { hariLibur++; continue; } // izin/cuti = tidak kunjungan, tidak dihitung
        const t = targetHari(d, String(u.area ?? ""), eventsByDay.get(d));
        if (t.event) eventHari.push({ day: d, target: t.target, judul: t.judul, kunjungan: perDay.get(d) ?? 0 });
        if (t.target <= 0) continue; // Minggu bawaan / event target 0: tidak ada kewajiban
        hariWajib++;
        if ((perDay.get(d) ?? 0) >= t.target) hariMemenuhi++;
        if (hadirSet.has(d)) hariHadir++;
      }

      const orderCount = done.filter((x) => x.ordered === true).length;
      const filled = (x: any) => String(x ?? "").trim().length > 0;
      const ketCatatan = done.filter((x) => filled(x.notes)).length;
      const ketTren = done.filter((x) => filled(x.productTrend)).length;
      const ketCari = done.filter((x) => filled(x.productSearched)).length;
      const ketLengkap = done.filter((x) => filled(x.notes) && filled(x.productTrend) && filled(x.productSearched)).length;

      field.push({
        id: u._id,
        name: u.name ?? "",
        area: u.area ?? "",
        kunjungan: done.length,
        hariWajib,
        hariMemenuhi,
        hariHadir,
        hariLibur,
        hariEvent: eventHari.length,
        eventHari,
        targetHarian: MIN_KUNJUNGAN,
        // Tidak ada hari wajib (mis. sebulan penuh izin) → komponen dilewati, bukan 0%.
        kunjunganPct: hariWajib > 0 ? Math.round((hariMemenuhi / hariWajib) * 100) : null,
        absensiPct: hariWajib > 0 ? Math.round((hariHadir / hariWajib) * 100) : null,
        orderCount,
        orderPct: done.length > 0 ? Math.round((orderCount / done.length) * 100) : 0,
        ketCatatan,
        ketTren,
        ketCari,
        keteranganLengkap: ketLengkap,
        // Tiga kolom (catatan, tren produk, barang dicari) masing-masing sepertiga nilai tiap kunjungan.
        ketPct: done.length > 0 ? Math.round(((ketCatatan + ketTren + ketCari) / (3 * done.length)) * 100) : 0,
      });
    }

    // ACT bulan berjalan dari tarikan JADWAL → dasar penilaian "sudah order".
    // FU Toko dinilai dari DAP. Bulan sebelum ada data DAP tetap memakai cara lama.
    const dapDocs = await ctx.db.query("fu_dap").withIndex("by_month_area", (q) => q.eq("monthKey", monthKey)).collect();
    const jadwalAct = dapDocs.length ? new Map() : await loadJadwalAct(ctx, monthKey);

    // ---------- DATA HARIAN PER AREA (sekali baca untuk semua telemarketing) ----------
    const piutangDaily = new Map<string, Map<string, any[]>>();
    const followupDaily = new Map<string, Map<string, any[]>>();
    for (const d of days) {
      const pRows: any[] = (await ctx.db.query("piutang_tasks").withIndex("by_day", (q) => q.eq("day", d)).collect())
        .map(asOf).filter(Boolean);
      const pm = new Map<string, any[]>();
      for (const r of pRows) {
        const a = String(r.area ?? "");
        if (!pm.has(a)) pm.set(a, []);
        pm.get(a)!.push(r);
      }
      piutangDaily.set(d, pm);

      const fRows: any[] = (await ctx.db.query("order_followups").withIndex("by_day_status", (q) => q.eq("day", d)).collect())
        .map(asOf).filter(Boolean);
      const fm = new Map<string, any[]>();
      for (const r of fRows) {
        const a = String(r.area ?? "");
        if (!fm.has(a)) fm.set(a, []);
        fm.get(a)!.push(r);
      }
      followupDaily.set(d, fm);
    }

    // ===== RIWAYAT SPK ADMIN =====
    // Sync piutang menghapus & membuat ulang tugas OPEN tiap hari, jadi satu
    // tagihan punya beberapa _id. Identitas tagihan = toko + tanggal/nominal.
    // Kalau ada duplikat, baris yang paling maju (CLSD > INPG > OPEN) dipakai.
    const rankWf = (r: any) =>
      r.workflowStatus === "CLSD" ? 3 : r.workflowStatus === "INPG" ? 2 : r.status === "done" ? 1 : 0;
    const piutangKey = (r: any) =>
      [
        String(r.storeName ?? "").trim().toLowerCase(),
        r.tanggal ?? "",
        r.total ?? "",
        r.piutang ?? "",
      ].join("|");

    const piutangByArea = new Map<string, Map<string, any>>();
    for (const dayMap of piutangDaily.values()) {
      for (const [area, rows] of dayMap) {
        if (!piutangByArea.has(area)) piutangByArea.set(area, new Map());
        const bucket = piutangByArea.get(area)!;
        for (const r of rows) {
          if (r.workflowStatus === "VOID") continue;   // dibatalkan supervisor → tidak dinilai
          const key = piutangKey(r);
          const prev = bucket.get(key);
          if (!prev || rankWf(r) > rankWf(prev) || (rankWf(r) === rankWf(prev) && (r.updatedAt ?? r.createdAt ?? 0) > (prev.updatedAt ?? prev.createdAt ?? 0))) {
            bucket.set(key, r);
          }
        }
      }
    }

    // Order follow-up tidak dibuat ulang tiap hari, tapi dedupeKey tetap dipakai
    // supaya hitungan aman kalau ada baris ganda.
    const orderByArea = new Map<string, Map<string, any>>();
    for (const dayMap of followupDaily.values()) {
      for (const [area, rows] of dayMap) {
        if (!orderByArea.has(area)) orderByArea.set(area, new Map());
        const bucket = orderByArea.get(area)!;
        for (const r of rows) {
          if (r.workflowStatus === "VOID") continue;   // dibatalkan supervisor → tidak dinilai
          bucket.set(String(r.dedupeKey ?? r._id), r);
        }
      }
    }

    const dariDap = (items: { v: number }[]) => {
      const total = items.length, order = items.filter((i) => i.v > 0).length;
      return {
        fuDap: true, fuTotal: total, fuOrder: order, fuAutoOrder: 0, fuPlan: 0, fuNoRespon: 0,
        fuTidakOrder: total - order, fuPct: total > 0 ? Math.round((order / total) * 100) : null,
      };
    };

    const metricsForArea = async (area: string) => {
      // ===== FU Toko (sheet Toko_aktif) =====
      const dap = dapDocs.find((d) => d.area === area);
      const fuRows: any[] = (dapDocs.length ? [] : await ctx.db
        .query("active_store_tasks")
        .withIndex("by_month_area", (q) => q.eq("monthKey", monthKey).eq("area", area as any))
        .collect())
        // bulan lalu: hasil FU yang baru diisi sesudah akhir bulan tidak ikut
        .map((r: any) => (cutoff != null && r.doneAt != null && r.doneAt > cutoff ? { ...r, result: undefined } : r));
      const fuHasil = fuRows.filter((r) => r.result != null);
      // Toko yang ACT-nya sudah ada di Visit Plan (atau punya penjualan di data Produk)
      // dihitung BERHASIL ORDER setelah di-FU, apa pun hasil manual yang tertulis.
      const isAuto = (r: any) => orderInfoOf(jadwalAct, r.area, r.storeName).sudahOrder;
      const fuAutoRows = fuRows.filter(isAuto);
      const fuAutoOrder = fuAutoRows.length;
      const fuManualOrder = fuHasil.filter((r) => r.result === "order_masuk" && !isAuto(r)).length;
      const fuHandled = fuRows.filter((r) => r.result != null || isAuto(r));
      const fuOrder = fuManualOrder + fuAutoOrder;
      const fuPlan = fuHasil.filter((r) => r.result === "plan_order" && !isAuto(r)).length;
      const fuNoRespon = fuHasil.filter((r) => r.result === "no_respon" && !isAuto(r)).length;
      const fuTidakOrder = fuHandled.length - fuOrder - fuPlan - fuNoRespon;

      // ===== SPK penagihan (riwayat piutang_tasks bulan ini) =====
      const pTasks = Array.from(piutangByArea.get(area)?.values() ?? []);
      const pHasil = (h: string) => pTasks.filter((r) => r.hasil === h).length;
      const pClosed = pTasks.filter((r) => r.workflowStatus === "CLSD").length;
      const pInpg = pTasks.filter((r) => r.workflowStatus === "INPG").length;
      const pOpen = pTasks.length - pClosed - pInpg;
      // Pekerjaan yang sudah dikirim tapi belum di-review tetap dihargai separuh,
      // supaya keterlambatan review supervisor tidak menjatuhkan nilai petugas.
      const tagihPct = pTasks.length > 0
        ? Math.round(((pClosed + pInpg * 0.5) / pTasks.length) * 100)
        : null;

      // ===== SPK orderan (riwayat order_followups bulan ini) =====
      const oTasks = Array.from(orderByArea.get(area)?.values() ?? []);
      const oHasil = (h: string) => oTasks.filter((r) => r.hasil === h).length;
      const oClosed = oTasks.filter((r) => r.workflowStatus === "CLSD").length;
      const oInpg = oTasks.filter((r) => r.workflowStatus === "INPG").length;
      const oOpen = oTasks.length - oClosed - oInpg;
      const oOrder = oHasil("order_masuk") + oHasil("order_tambah");
      // Konversi order dihitung dari seluruh tugas bulan ini; tugas yang belum
      // dikerjakan menahan skor, bukan diabaikan.
      const spkOrderPct = oTasks.length > 0 ? Math.round((oOrder / oTasks.length) * 100) : null;

      return {
        area,
        fuTotal: fuHandled.length,
        fuOrder,
        fuAuto: fuAutoRows.length,
        fuAutoOrder,
        fuPlan,
        fuNoRespon,
        fuTidakOrder,
        fuPct: fuHandled.length > 0 ? Math.round(((fuOrder + fuPlan * 0.5) / fuHandled.length) * 100) : null,
        tagihTotal: pTasks.length,
        tagihClosed: pClosed,
        tagihInpg: pInpg,
        tagihOpen: pOpen,
        tagihPct,
        tagihLunas: pHasil("lunas"),
        tagihCicil: pHasil("cicil"),
        tagihJanji: pHasil("janji_bayar"),
        tagihNoRespon: pHasil("no_respon"),
        spkTotal: oTasks.length,
        spkClosed: oClosed,
        spkInpg: oInpg,
        spkOpen: oOpen,
        spkOrder: oOrder,
        spkOrderMasuk: oHasil("order_masuk"),
        spkOrderTambah: oHasil("order_tambah"),
        spkNoRespon: oHasil("no_respon"),
        spkTidakOrder: oHasil("tidak_order"),
        spkPct: spkOrderPct,
        ...(dapDocs.length ? dariDap(dap?.items ?? []) : {}),
      };
    };

    const areas = Array.from(new Set(teleUsers.map((u) => String(u.area ?? "")).filter((a) => a.length > 0)));
    const areaMetrics = new Map<string, any>();
    for (const a of areas) areaMetrics.set(a, await metricsForArea(a));

    const tele = teleUsers.map((u) => {
      const m = areaMetrics.get(String(u.area ?? "")) ?? null;
      return {
        id: u._id,
        name: u.name ?? "",
        area: u.area ?? "",
        ...(m ?? {
          fuTotal: 0, fuOrder: 0, fuAuto: 0, fuAutoOrder: 0, fuPlan: 0, fuNoRespon: 0, fuTidakOrder: 0, fuPct: null,
          tagihTotal: 0, tagihClosed: 0, tagihInpg: 0, tagihOpen: 0, tagihPct: null,
          tagihLunas: 0, tagihCicil: 0, tagihJanji: 0, tagihNoRespon: 0,
          spkTotal: 0, spkClosed: 0, spkInpg: 0, spkOpen: 0, spkOrder: 0, spkPct: null,
          spkOrderMasuk: 0, spkOrderTambah: 0, spkNoRespon: 0, spkTidakOrder: 0,
        }),
      };
    });

    return { monthKey, today, hariDinilai: days.length, field, tele };
  },
});

// ===== HITUNG RAPOR (dipakai aksi publik & pemeriksaan internal) =====
// omsetSource:
//   "live"  = sheet PCP berjalan (bulan berjalan, atau tanggal 1 saat sheet masih memuat bulan lalu)
//   "arsip" = tab ARSIP OMSET, difilter per bulan (bulan yang sudah lewat)
//   "none"  = omset dilewati, bobot dinormalisasi ulang
type OmsetSource = "live" | "arsip" | "none";
async function computeMonthly(ctx: any, monthKey: string, opts: { omsetSource?: OmsetSource } = {}) {
    const mk = monthKey;
    const omsetSource: OmsetSource = opts.omsetSource ?? "live";
    const raw: any = await ctx.runQuery(internal.penilaian.raw, { monthKey: mk });

    let bulanan: any[] | null = null;
    let mingguan: any[] | null = null;
    if (omsetSource === "live") {
      [bulanan, mingguan] = await Promise.all([fetchPcpBulanan(), fetchPcpMingguan()]);
    } else if (omsetSource === "arsip") {
      const a = await fetchPcpArsip(mk);
      bulanan = a?.bulanan ?? null;
      mingguan = a?.mingguan ?? null;
    }

    // Setiap komponen membawa nilai, target, sumber data, dan penjelasan agar
    // halaman detail bisa menjadi rapor yang bisa dibaca sendiri oleh sales.
    type Komponen = {
      key: string;
      label: string;
      bobot: number;
      pct: number | null;
      nilai: string;
      target?: string;
      sumber: string;
      penjelasan: string;
    };
    const nilaiPct = (p: number | null) => (p == null ? null : Math.max(0, Math.min(100, p)));
    const susun = (parts: Komponen[]) => {
      const hasil = hitungSkor(parts.map((p) => ({ label: p.label, pct: p.pct, bobot: p.bobot })));
      return {
        skor: hasil.skor,
        status: hasil.status,
        komponen: parts.map((p) => ({ ...p, pct: nilaiPct(p.pct) })),
      };
    };
    const komponenOmset = (omset: any, bobotBulan: number, bobotMinggu: number): Komponen[] => [
      {
        key: "omset_bulan",
        label: "Omset bulanan",
        bobot: bobotBulan,
        pct: omset.omsetBulanPct,
        nilai: `${rupiahShort(omset.omsetBulan)} / ${rupiahShort(omset.omsetBulanTarget)}`,
        target: omset.omsetBulanTarget != null ? rupiahShort(omset.omsetBulanTarget) : "-",
        sumber: "Sheet PCP bulanan",
        penjelasan: "Omset aktual bulan berjalan dibanding target bulanan dari sheet PCP.",
      },
      {
        key: "omset_minggu",
        label: "Omset mingguan",
        bobot: bobotMinggu,
        pct: omset.omsetMingguPct,
        nilai: `${rupiahShort(omset.omsetMingguAct)} / minggu`,
        target: omset.omsetMingguTarget != null ? rupiahShort(omset.omsetMingguTarget) : "-",
        sumber: "Sheet PCP mingguan",
        penjelasan:
          `Rata-rata ${omset.omsetMingguCount ?? 0} minggu yang sudah ada ACT dibanding ` +
          `target mingguan (kolom E “TGT/MGG” pada tab PCP Mingguan, sesuai nama sales).`,
      },
    ];

    const field = (raw.field ?? []).map((f: any) => {
      const omset = omsetOf(f.name, f.area, bulanan, mingguan);
      const eventTeks = (f.eventHari ?? []).length
        ? ` Hari dengan target event: ${(f.eventHari as any[])
            .map((e) => `${tglTeks(e.day)} ${e.judul} (target ${e.target}, tercapai ${e.kunjungan})`)
            .join("; ")}.`
        : "";
      const hasil = susun([
        {
          key: "kunjungan",
          label: "Kunjungan sesuai target",
          bobot: 25,
          pct: f.kunjunganPct,
          nilai: `${f.hariMemenuhi}/${f.hariWajib} hari`,
          target: `${f.targetHarian} toko/hari (atau sesuai event)`,
          sumber: "Check-in kunjungan sales + event supervisor",
          penjelasan:
            `Hari yang mencapai target kunjungan dibagi hari wajib. Target bawaan ${f.targetHarian} toko ` +
            `(Senin–Sabtu); tanggal yang punya event memakai target dari event. Minggu, hari izin/cuti, ` +
            `dan hari ber-target 0 tidak dihitung. Total kunjungan selesai: ${f.kunjungan} toko.` + eventTeks,
        },
        {
          key: "absensi",
          label: "Absensi",
          bobot: 10,
          pct: f.absensiPct,
          nilai: `${f.hariHadir}/${f.hariWajib} hari`,
          target: "Ada kunjungan di hari wajib",
          sumber: "Check-in kunjungan sales + izin",
          penjelasan:
            `Hari dianggap hadir bila sales punya kunjungan (check-in) pada hari itu. Hari izin/cuti berarti ` +
            `sales tidak berkunjung dan tidak dihitung sebagai absen (${f.hariLibur} hari izin bulan ini).`,
        },
        {
          key: "order",
          label: "Toko tembus order",
          bobot: 20,
          pct: f.orderPct,
          nilai: `${f.orderCount}/${f.kunjungan} toko`,
          target: "Semakin tinggi semakin baik",
          sumber: "Form kunjungan (status order)",
          penjelasan:
            "Persentase toko yang dikunjungi lalu menghasilkan order. " +
            "Kunjungan tanpa order tetap dihitung ke penyebut.",
        },
        {
          key: "keterangan",
          label: "Kelengkapan keterangan",
          bobot: 15,
          pct: f.ketPct,
          nilai: `${f.ketPct}% terisi (${f.keteranganLengkap}/${f.kunjungan} kunjungan lengkap)`,
          target: "Catatan + tren produk + barang dicari",
          sumber: "Form kunjungan",
          penjelasan:
            `Tiap kunjungan dinilai dari tiga kolom: catatan, tren produk, dan barang yang dicari ` +
            `(masing-masing sepertiga). Terisi bulan ini: catatan ${f.ketCatatan}/${f.kunjungan}, ` +
            `tren produk ${f.ketTren}/${f.kunjungan}, barang dicari ${f.ketCari}/${f.kunjungan}.`,
        },
        ...komponenOmset(omset, 20, 10),
      ]);
      return { ...f, role: "field", ...omset, ...hasil };
    });

    const tele = (raw.tele ?? []).map((t: any) => {
      const omset = omsetOf(t.name, t.area, bulanan, mingguan);
      const hasil = susun([
        {
          key: "fu_toko",
          label: "FU Toko",
          bobot: 25,
          pct: t.fuPct,
          nilai: t.fuDap ? `${t.fuOrder} / ${t.fuTotal} toko sudah order` : `${t.fuOrder} order + ${t.fuPlan} rencana / ${t.fuTotal} FU`,
          target: t.fuDap ? "Persentase toko area yang sudah order" : "Order & rencana order dihargai",
          sumber: t.fuDap ? "Spreadsheet DAP (sinkron terakhir)" : "Sheet Toko Aktif + tarikan Visit Plan (ACT)",
          penjelasan: t.fuDap
            ? `${t.fuOrder} dari ${t.fuTotal} toko di DAP sudah order bulan ini.`
            :
            `Hasil FU bulan ini: ${t.fuOrder} berhasil order (${t.fuAutoOrder} otomatis dari ACT/Produk), ` +
            `${t.fuPlan} rencana order, ${t.fuNoRespon} no respon, ${t.fuTidakOrder} tidak order. ` +
            `Toko yang nama+areanya terhubung dengan Visit Plan (ACT > 0) atau punya penjualan di data Produk ` +
            `otomatis dihitung berhasil order setelah di-FU, apa pun hasil manualnya. Rencana order dihargai separuh.`,
        },
        {
          key: "spk_penagihan",
          label: "SPK penagihan (riwayat)",
          bobot: 30,
          pct: t.tagihPct,
          nilai: `${t.tagihClosed} CLSD + ${t.tagihInpg} review / ${t.tagihTotal} tugas`,
          target: "CLSD penuh, INPG separuh",
          sumber: "Riwayat AR Follow-Up — piutang_tasks",
          penjelasan:
            `Dari ${t.tagihTotal} tugas penagihan bulan ini: ${t.tagihClosed} disetujui (CLSD), ` +
            `${t.tagihInpg} menunggu review, ${t.tagihOpen} belum dikerjakan. ` +
            `Hasil tercatat: ${t.tagihLunas} lunas, ${t.tagihCicil} cicil, ` +
            `${t.tagihJanji} janji bayar, ${t.tagihNoRespon} no respon.`,
        },
        {
          key: "spk_orderan",
          label: "SPK orderan (riwayat)",
          bobot: 20,
          pct: t.spkPct,
          nilai: `${t.spkOrder}/${t.spkTotal} order`,
          target: "Order masuk/tambah dari SPK H+1",
          sumber: "Riwayat AR Follow-Up — order_followups",
          penjelasan:
            `Dari ${t.spkTotal} tugas orderan bulan ini: ${t.spkClosed} CLSD, ` +
            `${t.spkInpg} menunggu review, ${t.spkOpen} belum dikerjakan. ` +
            `Hasil: ${t.spkOrderMasuk} order masuk, ${t.spkOrderTambah} order tambah, ` +
            `${t.spkTidakOrder} tidak order, ${t.spkNoRespon} no respon.`,
        },
        ...komponenOmset(omset, 15, 10),
      ]);
      return { ...t, role: "telemarketing", ...omset, ...hasil };
    });

    const urut = (a: any, b: any) => b.skor - a.skor || String(a.name).localeCompare(String(b.name));
    field.sort(urut);
    tele.sort(urut);

    return {
      monthKey: mk,
      fetchedAt: Date.now(),
      batasOnTrack: ON_TRACK_MIN,
      omsetTersedia: bulanan != null || mingguan != null,
      omsetSource,
      catatanOmset:
        omsetSource === "arsip"
          ? "Omset bulan ini diambil dari tab arsip omset (data bulan yang telah lalu). Omset mingguan memakai rata-rata minggu yang sudah ada ACT; target mingguan dari kolom TGT/MGG."
          : omsetSource === "live"
            ? "Omset mingguan memakai rata-rata minggu berjalan. Target mingguan diambil dari kolom E (TGT/MGG) tab PCP Mingguan."
            : "Omset tidak ikut dinilai: bulan ini belum ada di tab arsip omset, dan sheet PCP berjalan sudah memuat bulan lain. Bobot komponen lain dinormalisasi ulang.",
      field,
      tele,
      summary: {
        field: { total: field.length, onTrack: field.filter((x: any) => x.skor >= ON_TRACK_MIN).length },
        tele: { total: tele.length, onTrack: tele.filter((x: any) => x.skor >= ON_TRACK_MIN).length },
      },
    };
}

// ===== ARSIP RAPOR TERKUNCI =====
function lastDayOf(monthKey: string) {
  const [y, m] = monthKey.split("-").map((x) => parseInt(x, 10));
  const d = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${monthKey}-${String(d).padStart(2, "0")}`;
}
function arsipInfo(a: any) {
  return {
    terkunci: true,
    cutoffDay: a.cutoffDay,
    lockedAt: a.lockedAt,
    lockedLate: a.lockedLate === true,
    omsetIncluded: a.omsetIncluded === true,
  };
}

export const arsipGet = internalQuery({
  args: { monthKey: v.string() },
  handler: async (ctx, { monthKey }) =>
    await ctx.db.query("penilaian_arsip").withIndex("by_month", (q) => q.eq("monthKey", monthKey)).first(),
});

// Satu bulan = satu arsip. Kalau sudah ada, TIDAK ditimpa (itulah arti "terkunci").
export const arsipSave = internalMutation({
  args: {
    monthKey: v.string(),
    cutoffDay: v.string(),
    lockedLate: v.boolean(),
    omsetIncluded: v.boolean(),
    data: v.any(),
  },
  handler: async (ctx, args) => {
    const ada = await ctx.db.query("penilaian_arsip").withIndex("by_month", (q) => q.eq("monthKey", args.monthKey)).first();
    if (ada) return ada;
    const id = await ctx.db.insert("penilaian_arsip", { ...args, lockedAt: Date.now() });
    return await ctx.db.get(id);
  },
});

// Perbaikan arsip lama yang terlanjur terkunci TANPA omset (bug lama): ganti isinya dengan
// hasil hitung ulang yang memakai omset dari tab arsip. Hanya dipakai bila omsetIncluded=false.
export const arsipUpgrade = internalMutation({
  args: { monthKey: v.string(), data: v.any() },
  handler: async (ctx, { monthKey, data }) => {
    const ada = await ctx.db.query("penilaian_arsip").withIndex("by_month", (q) => q.eq("monthKey", monthKey)).first();
    if (!ada || ada.omsetIncluded === true) return ada;
    await ctx.db.patch(ada._id, { data, omsetIncluded: true });
    return await ctx.db.get(ada._id);
  },
});

// Pilih sumber omset untuk bulan yang sudah lewat: tab arsip dulu; hanya tanggal 1 boleh
// jatuh ke sheet PCP berjalan (saat itu sheet masih memuat bulan yang baru berakhir).
async function hitungBulanLalu(ctx: any, mk: string, boleLive: boolean) {
  let hitung: any = await computeMonthly(ctx, mk, { omsetSource: "arsip" });
  if (hitung.omsetTersedia) return { hitung, omsetIncluded: true };
  if (boleLive) {
    hitung = await computeMonthly(ctx, mk, { omsetSource: "live" });
    return { hitung, omsetIncluded: hitung.omsetTersedia === true };
  }
  return { hitung: await computeMonthly(ctx, mk, { omsetSource: "none" }), omsetIncluded: false };
}

// Cron harian 00.10 WIB: kunci rapor BULAN LALU kalau belum ada arsipnya.
// Tanggal 1 → dikunci tepat setelah pergantian bulan (omset ikut). Hari lain (mis. cron baru
// dipasang / terlewat) → tetap dikunci, tanpa omset, ditandai "terlambat".
export const kunciBulanLalu = internalAction({
  args: {},
  handler: async (ctx): Promise<{ monthKey: string; status: string }> => {
    const today = dayKeyWIB();
    const [y, m] = today.split("-").map((x) => parseInt(x, 10));
    const prev = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7);
    const ada: any = await ctx.runQuery(internal.penilaian.arsipGet, { monthKey: prev });
    if (ada) return { monthKey: prev, status: "sudah_ada" };

    const tanggalSatu = today.endsWith("-01");
    const { hitung, omsetIncluded } = await hitungBulanLalu(ctx, prev, tanggalSatu);
    await ctx.runMutation(internal.penilaian.arsipSave, {
      monthKey: prev, cutoffDay: lastDayOf(prev), lockedLate: !tanggalSatu, omsetIncluded, data: hitung,
    });
    return { monthKey: prev, status: tanggalSatu ? "dikunci" : "dikunci_terlambat" };
  },
});

// ===== PENILAIAN BULANAN =====
// Supervisor & owner: daftar semua sales + rapor lengkap.
// Sales lapangan & telemarketing: HANYA rapornya sendiri yang dikirim ke
// perangkatnya. Penyaringan dilakukan di SERVER, bukan disembunyikan di UI,
// supaya data orang lain tidak pernah sampai ke perangkat sales.
export const monthly = action({
  args: { monthKey: v.optional(v.string()) },
  handler: async (ctx, { monthKey }) => {
    const viewer: any = await ctx.runQuery(api.users.viewer);
    if (!viewer) throw new Error("Belum login.");

    const role = String(viewer.role ?? "");
    const isManager = role === "supervisor" || isOwnerLike(role);
    const isField = role === "field";
    const isTele = role === "telemarketing";
    if (!isManager && !isField && !isTele) {
      throw new Error("Rapor penilaian hanya untuk sales, telemarketing, supervisor, dan owner.");
    }

    const nowMonth = dayKeyWIB().slice(0, 7);
    const mk = monthKey ?? nowMonth;
    const isPast = mk < nowMonth;

    let full: any;
    if (isPast) {
      // Bulan lalu: dibaca dari ARSIP terkunci. Belum ada → kunci sekarang (terlambat),
      // omset diambil dari tab arsip omset bila bulan itu sudah ada di sana.
      let arsip: any = await ctx.runQuery(internal.penilaian.arsipGet, { monthKey: mk });
      if (arsip && arsip.omsetIncluded !== true) {
        // Arsip lama terkunci tanpa omset → coba lengkapi dari tab arsip omset.
        const a = await fetchPcpArsip(mk);
        if (a) {
          const hitung: any = await computeMonthly(ctx, mk, { omsetSource: "arsip" });
          arsip = (await ctx.runMutation(internal.penilaian.arsipUpgrade, { monthKey: mk, data: hitung })) ?? arsip;
        }
      }
      if (arsip) {
        full = { ...arsip.data, ...arsipInfo(arsip) };
      } else {
        const { hitung, omsetIncluded } = await hitungBulanLalu(ctx, mk, false);
        const saved: any = await ctx.runMutation(internal.penilaian.arsipSave, {
          monthKey: mk, cutoffDay: lastDayOf(mk), lockedLate: true, omsetIncluded, data: hitung,
        });
        full = { ...hitung, ...arsipInfo(saved) };
      }
    } else {
      full = { ...(await computeMonthly(ctx, mk)), terkunci: false, cutoffDay: null, asOfDay: dayKeyWIB() };
    }

    if (isManager) {
      return {
        ...full,
        scope: "all",
        isManager: true,
        viewerId: viewer._id,
        viewerName: viewer.name ?? "",
        viewerRole: role,
      };
    }

    // ===== RAPOR SENDIRI =====
    const list: any[] = isField ? (full.field ?? []) : (full.tele ?? []);
    const mine = list.find((p) => String(p.id) === String(viewer._id)) ?? null;

    return {
      ...full,
      field: isField && mine ? [mine] : [],
      tele: isTele && mine ? [mine] : [],
      summary: {
        field: { total: isField && mine ? 1 : 0, onTrack: isField && mine && mine.skor >= ON_TRACK_MIN ? 1 : 0 },
        tele: { total: isTele && mine ? 1 : 0, onTrack: isTele && mine && mine.skor >= ON_TRACK_MIN ? 1 : 0 },
      },
      scope: "self",
      isManager: false,
      viewerId: viewer._id,
      viewerName: viewer.name ?? "",
      viewerRole: role,
      selfKind: isField ? "field" : "tele",
      selfMissing: !mine,
    };
  },
});
