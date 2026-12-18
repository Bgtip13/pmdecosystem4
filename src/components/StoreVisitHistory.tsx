import { useMemo, useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { setDetailSeq } from "../lib/detailNav";
import { useRouter } from "expo-router";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import IOSSpinner from "./IOSSpinner";
import AppIcon from "./AppIcon";
import SearchBar from "./SearchBar";
import { SpkStatusBadge, normalizeWf } from "./SpkWorkflow";
import { useColors, useStyles } from "../lib/themeContext";
import type { Colors } from "../lib/colors";

const MET_LABEL: any = { owner: "Owner", karyawan: "Karyawan", pic: "PIC", keluarga: "Keluarga", toko_tutup: "Toko Tutup" };
const REASON_LABEL: any = {
  stok_cukup: "Stok cukup", baru_order: "Baru order trip lalu", kalah_harga: "Kalah harga",
  harga_dipelajari: "Harga dipelajari", owner_tidak_ada: "Owner tidak ada", piutang: "Ada piutang",
};
const PAGE = 5;       // baris yang tampil per "Tampilkan lebih banyak"
const STEP_TAKE = 60; // jumlah kunjungan yang diambil dari server per langkah
const MAX_TAKE = 200;

const fmtDate = (ms: number) =>
  new Date(ms).toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
const fmtTime = (ms?: number | null) =>
  ms ? new Date(ms).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) : "-";
const rupiah = (n: number) => "Rp" + Number(n || 0).toLocaleString("id-ID");

// Hasil ringkas satu kunjungan → daftar chip + teks untuk pencarian
function hasilOf(v: any) {
  const out: { key: string; text: string; tone: "ok" | "warn" | "info" | "bad" }[] = [];
  if (v.paid) out.push({ key: "bayar", text: `Bayar ${rupiah(v.paidAmount ?? 0)}`, tone: "ok" });
  else if (v.promiseDate) out.push({ key: "janji", text: `Janji bayar ${v.promiseDate}`, tone: "warn" });
  if (v.ordered) out.push({ key: "order", text: `Order ${v.orderItems?.length ?? 0} produk`, tone: "info" });
  else if (v.noOrderReason) out.push({ key: "noorder", text: `Tidak order: ${REASON_LABEL[v.noOrderReason] ?? v.noOrderReason}`, tone: "bad" });
  return out;
}

// Riwayat kunjungan SATU toko (menu Kelola Toko). Cocok di HP (APK) dan web: lebar mengikuti induk.
export default function StoreVisitHistory({ storeId }: { storeId: string }) {
  const C = useColors();
  const styles = useStyles(createStyles);
  const router = useRouter();
  const [take, setTake] = useState(STEP_TAKE);
  const [q, setQ] = useState("");
  const [shown, setShown] = useState(PAGE);

  const rows = useQuery(api.visits.listByStore, { storeId: storeId as any, take }) as any[] | undefined;

  const toneBg = (t: string) =>
    t === "ok" ? C.chip.success.bg : t === "warn" ? C.chip.warning.bg : t === "info" ? C.chip.info.bg : C.chip.danger.bg;
  const toneFg = (t: string) =>
    t === "ok" ? C.chip.success.fg : t === "warn" ? C.chip.warning.fg : t === "info" ? C.chip.info.fg : C.chip.danger.fg;

  // Pencarian dinamis di dalam riwayat toko ini: tanggal, sales, bertemu, hasil, catatan
  const needle = q.trim().toLowerCase();
  const filtered = useMemo(() => {
    const all = rows ?? [];
    if (!needle) return all;
    return all.filter((it: any) => {
      const v = it.visit;
      const hay = [
        fmtDate(v.checkinAt), it.salesName, MET_LABEL[v.metWith], v.notes, v.manualNote,
        ...hasilOf(v).map((h) => h.text),
        (v.orderItems ?? []).map((o: any) => o.product).join(" "),
      ].join(" ").toLowerCase();
      return hay.includes(needle);
    });
  }, [rows, needle]);

  const stat = useMemo(() => {
    const all = rows ?? [];
    return {
      total: all.length,
      ordered: all.filter((it: any) => it.visit.ordered).length,
      paid: all.filter((it: any) => it.visit.paid).length,
      last: all[0]?.visit?.checkinAt as number | undefined,
    };
  }, [rows]);

  const visible = filtered.slice(0, shown);
  const mayHaveMore = (rows?.length ?? 0) >= take && take < MAX_TAKE;

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Text style={styles.title}>Riwayat Kunjungan</Text>
        {rows ? <View style={styles.countBadge}><Text style={styles.countText}>{stat.total}{mayHaveMore ? "+" : ""}</Text></View> : null}
      </View>

      {rows === undefined ? (
        <View style={{ paddingVertical: 24 }}><IOSSpinner size="small" color={C.primary} /></View>
      ) : rows.length === 0 ? (
        <View style={styles.emptyBox}>
          <AppIcon name="store" size={22} color={C.inkMuted} />
          <Text style={styles.emptyTitle}>Belum ada kunjungan</Text>
          <Text style={styles.emptySub}>Kunjungan sales ke toko ini akan muncul di sini.</Text>
        </View>
      ) : (
        <>
          <View style={styles.statRow}>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>TERAKHIR</Text>
              <Text style={styles.statValue} numberOfLines={1}>
                {stat.last ? new Date(stat.last).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "2-digit" }) : "-"}
              </Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>ORDER</Text>
              <Text style={styles.statValue}>{stat.ordered}×</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>BAYAR</Text>
              <Text style={styles.statValue}>{stat.paid}×</Text>
            </View>
          </View>

          <SearchBar value={q} onChangeText={(t) => { setQ(t); setShown(PAGE); }} placeholder="Cari sales, tanggal, hasil…" style={{ marginTop: 10 }} />

          {filtered.length === 0 ? (
            <Text style={styles.noMatch}>Tidak ada kunjungan yang cocok dengan “{q.trim()}”.</Text>
          ) : (
            visible.map((it: any) => {
              const v = it.visit;
              const hasil = hasilOf(v);
              return (
                <TouchableOpacity
                  key={String(v._id)}
                  style={styles.row}
                  activeOpacity={0.8}
                  onPress={() => { setDetailSeq(filtered.map((x: any) => `/visit-detail/${x.visit._id}`)); router.push(`/visit-detail/${v._id}` as any); }}
                >
                  <View style={styles.rowTop}>
                    <Text style={styles.rowDate} numberOfLines={1}>{fmtDate(v.checkinAt)}</Text>
                    <SpkStatusBadge status={normalizeWf(v.workflowStatus)} />
                  </View>
                  <Text style={styles.rowMeta} numberOfLines={2}>
                    {fmtTime(v.checkinAt)}–{fmtTime(v.checkoutAt)}{v.durationMin ? ` • ${v.durationMin} mnt` : ""} • {it.salesName || "-"}
                  </Text>
                  <View style={styles.chipRow}>
                    <View style={[styles.chip, { backgroundColor: C.status.neutral.bg }]}>
                      <Text style={[styles.chipText, { color: C.inkSoft }]}>Bertemu: {MET_LABEL[v.metWith] ?? "-"}</Text>
                    </View>
                    {hasil.map((h) => (
                      <View key={h.key} style={[styles.chip, { backgroundColor: toneBg(h.tone) }]}>
                        <Text style={[styles.chipText, { color: toneFg(h.tone) }]} numberOfLines={1}>{h.text}</Text>
                      </View>
                    ))}
                  </View>
                  {v.notes ? <Text style={styles.rowNote} numberOfLines={2}>📝 {v.notes}</Text> : null}
                </TouchableOpacity>
              );
            })
          )}

          {filtered.length > shown ? (
            <TouchableOpacity style={styles.moreBtn} onPress={() => setShown((n) => n + PAGE * 2)}>
              <Text style={styles.moreText}>Tampilkan lebih banyak ({filtered.length - shown} lagi)</Text>
            </TouchableOpacity>
          ) : mayHaveMore ? (
            <TouchableOpacity style={styles.moreBtn} onPress={() => setTake((n) => Math.min(n + STEP_TAKE, MAX_TAKE))}>
              <Text style={styles.moreText}>Muat kunjungan yang lebih lama</Text>
            </TouchableOpacity>
          ) : null}
        </>
      )}
    </View>
  );
}

const createStyles = (C: Colors) => StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: 16, borderWidth: 1, borderColor: C.divider, padding: 16, marginBottom: 12 },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  title: { fontSize: 15, fontWeight: "800", color: C.ink },
  countBadge: { backgroundColor: C.primarySoft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  countText: { fontSize: 12, fontWeight: "800", color: C.primary },

  statRow: { flexDirection: "row", gap: 8, marginTop: 12 },
  statBox: { flex: 1, minWidth: 0, backgroundColor: C.status.neutral.bg, borderRadius: 12, paddingVertical: 9, paddingHorizontal: 10 },
  statLabel: { fontSize: 10, fontWeight: "800", color: C.inkMuted, letterSpacing: 0.4 },
  statValue: { fontSize: 14, fontWeight: "800", color: C.ink, marginTop: 2 },

  row: { borderTopWidth: 1, borderTopColor: C.divider, paddingVertical: 12, marginTop: 10 },
  rowTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  rowDate: { flex: 1, fontSize: 14, fontWeight: "800", color: C.ink },
  rowMeta: { fontSize: 12.5, color: C.inkMuted, marginTop: 3 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8 },
  chip: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, maxWidth: "100%" },
  chipText: { fontSize: 11, fontWeight: "700" },
  rowNote: { fontSize: 12.5, color: C.inkSoft, marginTop: 8 },

  moreBtn: { marginTop: 4, borderWidth: 1, borderColor: C.border, borderRadius: 12, paddingVertical: 11, alignItems: "center", backgroundColor: C.surface },
  moreText: { fontSize: 13, fontWeight: "800", color: C.inkSoft },
  noMatch: { fontSize: 13, color: C.inkMuted, textAlign: "center", paddingVertical: 18 },

  emptyBox: { alignItems: "center", paddingVertical: 22, gap: 4 },
  emptyTitle: { fontSize: 14, fontWeight: "800", color: C.ink, marginTop: 4 },
  emptySub: { fontSize: 12.5, color: C.inkMuted, textAlign: "center" },
});
