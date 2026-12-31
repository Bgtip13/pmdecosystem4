// Isi menu Sinkronisasi Data: satu kartu per data, semuanya manual. Dipakai HP & web.
import { tglJam } from "../../convex/lib/tgl";
import { useState } from "react";
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useAction, useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import AppIcon from "./AppIcon";
import { useColors, useStyles } from "../lib/themeContext";
import type { Colors } from "../lib/colors";
import { toFriendlyError } from "../lib/msg";

type Tombol = { label: string; run: () => Promise<string> };
type Data = { key: string; icon: string; label: string; desc: string; buttons: Tombol[] };
type Hasil = { busy?: boolean; text?: string; err?: boolean };

const waktu = (ms: number) =>
  tglJam(ms);

export default function SinkronData() {
  const C = useColors();
  const s = useStyles(createStyles);
  const viewer = useQuery(api.users.viewer) as any;
  const status = useQuery(api.sinkron.status) as any;
  const [hasil, setHasil] = useState<Record<string, Hasil>>({});
  const riwayat = useQuery(api.sinkronLog.riwayat) as any;
  const catat = useMutation(api.sinkronLog.catat);
  const [buka, setBuka] = useState("");

  const piutang = useAction(api.piutang.manualSync);
  const orderan = useMutation(api.orderFollowups.sinkronOrderan);
  const piutangAll = useAction(api.piutangAll.sync);
  const jadwal = useAction(api.jadwalSync.manualSync);
  const fuDap = useAction(api.fuDap.sync);
  const produk = useAction(api.produkSync.manualSync);
  const peta = useMutation(api.peta.sinkron);

  if (!viewer) return <ActivityIndicator color={C.primary} style={{ marginTop: 40 }} />;
  if (viewer.role !== "supervisor") {
    return <Text style={s.kosong}>Sinkronisasi data hanya bisa dibuka akun supervisor.</Text>;
  }

  const runProduk = async (semua: boolean) => {
    const r: any = await produk({ semua });
    return (r?.hasil ?? []).map((h: any) => `${h.bulan}: ${h.status}`).join(" · ") || "Selesai.";
  };

  const daftar: Data[] = [
    { key: "piutang", icon: "clipboard", label: "Piutang AR Follow-Up", desc: "Tugas penagihan hari ini",
      buttons: [{ label: "Sinkron", run: async () => {
        const r: any = await piutang();
        return `${r?.total ?? 0} faktur usia 8+ hari masuk daftar AR Follow-Up.`;
      } }] },
    { key: "orderan", icon: "checkDone", label: "Follow-up Orderan", desc: "Dari kunjungan sales hari kerja sebelumnya. Tekan setiap hari kerja.",
      buttons: [{ label: "Sinkron", run: async () => {
        const r: any = await orderan({});
        return `${r.added} tugas baru, ${r.skipped} dilewati (kunjungan ${r.source}).`;
      } }] },
    { key: "piutangAll", icon: "wallet", label: "Piutang Semua Area", desc: "Ringkasan piutang di Beranda dan umur piutang",
      buttons: [{ label: "Sinkron", run: async () => `${(await piutangAll({})).rows} tagihan tersinkron.` }] },
    { key: "jadwal", icon: "calendar", label: "Jadwal Kunjungan", desc: "Visit Plan dari sheet JADWAL",
      buttons: [{ label: "Sinkron", run: async () => {
        const r: any = await jadwal();
        let t = `${r?.inserted ?? 0} baru, ${r?.updated ?? 0} diperbarui, ${(r?.cancelled ?? 0) + (r?.purged ?? 0)} dibatalkan/dihapus.`;
        if (r?.dateConflicts) t += ` ${r.dateConflicts} tanggal sudah diubah di aplikasi (tidak ditimpa).`;
        if (r?.keptManual) t += ` ${r.keptManual} baris hasil edit aplikasi dipertahankan.`;
        if (r?.ambiguousAreas?.length) t += ` Area dengan lebih dari 1 sales, belum ditugaskan: ${r.ambiguousAreas.join(", ")}.`;
        if (r?.unlinkedCount) t += ` ${r.unlinkedCount} nama toko belum terhubung.`;
        return t;
      } }] },
    { key: "fuDap", icon: "phone", label: "FU Toko (DAP)", desc: "Toko sudah / belum order",
      buttons: [{ label: "Sinkron", run: async () => `${(await fuDap({})).toko} toko tersinkron.` }] },
    { key: "produk", icon: "box", label: "Produk per Toko", desc: "Penjualan produk. Baru: bulan ini dan bulan lalu. Semua: sejak Januari.",
      buttons: [{ label: "Sinkron baru", run: () => runProduk(false) }, { label: "Sinkron semua", run: () => runProduk(true) }] },
    { key: "peta", icon: "pin", label: "Titik Peta Toko", desc: "Lokasi toko di Map Kunjungan",
      buttons: [{ label: "Sinkron", run: async () => {
        const r: any = await peta({});
        return `${r.toko} titik tersinkron, ${r.tanpa} toko belum punya titik.`;
      } }] },
  ];

  const tekan = async (key: string, t: Tombol) => {
    setHasil((h) => ({ ...h, [key]: { busy: true } }));
    try {
      const text = await t.run();
      setHasil((h) => ({ ...h, [key]: { text } }));
      await catat({ jenis: key, pesan: `${t.label}: ${text}`, gagal: false }).catch(() => {});
    } catch (e) {
      const text = toFriendlyError(e);
      setHasil((h) => ({ ...h, [key]: { text, err: true } }));
      await catat({ jenis: key, pesan: `${t.label}: ${text}`, gagal: true }).catch(() => {});
    }
  };

  return (
    <View style={s.list}>
      {daftar.map((d) => {
        const h = hasil[d.key] ?? {};
        const st = status?.[d.key];
        const log: any[] = riwayat?.[d.key] ?? [];
        return (
          <View key={d.key} style={s.card}>
            <View style={s.head}>
              <View style={s.icon}><AppIcon name={d.icon as any} size={20} color={C.primary} /></View>
              <View style={{ flex: 1 }}>
                <Text style={s.label}>{d.label}</Text>
                <Text style={s.desc}>{d.desc}</Text>
              </View>
            </View>
            <Text style={[s.desc, st?.failed && s.err]}>
              {st === undefined ? "Memuat…" : st?.at ? `${st.failed ? "Gagal" : "Terakhir"}: ${waktu(st.at)}` : "Belum pernah disinkron"}
            </Text>
            <View style={s.actions}>
              {d.buttons.map((t) => (
                <TouchableOpacity key={t.label} style={[s.btn, h.busy && { opacity: 0.5 }]} disabled={h.busy} onPress={() => tekan(d.key, t)}>
                  <Text style={s.btnText}>{h.busy ? "Menyinkron…" : t.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {/* Hasil terakhir tetap tampil walau menu ditutup */}
            {log[0] ? (
              <View style={{ gap: 2 }}>
                <Text style={[s.result, log[0].gagal && s.err]}>{log[0].pesan}</Text>
                <Text style={s.desc}>{waktu(log[0].at)} • {log[0].oleh}</Text>
              </View>
            ) : h.text ? <Text style={[s.result, h.err && s.err]}>{h.text}</Text> : null}
            {log.length > 1 ? (
              <TouchableOpacity accessibilityRole="button" onPress={() => setBuka(buka === d.key ? "" : d.key)}>
                <Text style={[s.desc, { color: C.primary, fontWeight: "800" }]}>Riwayat ({log.length - 1}) {buka === d.key ? "▴" : "▾"}</Text>
              </TouchableOpacity>
            ) : null}
            {buka === d.key ? log.slice(1).map((x, n) => (
              <View key={n} style={{ borderTopWidth: 1, borderColor: C.border, paddingTop: 6 }}>
                <Text style={s.desc}>{waktu(x.at)} • {x.oleh}</Text>
                <Text style={[s.result, x.gagal && s.err]}>{x.pesan}</Text>
              </View>
            )) : null}
          </View>
        );
      })}
    </View>
  );
}

const createStyles = (C: Colors) => StyleSheet.create({
  list: { gap: 12 },
  card: { backgroundColor: C.surface, borderRadius: 16, borderWidth: 1, borderColor: C.border, padding: 14, gap: 10 },
  head: { flexDirection: "row", alignItems: "center", gap: 12 },
  icon: { width: 40, height: 40, borderRadius: 12, backgroundColor: C.surfaceTint, alignItems: "center", justifyContent: "center" },
  label: { fontSize: 15, fontWeight: "800", color: C.ink },
  desc: { fontSize: 12, color: C.inkMuted, lineHeight: 17 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  btn: { flexGrow: 1, backgroundColor: C.primary, borderRadius: 12, paddingVertical: 11, paddingHorizontal: 16, alignItems: "center" },
  btnText: { color: C.onPrimary, fontWeight: "800", fontSize: 13 },
  result: { fontSize: 12.5, color: C.ink, lineHeight: 18 },
  err: { color: C.status.danger.fg },
  kosong: { color: C.inkMuted, textAlign: "center", marginTop: 40 },
});
