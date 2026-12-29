import GlobalHeader from "../../components/GlobalHeader";
import IOSSpinner from "../../components/IOSSpinner";
import { useState } from "react";
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, Alert, Image, KeyboardAvoidingView, Platform } from "react-native";
import { ZoomImage } from "../../components/ImageViewer";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery, useMutation, useAction } from "convex/react";
import * as ImagePicker from "expo-image-picker";
import { File } from "expo-file-system";
import { fetch as expoFetch } from "expo/fetch";
import { api } from "../../../convex/_generated/api";
import { TOP_PAD } from "../../lib/layout";

import { useColors, useStyles } from "../../lib/themeContext";
import type { Colors } from "../../lib/colors";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const DOW = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const pad = (n: number) => String(n).padStart(2, "0");
const keyOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export default function FollowUp() {
  const C = useColors();
  const styles = useStyles(createStyles);
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const list = useQuery(api.piutang.listActive, {}) as any;
  const completeTask = useAction(api.piutang.completeTask);
  const generateUploadUrl = useMutation(api.files.generateUploadUrl);

  const task = (list ?? []).find((t: any) => t._id === id);

  const [hasil, setHasil] = useState("");
  const [promiseDate, setPromiseDate] = useState("");
  const [payMethod, setPayMethod] = useState("");
  const [notes, setNotes] = useState("");
  const [shot, setShot] = useState<{ uri: string; mime: string } | null>(null);
  const [shotId, setShotId] = useState("");
  const [busy, setBusy] = useState(false);

  // kalender janji bayar
  const [showCal, setShowCal] = useState(false);
  const [calCursor, setCalCursor] = useState(new Date());

  if (!task) {
    return (
      <View style={styles.center}>
        {list === undefined ? <IOSSpinner size="large" color={C.primary} /> : (
          <>
            <Text style={styles.emptyTitle}>Tugas sudah dikerjakan / tidak ditemukan</Text>
            <TouchableOpacity style={styles.btnOutline} onPress={() => router.back()}>
              <Text style={styles.btnOutlineText}>Kembali</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    );
  }

  const rupiah = (n: any) => (n == null || isNaN(n) ? "-" : "Rp" + n.toLocaleString("id-ID"));

  // Bukti yang sudah diupload petugas (status INPG) — tetap ditampilkan saat tugas dibuka ulang.
  const existingUrl: string | null = task.photoUrl ?? null;
  const existingShotId: string = task.screenshot ?? "";

  const takeShot = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Izin Galeri", "Aktifkan izin galeri untuk memilih screenshot WA.");
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"] as any, quality: 0.6 });
    if (res.canceled) return;
    const asset = res.assets[0];
    setShot({ uri: asset.uri, mime: asset.mimeType ?? "image/jpeg" });
  };

  const uploadShot = async (): Promise<string | undefined> => {
    if (!shot) return undefined;
    const url = await generateUploadUrl();
    const file = new File(shot.uri);
    const up = await expoFetch(url, {
      method: "POST",
      headers: { "Content-Type": shot.mime },
      body: file,
    });
    if (!up.ok) throw new Error("Upload screenshot gagal (" + up.status + ").");
    const json: any = await up.json();
    return json.storageId;
  };

  const onSave = async () => {
    if (!hasil) { Alert.alert("Hasil", "Pilih hasil follow-up dulu."); return; }
    if (hasil === "janji_bayar" && !promiseDate) { Alert.alert("Janji Bayar", "Pilih tanggal janji bayar."); return; }
    if ((hasil === "lunas" || hasil === "cicil") && !payMethod) { Alert.alert("Metode", "Pilih Tunai / Transfer."); return; }
    // Screenshot WA WAJIB untuk semua hasil
    if (!shot && !shotId && !existingUrl) { Alert.alert("Screenshot WA", "Lampirkan screenshot WhatsApp dulu — wajib untuk semua hasil."); return; }
    setBusy(true);
    try {
      let screenshot: string | undefined;
      if (shot && !shotId) {
        screenshot = await uploadShot();
        setShotId(screenshot ?? "");
      }
      const r: any = await completeTask({
        taskId: id as any,
        hasil: hasil as any,
        promiseDate: hasil === "janji_bayar" ? promiseDate : undefined,
        payMethod: (hasil === "lunas" || hasil === "cicil") ? (payMethod as any) : undefined,
        notes: notes || undefined,
        screenshot: screenshot || shotId || existingShotId || undefined,
      });
      // Data sudah tersimpan di aplikasi. Kegagalan tulis-balik ke Sheets (best-effort) tidak ditampilkan ke petugas.
      if (r?.sheetOk === false) console.warn("[follow-up] tulis balik ke Google Sheets gagal");
      Alert.alert("Selesai ✅", "Data sudah terekam.");
      router.back();
    } catch (e: any) {
      Alert.alert("Gagal", e?.message ?? "Coba lagi.");
    } finally {
      setBusy(false);
    }
  };

  const y = calCursor.getFullYear();
  const m = calCursor.getMonth();
  const firstDow = new Date(y, m, 1).getDay();
  const totalDays = new Date(y, m + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array.from({ length: firstDow }, () => null),
    ...Array.from({ length: totalDays }, (_, i) => i + 1),
  ];
  const todayKey = keyOf(new Date());

  return (
    <View style={styles.screen}>
      <GlobalHeader title="Follow-up Piutang" subtitle={<>{task.storeName} • {task.area}</>}
        desktop={
      <View style={styles.topbar}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backText}>‹ Kembali</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Follow-up Piutang</Text>
        <Text style={styles.meta}>{task.storeName} • {task.area}</Text>
      </View>
        }
      />

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <ScrollView
          contentContainerStyle={{ padding: 16, paddingBottom: 24 }}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.summaryCard}>
            <Text style={styles.sumLabel}>SISA TAGIHAN</Text>
            <Text style={styles.sumBig}>{rupiah(task.piutang)}</Text>
            <Text style={styles.sumSub}>Total {rupiah(task.total)} • Sudah cicil {rupiah(task.cicil)} • Retur {rupiah(task.retur)}{task.usia != null ? ` • Usia ${task.usia} hari` : ""}</Text>
          </View>


          <Text style={styles.label}>HASIL FOLLOW-UP *</Text>
          <View style={styles.chipRow}>
            {[["janji_bayar", "Janji Bayar"], ["lunas", "Lunas"], ["cicil", "Cicil"], ["no_respon", "No Respon"]].map(([k, lbl]: any) => {
              const on = hasil === k;
              return (
                <TouchableOpacity key={k} style={[styles.chip, on && styles.chipActive]} onPress={() => setHasil(k)}>
                  <Text style={[styles.chipText, on && styles.chipTextActive]}>{lbl}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {hasil === "janji_bayar" ? (
            <>
              <Text style={styles.label}>TANGGAL JANJI BAYAR *</Text>
              <TouchableOpacity style={styles.dateBtn} onPress={() => setShowCal(!showCal)}>
                <Text style={[styles.dateText, !promiseDate && { color: C.inkMuted }]}>
                  {promiseDate ? "📅 " + promiseDate : "📅 Pilih tanggal"}
                </Text>
              </TouchableOpacity>
              {showCal ? (
                <View style={styles.calBox}>
                  <View style={styles.calHead}>
                    <TouchableOpacity onPress={() => setCalCursor(new Date(y, m - 1, 1))}>
                      <Text style={styles.calNav}>◀</Text>
                    </TouchableOpacity>
                    <Text style={styles.calTitle}>{MONTHS[m]} {y}</Text>
                    <TouchableOpacity onPress={() => setCalCursor(new Date(y, m + 1, 1))}>
                      <Text style={styles.calNav}>▶</Text>
                    </TouchableOpacity>
                  </View>
                  <View style={styles.calDowRow}>
                    {DOW.map((d) => <Text key={d} style={styles.calDow}>{d}</Text>)}
                  </View>
                  <View style={styles.calGrid}>
                    {cells.map((c, i) => {
                      if (c === null) return <View key={i} style={styles.calCell} />;
                      const d = new Date(y, m, c);
                      const k = keyOf(d);
                      const isSel = k === promiseDate;
                      const isPast = k < todayKey;
                      return (
                        <TouchableOpacity
                          key={i}
                          style={[styles.calCell, isSel && styles.calCellSel]}
                          onPress={() => { setPromiseDate(k); setShowCal(false); }}
                          disabled={isPast}
                        >
                          <Text style={[styles.calDay, isSel && styles.calDaySel, isPast && styles.calDayPast]}>{c}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              ) : null}
            </>
          ) : null}

          {hasil === "lunas" || hasil === "cicil" ? (
            <>
              <Text style={styles.label}>METODE BAYAR *</Text>
              <View style={styles.chipRow}>
                {[["tunai", "Tunai"], ["transfer", "Transfer"]].map(([k, lbl]: any) => {
                  const on = payMethod === k;
                  return (
                    <TouchableOpacity key={k} style={[styles.chip, on && styles.chipActive]} onPress={() => setPayMethod(k)}>
                      <Text style={[styles.chipText, on && styles.chipTextActive]}>{lbl}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>
          ) : null}

          <Text style={styles.label}>CATATAN</Text>
          <TextInput style={[styles.input, styles.inputMultiline]} value={notes} onChangeText={setNotes} placeholder="Catatan singkat hasil follow-up" multiline />

          <Text style={styles.label}>SCREENSHOT WHATSAPP *</Text>
          <Text style={styles.shotHint}>Wajib dilampirkan untuk semua hasil (bukti percakapan WA).</Text>
          {shot || existingUrl ? (
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 6 }}>
              <ZoomImage source={{ uri: (shot?.uri ?? existingUrl) as string }} style={styles.shotThumb} />
              {shot ? (
                <TouchableOpacity style={styles.shotRemove} onPress={() => { setShot(null); setShotId(""); }}>
                  <Text style={styles.shotRemoveText}>✕ Hapus</Text>
                </TouchableOpacity>
              ) : (
                <Text style={styles.shotOk}>✓ Bukti dari petugas sudah terlampir</Text>
              )}
            </View>
          ) : null}
          <TouchableOpacity
            style={[styles.shotBtn, !shot && !shotId && !existingUrl && styles.shotBtnRequired]}
            onPress={takeShot}
          >
            <Text style={styles.shotBtnText}>
              {shot ? "🖼 Ganti Screenshot WA" : "🖼 Pilih Screenshot WA dari Galeri"}
            </Text>
          </TouchableOpacity>
        </ScrollView>

        <View style={styles.footer}>
          <TouchableOpacity style={[styles.btnPrimary, busy && { opacity: 0.6 }]} onPress={onSave} disabled={busy}>
            <Text style={styles.btnText}>{busy ? "Menyimpan..." : "Selesai Follow-up"}</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const createStyles = (C: Colors) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  center: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24 },
  topbar: {
    backgroundColor: C.surfaceTint,
    paddingTop: TOP_PAD,
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    shadowColor: "#101828",
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  backBtn: { alignSelf: "flex-start" },
  backText: { color: C.primary, fontSize: 15, fontWeight: "700" },
  title: { fontSize: 21, fontWeight: "800", color: C.ink, letterSpacing: -0.2, marginTop: 2 },
  meta: { fontSize: 13, color: C.inkMuted, marginTop: 3, lineHeight: 18 },
  label: { fontSize: 12, fontWeight: "800", color: C.inkMuted, marginTop: 18, marginBottom: 8, textTransform: "uppercase", letterSpacing: 0.4 },
  shotHint: { fontSize: 12, color: C.status.danger.fg, fontWeight: "600", marginTop: -4, marginBottom: 8 },
  summaryCard: { backgroundColor: C.dangerTint, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: C.status.danger.border },
  sumLabel: { fontSize: 11, fontWeight: "800", color: C.status.danger.fg, textTransform: "uppercase", letterSpacing: 0.5 },
  sumBig: { fontSize: 24, fontWeight: "900", color: C.primary, marginTop: 2 },
  sumSub: { fontSize: 12, color: C.status.warning.fg, marginTop: 4 },
  chipRow: { flexDirection: "row", flexWrap: "wrap" },
  chip: { borderWidth: 1, borderColor: C.status.neutral.border, borderRadius: 18, paddingHorizontal: 16, paddingVertical: 9, marginRight: 8, marginBottom: 6, backgroundColor: C.card },
  chipActive: { backgroundColor: C.primary, borderColor: C.primary },
  chipText: { fontSize: 13, color: C.inkSoft, fontWeight: "700" },
  chipTextActive: { color: C.onPrimary },
  dateBtn: { backgroundColor: C.card, borderWidth: 1, borderColor: C.status.neutral.border, borderRadius: 12, padding: 14 },
  dateText: { fontSize: 15, color: C.ink0, fontWeight: "700" },
  calBox: { backgroundColor: C.card, borderRadius: 14, borderWidth: 1, borderColor: C.divider, padding: 12, marginTop: 8 },
  calHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 8, marginBottom: 8 },
  calNav: { fontSize: 16, color: C.primary, fontWeight: "800", padding: 6 },
  calTitle: { fontSize: 14, fontWeight: "800", color: C.ink0 },
  calDowRow: { flexDirection: "row" },
  calDow: { width: "14.28%", textAlign: "center", fontSize: 10, color: C.inkMuted, fontWeight: "700", paddingVertical: 4 },
  calGrid: { flexDirection: "row", flexWrap: "wrap" },
  calCell: { width: "14.28%", alignItems: "center", paddingVertical: 6 },
  calCellSel: { backgroundColor: C.primary, borderRadius: 18, width: 36, height: 36, justifyContent: "center", alignSelf: "center", alignItems: "center" },
  calDay: { fontSize: 13, color: C.ink0 },
  calDaySel: { color: C.onPrimary, fontWeight: "800" },
  calDayPast: { color: C.status.neutral.border },
  input: { backgroundColor: C.card, borderWidth: 1, borderColor: C.status.neutral.border, borderRadius: 12, padding: 13, fontSize: 15, color: C.ink0 },
  inputMultiline: { minHeight: 80, textAlignVertical: "top" },
  shotThumb: { width: 84, height: 84, borderRadius: 12 },
  shotRemove: { marginLeft: 12 },
  shotRemoveText: { color: C.primary, fontWeight: "700", fontSize: 13 },
  shotOk: { marginLeft: 12, color: C.status.success.fg, fontWeight: "700", fontSize: 13, flexShrink: 1 },
  shotBtn: { backgroundColor: C.dangerTint, borderWidth: 1, borderColor: C.status.danger.border, borderRadius: 12, padding: 14, alignItems: "center" },
  shotBtnRequired: { borderColor: C.primary, borderWidth: 1.5 },
  shotBtnText: { color: C.dangerDeep, fontWeight: "800", fontSize: 14 },
  footer: { padding: 16, paddingTop: 8, backgroundColor: C.card, borderTopWidth: 1, borderTopColor: C.hairline },
  btnPrimary: { backgroundColor: C.primary, borderRadius: 14, padding: 17, alignItems: "center" },
  btnText: { color: C.onPrimary, fontSize: 16, fontWeight: "800" },
  btnOutline: { borderWidth: 1, borderColor: C.primary, borderRadius: 12, padding: 14, paddingHorizontal: 30, marginTop: 14 },
  btnOutlineText: { color: C.primary, fontWeight: "800", fontSize: 15 },
  emptyTitle: { fontSize: 15, fontWeight: "700", color: C.ink3, textAlign: "center" },
});
