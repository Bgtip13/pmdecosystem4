import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { toFriendlyError } from "../../lib/msg";

// ==========================================================================
// SUSUN JADWAL — logika bersama layar HP (jadwal/susun.tsx) dan web (susun.web.tsx).
// Alurnya: pilih tanggal → cari toko → "Tambah" masuk DRAF (belum tersimpan) →
// "Simpan jadwal" mengirim semuanya sekaligus. Susunan yang sudah tersimpan
// tampil di bawah dan bisa diubah tanggalnya / dihapus sendiri selagi "Belum".
// ==========================================================================

export const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
export const BULAN_SHORT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
export const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const pad2 = (n: number) => String(n).padStart(2, "0");

export const todayKeyWIB = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);

export function fmtTanggal(dk: string) {
  const [y, m, d] = dk.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return `${HARI[dt.getUTCDay()]}, ${pad2(d)} ${BULAN_SHORT[m - 1]} ${y}`;
}
export function fmtShort(dk?: string | null) {
  if (!dk) return "-";
  const [, m, d] = dk.split("-").map(Number);
  return `${pad2(d)} ${BULAN_SHORT[m - 1]}`;
}
export function addMonths(ym: string, n: number) {
  const [y, m] = ym.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}`;
}
export function monthLabel(ym: string) {
  const [y, m] = ym.split("-").map(Number);
  return `${BULAN[m - 1]} ${y}`;
}

export type DraftItem = { storeId: string; name: string; area: string; dateKey: string };

export function useSusun() {
  const viewer = useQuery(api.users.viewer) as any;
  const role = viewer?.role;
  const boleh = role === "field" || role === "supervisor" || role === "owner";

  const [dk, setDk] = useState(todayKeyWIB());
  const [q, setQ] = useState("");
  const [qDeb, setQDeb] = useState("");
  const [draft, setDraft] = useState<DraftItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [monthKey, setMonthKey] = useState(todayKeyWIB().slice(0, 7));

  useEffect(() => {
    const t = setTimeout(() => setQDeb(q.trim()), 450);
    return () => clearTimeout(t);
  }, [q]);

  const results = useQuery(
    api.jadwal.searchStores,
    boleh && qDeb.length >= 2 ? { q: qDeb, limit: 20, dateKey: dk } : "skip"
  ) as any[] | undefined;

  const saved = useQuery(api.jadwal.susunanBulan, boleh ? { monthKey } : "skip") as any;

  const susunMut = useMutation(api.jadwal.susunJadwal);
  const geserMut = useMutation(api.jadwal.geserSusunan);
  const hapusMut = useMutation(api.jadwal.hapusSusunan);

  const draftKey = (storeId: string) => storeId; // 1 toko = 1 baris per bulan → cukup kunci toko
  const inDraft = (storeId: string) => draft.find((d) => draftKey(d.storeId) === storeId) ?? null;

  // Kembalikan pesan kalau ditolak, null kalau masuk draf.
  const addToDraft = (store: any): string | null => {
    if (store.jadwalBulanIni) return `"${store.name}" sudah dijadwalkan ${store.jadwalBulanIni.tanggal}. Aturannya 1 toko 1 baris per bulan.`;
    if (store.sudahDikunjungi) return `"${store.name}" sudah dikunjungi bulan ini (1 toko 1x per bulan).`;
    if (dk < todayKeyWIB()) return "Tanggal sudah lewat.";
    const cur = inDraft(store._id);
    if (cur) {
      // sudah di draf → pindahkan ke tanggal yang sedang dipilih
      setDraft((p) => p.map((d) => (d.storeId === store._id ? { ...d, dateKey: dk } : d)));
      return null;
    }
    // draf tidak boleh melintasi bulan yang sama dua kali untuk toko yang sama — sudah dijamin kunci toko
    setDraft((p) => [...p, { storeId: store._id, name: store.name, area: store.area, dateKey: dk }]);
    return null;
  };

  const removeDraft = (storeId: string) => setDraft((p) => p.filter((d) => d.storeId !== storeId));
  const moveDraft = (storeId: string, dateKey: string) =>
    setDraft((p) => p.map((d) => (d.storeId === storeId ? { ...d, dateKey } : d)));
  const clearDraft = () => setDraft([]);

  // Draf dikelompokkan per tanggal (urut naik).
  const draftByDate = useMemo(() => {
    const m = new Map<string, DraftItem[]>();
    for (const d of draft) {
      const arr = m.get(d.dateKey) ?? [];
      arr.push(d);
      m.set(d.dateKey, arr);
    }
    return Array.from(m.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [draft]);

  // Simpan semua. Yang ditolak server tetap tinggal di draf supaya bisa diperbaiki.
  const save = async (): Promise<{ ok: boolean; message: string; added: number; failed: any[] }> => {
    if (!draft.length) return { ok: false, message: "Draf masih kosong.", added: 0, failed: [] };
    setSaving(true);
    try {
      const res: any = await susunMut({ items: draft.map((d) => ({ storeId: d.storeId as any, dateKey: d.dateKey })) });
      const failed: any[] = res?.failed ?? [];
      const failedNames = new Set(failed.map((f) => f.storeName));
      setDraft((p) => p.filter((d) => failedNames.has(d.name)));
      const lines = failed.map((f) => `• ${f.storeName} (${fmtShort(f.dateKey)}): ${f.reason}`);
      const message =
        `${res?.added ?? 0} toko masuk ke jadwal.` + (lines.length ? `\n\nDitolak (${lines.length}):\n${lines.join("\n")}` : "");
      return { ok: (res?.added ?? 0) > 0, message, added: res?.added ?? 0, failed };
    } catch (e: any) {
      return { ok: false, message: toFriendlyError(e), added: 0, failed: [] };
    } finally {
      setSaving(false);
    }
  };

  const geser = async (scheduleId: string, dateKey: string) => {
    setBusyId(scheduleId);
    try {
      await geserMut({ scheduleId: scheduleId as any, dateKey });
      return { ok: true, message: `Tanggal diubah ke ${fmtTanggal(dateKey)}.` };
    } catch (e: any) {
      return { ok: false, message: toFriendlyError(e) };
    } finally {
      setBusyId(null);
    }
  };

  const hapus = async (scheduleId: string) => {
    setBusyId(scheduleId);
    try {
      await hapusMut({ scheduleId: scheduleId as any });
      return { ok: true, message: "Dihapus dari jadwal." };
    } catch (e: any) {
      return { ok: false, message: toFriendlyError(e) };
    } finally {
      setBusyId(null);
    }
  };

  // Susunan tersimpan dikelompokkan per tanggal.
  const savedByDate = useMemo(() => {
    const m = new Map<string, any[]>();
    for (const r of saved?.rows ?? []) {
      const arr = m.get(r.dateKey) ?? [];
      arr.push(r);
      m.set(r.dateKey, arr);
    }
    return Array.from(m.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [saved]);

  return {
    viewer, role, boleh, isSuper: role === "supervisor",
    dk, setDk, q, setQ, qDeb, results,
    draft, draftByDate, inDraft, addToDraft, removeDraft, moveDraft, clearDraft,
    save, saving,
    monthKey, setMonthKey, saved, savedByDate, geser, hapus, busyId,
  };
}
