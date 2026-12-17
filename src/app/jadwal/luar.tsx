import IOSSpinner from "../../components/IOSSpinner";
import { useEffect, useState } from "react";
import { View, Text, TextInput, TouchableOpacity, StyleSheet, FlatList, Alert, Modal, Pressable, KeyboardAvoidingView, Platform } from "react-native";
import { useRouter } from "expo-router";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import AppIcon from "../../components/AppIcon";
import DatePickerModal from "../../components/DatePickerModal";
import { theme } from "../../lib/theme";
import { toFriendlyError } from "../../lib/msg";
import { TOP_PAD } from "../../lib/layout";

import { useColors, useStyles } from "../../lib/themeContext";
import type { Colors } from "../../lib/colors";
const { radius: R } = theme;
const BULAN_SHORT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const pad2 = (n: number) => String(n).padStart(2, "0");
const todayKeyWIB = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);

function fmtShort(dk?: string | null) {
  if (!dk) return "-";
  const [, m, d] = dk.split("-").map(Number);
  return `${pad2(d)} ${BULAN_SHORT[m - 1]}`;
}

function fmtTanggal(dk: string) {
  const [y, m, d] = dk.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const hari = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"][dt.getUTCDay()];
  return `${hari}, ${pad2(d)} ${BULAN_SHORT[m - 1]} ${y}`;
}

// ==========================================================================
// TAMBAH TOKO DI LUAR JADWAL
//
// HANYA MENAMBAH baris ke jadwal — tidak memaksa check-in. Dulu layar ini
// langsung memulai kunjungan (butuh GPS & radius toko), sehingga sales tidak
// bisa menyiapkan rencana kunjungan tambahan. Check-in sekarang dilakukan
// kapan saja dari kartu SPK toko tersebut.
// ==========================================================================
export default function TambahLuarJadwal() {
  const C = useColors();
  const styles = useStyles(createStyles);
  const router = useRouter();
  const [q, setQ] = useState("");
  const [qDeb, setQDeb] = useState("");
  const [dk, setDk] = useState(todayKeyWIB());
  const [calOpen, setCalOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const addAdHoc = useMutation(api.jadwal.addAdHocSchedule);

  // ===== Kunjungan ulang (toko sudah dikunjungi / sudah terjadwal bulan ini) =====
  // Sales → mengajukan ke supervisor. Supervisor/owner → langsung menambah.
  const viewer = useQuery(api.users.viewer) as any;
  const isManager = viewer?.role === "supervisor" || viewer?.role === "owner";
  const requestUlang = useMutation(api.jadwalUlang.request);
  const addUlangDirect = useMutation(api.jadwalUlang.addDirect);
  const [ulangStore, setUlangStore] = useState<any>(null);
  const [ulangReason, setUlangReason] = useState("");
  const [ulangBusy, setUlangBusy] = useState(false);

  const openUlang = (store: any) => { setUlangReason(""); setUlangStore(store); };

  const submitUlang = async () => {
    if (!ulangStore) return;
    const alasan = ulangReason.trim();
    if (alasan.length < 3) {
      Alert.alert("Alasan wajib diisi", "Ketik alasan kenapa toko ini perlu dikunjungi lagi bulan ini.");
      return;
    }
    setUlangBusy(true);
    try {
      if (isManager) {
        const res: any = await addUlangDirect({ storeId: ulangStore._id, dateKey: dk, reason: alasan });
        setUlangStore(null);
        Alert.alert(
          "Kunjungan ulang ditambahkan ✅",
          `"${ulangStore.name}" masuk ke jadwal ${fmtTanggal(dk)}.`,
          [
            { text: "Nanti", style: "cancel" },
            { text: "Buka kartu", onPress: () => router.push(`/jadwal/${res.scheduleId}?dk=${dk}` as any) },
          ]
        );
      } else {
        await requestUlang({ storeId: ulangStore._id, dateKey: dk, reason: alasan });
        setUlangStore(null);
        Alert.alert(
          "Pengajuan terkirim ✅",
          `Pengajuan kunjungan ulang "${ulangStore.name}" untuk ${fmtTanggal(dk)} dikirim ke supervisor. Toko masuk ke jadwal setelah disetujui, kamu akan dapat notifikasi.`
        );
      }
    } catch (e: any) {
      Alert.alert("Gagal", toFriendlyError(e));
    } finally {
      setUlangBusy(false);
    }
  };

  // tunggu 500 ms setelah berhenti mengetik, baru cari ke server
  useEffect(() => {
    const t = setTimeout(() => setQDeb(q.trim()), 500);
    return () => clearTimeout(t);
  }, [q]);

  const results = useQuery(
    api.jadwal.searchStores,
    qDeb.length >= 2 ? { q: qDeb, limit: 20, dateKey: dk } : "skip"
  ) as any;

  const back = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/jadwal" as any);
  };

  const doAdd = async (store: any) => {
    setBusyId(store._id);
    try {
      const res: any = await addAdHoc({
        storeId: store._id,
        dateKey: dk,
      });
      Alert.alert(
        "Toko ditambahkan ✅",
        `"${store.name}" masuk ke jadwal ${fmtTanggal(res?.dateKey ?? dk)}.\n\nCheck-in bisa dilakukan nanti dari kartu SPK toko ini — tidak harus sekarang.`,
        [
          { text: "Nanti", style: "cancel" },
          { text: "Buka kartu", onPress: () => router.push(`/jadwal/${res.scheduleId}?dk=${res.dateKey}` as any) },
        ]
      );
    } catch (e: any) {
      Alert.alert("Gagal menambahkan", toFriendlyError(e));
    } finally {
      setBusyId(null);
    }
  };

  const onPick = (store: any) => {
    if (store.jadwalBulanIni) {
      Alert.alert(
        "Sudah ada di jadwal",
        `"${store.name}" sudah dijadwalkan pada ${store.jadwalBulanIni.tanggal}.\n\n` +
        `Mau dipindah? Buka kartu SPK-nya lalu ajukan geser tanggal.\n` +
        `Mau kunjungan tambahan di bulan yang sama? ` +
        (isManager ? "Tambahkan sebagai kunjungan ulang." : "Ajukan kunjungan ulang ke supervisor."),
        [
          { text: "Tutup", style: "cancel" },
          {
            text: "Buka kartu",
            onPress: () => router.push(`/jadwal/${store.jadwalBulanIni.scheduleId}?dk=${store.jadwalBulanIni.dateKey}` as any),
          },
          { text: isManager ? "Kunjungan ulang" : "Ajukan kunjungan ulang", onPress: () => openUlang(store) },
        ]
      );
      return;
    }
    if (store.sudahDikunjungi) {
      Alert.alert(
        "Sudah dikunjungi bulan ini",
        `"${store.name}" sudah dikunjungi ${store.kunjunganBulanIni}x bulan ini.\n\n` +
        (isManager
          ? "Kamu bisa menambahkannya lagi sebagai kunjungan ulang."
          : "Mau kunjungan lagi? Kirim pengajuan ke supervisor beserta alasannya."),
        [
          { text: "Tutup", style: "cancel" },
          { text: isManager ? "Kunjungan ulang" : "Ajukan kunjungan ulang", onPress: () => openUlang(store) },
        ]
      );
      return;
    }
    Alert.alert(
      "Tambah ke jadwal?",
      `"${store.name}" akan ditambahkan ke jadwal ${fmtTanggal(dk)}.\n\nBelum check-in — check-in dilakukan nanti dari kartu SPK.`,
      [
        { text: "Batal", style: "cancel" },
        { text: "Tambahkan", onPress: () => doAdd(store) },
      ]
    );
  };

  const renderItem = ({ item }: any) => {
    const busy = busyId === item._id;
    const blocked = !!item.jadwalBulanIni || item.sudahDikunjungi;
    return (
      <TouchableOpacity
        style={[styles.card, blocked && { opacity: 0.6 }]}
        activeOpacity={0.85}
        disabled={busy}
        onPress={() => onPick(item)}
      >
        <View style={{ flex: 1 }}>
          <Text style={styles.name} numberOfLines={2}>{item.name}</Text>
          <View style={styles.badgeRow}>
            <View style={[styles.badge, { backgroundColor: C.status.neutral.bg }]}>
              <Text style={[styles.badgeText, { color: C.inkMuted }]}>{item.area}</Text>
            </View>
            {item.jadwalBulanIni ? (
              <View style={[styles.badge, { backgroundColor: C.status.info.bg, marginLeft: 6 }]}>
                <Text style={[styles.badgeText, { color: C.status.info.fg }]}>
                  Sudah di jadwal {fmtShort(item.jadwalBulanIni.dateKey)}
                </Text>
              </View>
            ) : null}
            {item.sudahDikunjungi ? (
              <View style={[styles.badge, { backgroundColor: C.chip.danger.bg, marginLeft: 6 }]}>
                <Text style={[styles.badgeText, { color: C.status.danger.fg }]}>sudah dikunjungi</Text>
              </View>
            ) : null}
            {!item.lat ? (
              <View style={[styles.badge, { backgroundColor: C.chip.warning.bg, marginLeft: 6 }]}>
                <Text style={[styles.badgeText, { color: C.status.warning.fg }]}>tanpa koordinat</Text>
              </View>
            ) : null}
          </View>
          {item.address ? <Text style={styles.addr} numberOfLines={2}>{item.address}</Text> : null}
        </View>
        {busy ? (
          <IOSSpinner size="small" color={C.primary} />
        ) : blocked ? (
          <Text style={styles.blockedText}>{item.jadwalBulanIni ? "Terjadwal" : "Selesai"}{"\n"}Kunjungan ulang ›</Text>
        ) : (
          <View style={styles.addChip}>
            <AppIcon name="plus" size={12} color={C.status.success.fg} style={{ marginRight: 3 }} />
            <Text style={styles.addChipText}>Tambah</Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.screen}>
      <View style={styles.topbar}>
        <TouchableOpacity onPress={back}><Text style={styles.backText}>‹ Kembali</Text></TouchableOpacity>
        <Text style={styles.title}>Tambah Toko di Luar Jadwal</Text>
        <Text style={styles.meta}>
          Toko ditambahkan sebagai rencana kunjungan. Check-in tidak wajib sekarang — lakukan nanti dari kartu SPK.
        </Text>
      </View>

      <View style={styles.controls}>
        <TouchableOpacity style={styles.dateBtn} onPress={() => setCalOpen(true)} activeOpacity={0.85}>
          <AppIcon name="calendar" size={15} color={C.primary} style={{ marginRight: 8 }} />
          <View style={{ flex: 1 }}>
            <Text style={styles.dateLabel}>Tanggal tujuan</Text>
            <Text style={styles.dateValue}>{fmtTanggal(dk)}</Text>
          </View>
          <Text style={styles.dateHint}>Ubah</Text>
        </TouchableOpacity>

        <View style={styles.searchBox}>
          <AppIcon name="search" size={16} color={C.inkMuted} style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Cari nama toko (min. 2 huruf)…"
            placeholderTextColor={C.inkFaint}
            value={q}
            onChangeText={setQ}
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>
      </View>

      {qDeb.length < 2 ? (
        <View style={styles.center}>
          <Text style={styles.emptyTitle}>Cari toko yang mau ditambahkan</Text>
          <Text style={styles.emptySub}>
            Ketik minimal 2 huruf. Toko diambil dari master Kelola Toko sesuai area kamu. Belum punya tokonya?
            Daftarkan dulu lewat menu Toko Baru.
          </Text>
          <TouchableOpacity style={styles.newStoreBtn} onPress={() => router.push("/toko-baru" as any)}>
            <AppIcon name="plus" size={14} color={C.primary} style={{ marginRight: 6 }} />
            <Text style={styles.newStoreText}>Daftarkan toko baru</Text>
          </TouchableOpacity>
        </View>
      ) : results === undefined ? (
        <View style={styles.center}><IOSSpinner size="large" color={C.primary} /></View>
      ) : (results as any[]).length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.emptyTitle}>Tidak ada toko yang cocok</Text>
          <Text style={styles.emptySub}>Kalau tokonya baru, daftarkan dulu lewat tombol di bawah.</Text>
          <TouchableOpacity style={styles.newStoreBtn} onPress={() => router.push("/toko-baru" as any)}>
            <AppIcon name="plus" size={14} color={C.primary} style={{ marginRight: 6 }} />
            <Text style={styles.newStoreText}>Daftarkan toko baru</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={results as any[]}
          keyExtractor={(it: any) => it._id}
          renderItem={renderItem}
          contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled"
        />
      )}

      {/* ===== Pop-up pengajuan kunjungan ulang ===== */}
      <Modal visible={!!ulangStore} transparent animationType="fade" onRequestClose={() => { if (!ulangBusy) setUlangStore(null); }}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <Pressable style={styles.modalBg} onPress={() => !ulangBusy && setUlangStore(null)}>
            <Pressable style={styles.modalCard} onPress={() => {}}>
              <Text style={styles.modalTitle}>{isManager ? "Tambah kunjungan ulang" : "Ajukan kunjungan ulang"}</Text>
              <Text style={styles.modalSub}>{ulangStore?.name} • {fmtTanggal(dk)}</Text>
              <Text style={styles.modalHint}>
                {isManager
                  ? "Toko ini sudah dikunjungi / terjadwal bulan ini. Ketik alasannya, lalu toko langsung masuk ke jadwal."
                  : "Toko ini sudah dikunjungi / terjadwal bulan ini, jadi butuh persetujuan supervisor. Ketik alasannya — toko masuk ke jadwal setelah disetujui."}
              </Text>
              <TextInput
                style={styles.modalInput}
                placeholder="Contoh: toko minta restock mendadak"
                placeholderTextColor={C.inkFaint}
                value={ulangReason}
                onChangeText={setUlangReason}
                multiline
                maxLength={300}
                autoFocus
              />
              <View style={styles.modalFoot}>
                <TouchableOpacity style={styles.modalGhost} onPress={() => setUlangStore(null)} disabled={ulangBusy}>
                  <Text style={styles.modalGhostText}>Batal</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modalPrimary, (ulangBusy || ulangReason.trim().length < 3) && { opacity: 0.5 }]}
                  onPress={submitUlang}
                  disabled={ulangBusy || ulangReason.trim().length < 3}
                >
                  <Text style={styles.modalPrimaryText}>
                    {ulangBusy ? "Mengirim…" : isManager ? "Tambahkan" : "Kirim pengajuan"}
                  </Text>
                </TouchableOpacity>
              </View>
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      <DatePickerModal
        visible={calOpen}
        value={dk}
        minDate={todayKeyWIB()}
        onClose={() => setCalOpen(false)}
        onPick={(d: string) => { setDk(d); setCalOpen(false); }}
      />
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
  backText: { color: C.primary, fontSize: 15, fontWeight: "700" },
  title: { fontSize: 21, fontWeight: "800", color: C.ink, letterSpacing: -0.2, marginTop: 2 },
  meta: { fontSize: 12, color: C.inkMuted, marginTop: 4, lineHeight: 18 },

  controls: { paddingHorizontal: 16, paddingTop: 12 },
  dateBtn: {
    flexDirection: "row", alignItems: "center", backgroundColor: C.surface,
    borderWidth: 1, borderColor: C.border, borderRadius: R.md, paddingHorizontal: 12, paddingVertical: 10,
  },
  dateLabel: { fontSize: 10, fontWeight: "800", color: C.inkMuted, letterSpacing: 0.4 },
  dateValue: { fontSize: 13.5, fontWeight: "800", color: C.ink, marginTop: 1 },
  dateHint: { fontSize: 10, fontWeight: "800", color: C.primary, backgroundColor: C.primaryTint, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 },

  searchBox: {
    flexDirection: "row", alignItems: "center", backgroundColor: C.surface,
    borderWidth: 1, borderColor: C.border, borderRadius: R.md,
    paddingHorizontal: 12, marginTop: 10,
  },
  searchInput: { flex: 1, paddingVertical: 11, fontSize: 15, color: C.ink },

  card: { flexDirection: "row", alignItems: "center", backgroundColor: C.surface, borderRadius: R.lg, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: C.border },
  name: { fontSize: 15, fontWeight: "800", color: C.ink },
  badgeRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", marginTop: 5 },
  badge: { borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 },
  badgeText: { fontSize: 10, fontWeight: "800" },
  addr: { fontSize: 11, color: C.inkMuted, marginTop: 4, lineHeight: 16 },
  addChip: { flexDirection: "row", alignItems: "center", backgroundColor: C.status.success.bg, borderWidth: 1, borderColor: C.status.success.border, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 5, marginLeft: 8 },
  addChipText: { fontSize: 10.5, fontWeight: "800", color: C.status.success.fg },
  blockedText: { fontSize: 10.5, fontWeight: "800", color: C.inkMuted, marginLeft: 8 },

  emptyTitle: { fontSize: 16, fontWeight: "800", color: C.ink, textAlign: "center" },
  emptySub: { fontSize: 13, color: C.inkMuted, lineHeight: 19, textAlign: "center", marginTop: 8 },
  newStoreBtn: { flexDirection: "row", alignItems: "center", marginTop: 16, backgroundColor: C.card, borderWidth: 1, borderColor: C.status.danger.border, borderRadius: R.md, paddingHorizontal: 14, paddingVertical: 10 },
  modalBg: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "center", padding: 24 },
  modalCard: { backgroundColor: C.surface, borderRadius: R.lg, padding: 18 },
  modalTitle: { fontSize: 17, fontWeight: "800", color: C.ink },
  modalSub: { fontSize: 13, fontWeight: "700", color: C.primary, marginTop: 4 },
  modalHint: { fontSize: 12, color: C.inkMuted, lineHeight: 18, marginTop: 8 },
  modalInput: {
    marginTop: 12, minHeight: 84, textAlignVertical: "top", borderWidth: 1, borderColor: C.border,
    borderRadius: R.md, padding: 12, fontSize: 14, color: C.ink, backgroundColor: C.bg,
  },
  modalFoot: { flexDirection: "row", justifyContent: "flex-end", marginTop: 14 },
  modalGhost: { paddingHorizontal: 14, paddingVertical: 10 },
  modalGhostText: { fontSize: 13.5, fontWeight: "800", color: C.inkMuted },
  modalPrimary: { backgroundColor: C.primary, borderRadius: R.md, paddingHorizontal: 16, paddingVertical: 10, marginLeft: 6 },
  modalPrimaryText: { fontSize: 13.5, fontWeight: "800", color: "#fff" },
  newStoreText: { fontSize: 12.5, fontWeight: "800", color: C.status.danger.fg },
});
