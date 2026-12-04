import IOSSpinner from "../../components/IOSSpinner";
import { useState } from "react";
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, Alert } from "react-native";
import { useRouter } from "expo-router";
import AppIcon from "../../components/AppIcon";
import DatePickerModal from "../../components/DatePickerModal";
import { theme } from "../../lib/theme";
import { TOP_PAD } from "../../lib/layout";
import { useColors, useStyles } from "../../lib/themeContext";
import type { Colors } from "../../lib/colors";
import {
  useSusun, fmtTanggal, fmtShort, addMonths, monthLabel, todayKeyWIB,
} from "../../components/jadwal/useSusun";

const { radius: R } = theme;

// ==========================================================================
// SUSUN JADWAL (HP) — menyusun rencana kunjungan sendiri: banyak toko, banyak
// tanggal, disimpan sekaligus. Jalur ini TERPISAH dari "Toko luar jadwal"
// (toko dadakan satu-satu).
// ==========================================================================
export default function SusunJadwal() {
  const C = useColors();
  const styles = useStyles(createStyles);
  const router = useRouter();
  const S = useSusun();

  const [calOpen, setCalOpen] = useState(false);
  // kalender kedua: untuk memindah tanggal baris draf / baris tersimpan
  const [moveTarget, setMoveTarget] = useState<{ kind: "draft" | "saved"; id: string; dateKey: string } | null>(null);

  const back = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/jadwal" as any);
  };

  const onAdd = (store: any) => {
    const err = S.addToDraft(store);
    if (err) Alert.alert("Tidak bisa ditambahkan", err);
  };

  const onSave = async () => {
    const r = await S.save();
    Alert.alert(r.ok ? "Jadwal tersimpan ✅" : "Belum tersimpan", r.message);
  };

  const confirmHapus = (row: any) =>
    Alert.alert("Hapus dari jadwal?", `"${row.storeName}" (${fmtShort(row.dateKey)}) akan dihapus dari jadwalmu.`, [
      { text: "Batal", style: "cancel" },
      {
        text: "Hapus", style: "destructive",
        onPress: async () => {
          const r = await S.hapus(row._id);
          if (!r.ok) Alert.alert("Gagal menghapus", r.message);
        },
      },
    ]);

  const onPickMove = async (d: string) => {
    const t = moveTarget;
    setMoveTarget(null);
    if (!t) return;
    if (t.kind === "draft") S.moveDraft(t.id, d);
    else {
      const r = await S.geser(t.id, d);
      if (!r.ok) Alert.alert("Gagal mengubah tanggal", r.message);
    }
  };

  if (S.viewer === undefined) {
    return <View style={styles.center}><IOSSpinner size="large" color={C.primary} /></View>;
  }
  if (!S.boleh) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyTitle}>Menu ini untuk sales lapangan & supervisor</Text>
        <TouchableOpacity style={styles.linkBtn} onPress={back}><Text style={styles.linkBtnText}>Kembali</Text></TouchableOpacity>
      </View>
    );
  }

  const results = S.results ?? [];
  const searching = S.qDeb.length >= 2 && S.results === undefined;

  return (
    <View style={styles.screen}>
      <View style={styles.topbar}>
        <TouchableOpacity onPress={back}><Text style={styles.backText}>‹ Kembali</Text></TouchableOpacity>
        <Text style={styles.title}>Susun Jadwal</Text>
        <Text style={styles.meta}>
          Pilih tanggal, tambahkan toko ke draf, lalu simpan sekaligus. Jadwal susunan bisa kamu ubah atau hapus sendiri selama masih "Belum".
        </Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
        {/* ===== 1. Tanggal + cari toko ===== */}
        <Text style={styles.section}>1 · TAMBAH TOKO KE TANGGAL</Text>
        <TouchableOpacity style={styles.dateBtn} onPress={() => setCalOpen(true)} activeOpacity={0.85}>
          <AppIcon name="calendar" size={15} color={C.primary} style={{ marginRight: 8 }} />
          <View style={{ flex: 1 }}>
            <Text style={styles.dateLabel}>Tanggal tujuan</Text>
            <Text style={styles.dateValue}>{fmtTanggal(S.dk)}</Text>
          </View>
          <Text style={styles.dateHint}>Ubah</Text>
        </TouchableOpacity>

        <View style={styles.searchBox}>
          <AppIcon name="search" size={16} color={C.inkMuted} style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Cari nama toko (min. 2 huruf)…"
            placeholderTextColor={C.inkFaint}
            value={S.q}
            onChangeText={S.setQ}
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>

        {S.qDeb.length < 2 ? (
          <Text style={styles.hint}>Ketik nama toko, lalu ketuk "Tambah". Tanggal bisa diganti kapan saja untuk toko berikutnya.</Text>
        ) : searching ? (
          <View style={{ padding: 20 }}><IOSSpinner size="small" color={C.primary} /></View>
        ) : results.length === 0 ? (
          <Text style={styles.hint}>Tidak ada toko yang cocok. Tokonya belum terdaftar? Daftarkan lewat menu Toko Baru.</Text>
        ) : (
          results.map((st: any) => {
            const draftRow = S.inDraft(st._id);
            const blocked = !!st.jadwalBulanIni || st.sudahDikunjungi;
            return (
              <View key={st._id} style={[styles.card, blocked && { opacity: 0.6 }]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name} numberOfLines={2}>{st.name}</Text>
                  <View style={styles.badgeRow}>
                    <View style={[styles.badge, { backgroundColor: C.status.neutral.bg }]}>
                      <Text style={[styles.badgeText, { color: C.inkMuted }]}>{st.area}</Text>
                    </View>
                    {st.jadwalBulanIni ? (
                      <View style={[styles.badge, { backgroundColor: C.status.info.bg }]}>
                        <Text style={[styles.badgeText, { color: C.status.info.fg }]}>Sudah di jadwal {fmtShort(st.jadwalBulanIni.dateKey)}</Text>
                      </View>
                    ) : null}
                    {st.sudahDikunjungi ? (
                      <View style={[styles.badge, { backgroundColor: C.chip.danger.bg }]}>
                        <Text style={[styles.badgeText, { color: C.status.danger.fg }]}>sudah dikunjungi</Text>
                      </View>
                    ) : null}
                    {draftRow ? (
                      <View style={[styles.badge, { backgroundColor: C.primaryTint }]}>
                        <Text style={[styles.badgeText, { color: C.primary }]}>Draf {fmtShort(draftRow.dateKey)}</Text>
                      </View>
                    ) : null}
                  </View>
                </View>
                {blocked ? (
                  <Text style={styles.blockedText}>{st.jadwalBulanIni ? "Terjadwal" : "Selesai"}</Text>
                ) : (
                  <TouchableOpacity style={styles.addChip} onPress={() => onAdd(st)} activeOpacity={0.85}>
                    <AppIcon name={draftRow ? "calendar" : "plus"} size={12} color={C.status.success.fg} style={{ marginRight: 3 }} />
                    <Text style={styles.addChipText}>{draftRow ? "Pindah ke sini" : "Tambah"}</Text>
                  </TouchableOpacity>
                )}
              </View>
            );
          })
        )}

        {/* ===== 2. Draf ===== */}
        <Text style={[styles.section, { marginTop: 22 }]}>2 · DRAF ({S.draft.length} TOKO)</Text>
        {S.draft.length === 0 ? (
          <Text style={styles.hint}>Belum ada toko di draf.</Text>
        ) : (
          <>
            {S.draftByDate.map(([dk, items]) => (
              <View key={dk} style={styles.group}>
                <Text style={styles.groupTitle}>{fmtTanggal(dk)} · {items.length} toko</Text>
                {items.map((it) => (
                  <View key={it.storeId} style={styles.row}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowName} numberOfLines={2}>{it.name}</Text>
                      <Text style={styles.rowSub}>{it.area}</Text>
                    </View>
                    <TouchableOpacity style={styles.miniBtn} onPress={() => setMoveTarget({ kind: "draft", id: it.storeId, dateKey: it.dateKey })}>
                      <AppIcon name="calendar" size={13} color={C.primary} />
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.miniBtn, { marginLeft: 6 }]} onPress={() => S.removeDraft(it.storeId)}>
                      <AppIcon name="close" size={14} color={C.status.danger.fg} />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            ))}
            <TouchableOpacity onPress={S.clearDraft}><Text style={styles.clearText}>Kosongkan draf</Text></TouchableOpacity>
          </>
        )}

        {/* ===== 3. Susunan tersimpan ===== */}
        <Text style={[styles.section, { marginTop: 22 }]}>3 · SUSUNAN TERSIMPAN</Text>
        <View style={styles.monthRow}>
          <TouchableOpacity style={styles.arrowBtn} onPress={() => S.setMonthKey(addMonths(S.monthKey, -1))}>
            <Text style={styles.arrowText}>‹</Text>
          </TouchableOpacity>
          <Text style={styles.monthText}>{monthLabel(S.monthKey)}</Text>
          <TouchableOpacity style={styles.arrowBtn} onPress={() => S.setMonthKey(addMonths(S.monthKey, 1))}>
            <Text style={styles.arrowText}>›</Text>
          </TouchableOpacity>
        </View>

        {S.saved === undefined ? (
          <View style={{ padding: 20 }}><IOSSpinner size="small" color={C.primary} /></View>
        ) : S.savedByDate.length === 0 ? (
          <Text style={styles.hint}>Belum ada jadwal susunan di bulan ini.</Text>
        ) : (
          S.savedByDate.map(([dk, rows]) => (
            <View key={dk} style={styles.group}>
              <Text style={styles.groupTitle}>{fmtTanggal(dk)} · {rows.length} toko</Text>
              {rows.map((r: any) => (
                <View key={r._id} style={styles.row}>
                  <TouchableOpacity
                    style={{ flex: 1 }}
                    activeOpacity={0.8}
                    onPress={() => router.push(`/jadwal/${r._id}?dk=${r.dateKey}` as any)}
                  >
                    <Text style={styles.rowName} numberOfLines={2}>{r.storeName}</Text>
                    <Text style={styles.rowSub}>
                      {r.area} · {r.status === "DONE" ? "Selesai" : r.status === "ONGOING" ? "Berjalan" : r.lewat ? "Terlewat" : "Belum"}
                    </Text>
                  </TouchableOpacity>
                  {r.editable ? (
                    S.busyId === r._id ? (
                      <IOSSpinner size="small" color={C.primary} />
                    ) : (
                      <>
                        <TouchableOpacity style={styles.miniBtn} onPress={() => setMoveTarget({ kind: "saved", id: r._id, dateKey: r.dateKey })}>
                          <AppIcon name="calendar" size={13} color={C.primary} />
                        </TouchableOpacity>
                        <TouchableOpacity style={[styles.miniBtn, { marginLeft: 6 }]} onPress={() => confirmHapus(r)}>
                          <AppIcon name="trash" size={13} color={C.status.danger.fg} />
                        </TouchableOpacity>
                      </>
                    )
                  ) : null}
                </View>
              ))}
            </View>
          ))
        )}
      </ScrollView>

      {/* ===== Bilah simpan ===== */}
      {S.draft.length > 0 ? (
        <View style={styles.saveBar}>
          <TouchableOpacity style={[styles.saveBtn, S.saving && { opacity: 0.6 }]} onPress={onSave} disabled={S.saving} activeOpacity={0.85}>
            {S.saving ? <IOSSpinner size="small" color={C.onPrimary} /> : (
              <Text style={styles.saveText}>Simpan jadwal ({S.draft.length} toko)</Text>
            )}
          </TouchableOpacity>
        </View>
      ) : null}

      <DatePickerModal
        visible={calOpen}
        value={S.dk}
        minDate={todayKeyWIB()}
        onClose={() => setCalOpen(false)}
        onPick={(d: string) => { S.setDk(d); setCalOpen(false); }}
      />
      <DatePickerModal
        visible={!!moveTarget}
        value={moveTarget?.dateKey ?? S.dk}
        minDate={todayKeyWIB()}
        onClose={() => setMoveTarget(null)}
        onPick={onPickMove}
      />
    </View>
  );
}

const createStyles = (C: Colors) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  center: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24, backgroundColor: C.bg },
  topbar: {
    backgroundColor: C.surfaceTint, paddingTop: TOP_PAD, paddingHorizontal: 20, paddingBottom: 16,
    borderBottomLeftRadius: 24, borderBottomRightRadius: 24,
    shadowColor: "#101828", shadowOpacity: 0.06, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 3,
  },
  backText: { color: C.primary, fontSize: 15, fontWeight: "700" },
  title: { fontSize: 21, fontWeight: "800", color: C.ink, letterSpacing: -0.2, marginTop: 2 },
  meta: { fontSize: 12, color: C.inkMuted, marginTop: 4, lineHeight: 18 },

  section: { fontSize: 11, fontWeight: "900", color: C.inkMuted, letterSpacing: 0.6, marginBottom: 8 },
  hint: { fontSize: 12.5, color: C.inkMuted, lineHeight: 19, marginTop: 10 },

  dateBtn: { flexDirection: "row", alignItems: "center", backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: R.md, paddingHorizontal: 12, paddingVertical: 10 },
  dateLabel: { fontSize: 10, fontWeight: "800", color: C.inkMuted, letterSpacing: 0.4 },
  dateValue: { fontSize: 13.5, fontWeight: "800", color: C.ink, marginTop: 1 },
  dateHint: { fontSize: 10, fontWeight: "800", color: C.primary, backgroundColor: C.primaryTint, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 },
  searchBox: { flexDirection: "row", alignItems: "center", backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: R.md, paddingHorizontal: 12, marginTop: 10 },
  searchInput: { flex: 1, paddingVertical: 11, fontSize: 15, color: C.ink },

  card: { flexDirection: "row", alignItems: "center", backgroundColor: C.surface, borderRadius: R.lg, padding: 12, marginTop: 10, borderWidth: 1, borderColor: C.border },
  name: { fontSize: 15, fontWeight: "800", color: C.ink },
  badgeRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", marginTop: 5, gap: 6 },
  badge: { borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 },
  badgeText: { fontSize: 10, fontWeight: "800" },
  addChip: { flexDirection: "row", alignItems: "center", backgroundColor: C.status.success.bg, borderWidth: 1, borderColor: C.status.success.border, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 5, marginLeft: 8 },
  addChipText: { fontSize: 10.5, fontWeight: "800", color: C.status.success.fg },
  blockedText: { fontSize: 10.5, fontWeight: "800", color: C.inkMuted, marginLeft: 8 },

  group: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: R.lg, marginTop: 10, overflow: "hidden" },
  groupTitle: { fontSize: 11.5, fontWeight: "900", color: C.ink, backgroundColor: C.surfaceTint, paddingHorizontal: 12, paddingVertical: 8 },
  row: { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: C.border },
  rowName: { fontSize: 14, fontWeight: "800", color: C.ink },
  rowSub: { fontSize: 11, color: C.inkMuted, marginTop: 2 },
  miniBtn: { width: 32, height: 32, borderRadius: 10, backgroundColor: C.surfaceTint, alignItems: "center", justifyContent: "center", marginLeft: 8 },
  clearText: { fontSize: 12, fontWeight: "800", color: C.status.danger.fg, textAlign: "center", marginTop: 12 },

  monthRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: R.md, paddingHorizontal: 6, paddingVertical: 6 },
  arrowBtn: { width: 36, height: 32, alignItems: "center", justifyContent: "center", borderRadius: 8, backgroundColor: C.surfaceTint },
  arrowText: { fontSize: 20, fontWeight: "800", color: C.primary, marginTop: -2 },
  monthText: { fontSize: 14, fontWeight: "800", color: C.ink },

  saveBar: { position: "absolute", left: 0, right: 0, bottom: 0, padding: 16, backgroundColor: C.bg, borderTopWidth: 1, borderTopColor: C.border },
  saveBtn: { backgroundColor: C.primary, borderRadius: R.md, paddingVertical: 14, alignItems: "center" },
  saveText: { color: C.onPrimary, fontSize: 15, fontWeight: "800" },

  emptyTitle: { fontSize: 16, fontWeight: "800", color: C.ink, textAlign: "center" },
  linkBtn: { marginTop: 16, backgroundColor: C.primary, borderRadius: R.md, paddingHorizontal: 24, paddingVertical: 12 },
  linkBtnText: { color: C.onPrimary, fontWeight: "800" },
});
