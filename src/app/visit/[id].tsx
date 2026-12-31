import GlobalHeader from "../../components/GlobalHeader";
import { tgl } from "../../../convex/lib/tgl";
import IOSSpinner from "../../components/IOSSpinner";
import { useEffect, useState } from "react";
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, Alert, Image, Modal } from "react-native";
import { ZoomImage } from "../../components/ImageViewer";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery, useMutation } from "convex/react";
import { useConvexAuth } from "@convex-dev/auth/react";
import * as Location from "expo-location";
import * as ImagePicker from "expo-image-picker";
import { File } from "expo-file-system";
import { fetch as expoFetch } from "expo/fetch";
import { api } from "../../../convex/_generated/api";
import { awetkanFoto, bacaDraft, hapusDraft, simpanDraft } from "../../lib/draftKunjungan";
import BrandFoto from "../../components/BrandFoto";
import VoiceNoteInput from "../../components/VoiceNoteInput";
import { kompres } from "../../lib/draftKunjungan";
import CleanAlert from "../../components/CleanAlert";
import { toFriendlyError } from "../../lib/msg";
import { TOP_PAD } from "../../lib/layout";
import SaranProduk from "../../components/SaranProduk";

import { useColors, useStyles } from "../../lib/themeContext";
import type { Colors } from "../../lib/colors";
const rupiah = (n?: any) => (n == null || isNaN(n) ? "-" : "Rp" + Number(n).toLocaleString("id-ID"));

const MET_LIST = [
  { key: "owner", label: "Owner" },
  { key: "karyawan", label: "Karyawan" },
  { key: "pic", label: "PIC" },
  { key: "keluarga", label: "Keluarga" },
  { key: "toko_tutup", label: "Toko Tutup" },
];
const REASON_LIST = [
  { key: "stok_cukup", label: "Stok masih cukup" },
  { key: "baru_order", label: "Baru order trip lalu" },
  { key: "kalah_harga", label: "Kalah harga" },
  { key: "harga_dipelajari", label: "Harga masih dipelajari" },
  { key: "owner_tidak_ada", label: "Owner tidak di tempat" },
  { key: "piutang", label: "Masih ada piutang" },
];
const PAY_LIST = [
  { key: "Y", label: "Ya, bayar" },
  { key: "T", label: "Tidak bayar" },
  { key: "N", label: "Tidak ada piutang" },
];
const ALASAN_BAYAR = ["Janji bayar", "Belum jatuh tempo", "Owner tidak di tempat", "Uang belum tersedia", "Nota belum cocok"];
const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const DOW = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

// ===== Dropdown pilihan (modal) =====
function Dropdown({ label, value, options, onChange }: any) {
  const C = useColors();
  const styles = useStyles(createStyles);
  const [open, setOpen] = useState(false);
  const sel = options.find((o: any) => o.key === value);
  return (
    <>
      <TouchableOpacity style={styles.ddBtn} onPress={() => setOpen(true)}>
        <Text style={[styles.ddText, !sel && { color: C.inkMuted }, { flex: 1 }]} numberOfLines={1}>
          {sel ? sel.label : "Pilih..."}
        </Text>
        <Text style={styles.ddArrow}>▾</Text>
      </TouchableOpacity>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <TouchableOpacity style={styles.ddBackdrop} activeOpacity={1} onPress={() => setOpen(false)}>
          <View style={styles.ddSheet}>
            <Text style={styles.ddTitle}>{label}</Text>
            {options.map((o: any) => {
              const on = value === o.key;
              return (
                <TouchableOpacity key={o.key} style={[styles.ddOpt, on && styles.ddOptOn]}
                  onPress={() => { onChange(o.key); setOpen(false); }}>
                  <Text style={[styles.ddOptText, on && styles.ddOptTextOn]}>{o.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
}

// Kartu bagian form: judul + (opsional) penanda wajib / label kecil di kanan.
function Section({ title, required, tag, children }: { title: string; required?: boolean; tag?: string; children: any }) {
  const styles = useStyles(createStyles);
  return (
    <View style={styles.sec}>
      <View style={styles.secHead}>
        <Text style={styles.secTitle}>{title}{required ? <Text style={styles.secReq}> *</Text> : null}</Text>
        {tag ? <View style={styles.secTag}><Text style={styles.secTagText}>{tag}</Text></View> : null}
      </View>
      {children}
    </View>
  );
}

export default function VisitScreen() {
  const C = useColors();
  const styles = useStyles(createStyles);
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { isAuthenticated } = useConvexAuth();
  const viewer = useQuery(api.users.viewer) as any;
  const visit = useQuery(api.visits.getVisit, { visitId: id as any }) as any;
  const store = useQuery(api.stores.getStore, visit ? { storeId: visit.storeId as any } : "skip");
  // ===== PREVIEW PIUTANG TOKO (data sama dengan tab AR Follow-Up) =====
  const piutangPrev = useQuery(
    api.piutang.getPiutangPreview,
    store ? { storeName: store.name, area: store.area } : "skip"
  ) as any;
  const finishVisit = useMutation(api.visits.finishVisit);
  const generateUploadUrl = useMutation(api.files.generateUploadUrl);

  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const [metWith, setMetWith] = useState("");
  const [paid, setPaid] = useState("");
  const [paidAmount, setPaidAmount] = useState("");
  const [payMethod, setPayMethod] = useState("");
  const [promiseDate, setPromiseDate] = useState<Date | null>(null);
  const [showCal, setShowCal] = useState(false);
  const [calCursor, setCalCursor] = useState(new Date());
  const [ordered, setOrdered] = useState("");
  const [products, setProducts] = useState<string[]>([]);
  const [noOrderReason, setNoOrderReason] = useState("");
  const [trend, setTrend] = useState("");
  const [productSearched, setProductSearched] = useState("");
  const [notes, setNotes] = useState("");
  const [stockPhotos, setStockPhotos] = useState<{ uri: string; mime: string }[]>([]);
  const [selfie, setSelfie] = useState<{ uri: string; mime: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const [noPayReason, setNoPayReason] = useState("");
  const [bukti, setBukti] = useState<{ uri: string; mime: string } | null>(null);

  // ===== Draft: dimuat saat masuk, disimpan otomatis setiap ada perubahan =====
  const [step, setStep] = useState(1);
  const [siap, setSiap] = useState(false);
  useEffect(() => {
    let batal = false;
    setSiap(false);
    bacaDraft(String(id)).then((d) => {
      if (batal) return;
      if (d) {
        setStep(d.step ?? 1); setMetWith(d.metWith ?? ""); setPaid(d.paid ?? ""); setPaidAmount(d.paidAmount ?? "");
        setPayMethod(d.payMethod ?? ""); setPromiseDate(d.promiseDate ? new Date(d.promiseDate) : null);
        setOrdered(d.ordered ?? ""); setProducts(d.products ?? []); setNoOrderReason(d.noOrderReason ?? "");
        setTrend(d.trend ?? ""); setProductSearched(d.productSearched ?? ""); setNotes(d.notes ?? "");
        setStockPhotos(d.stockPhotos ?? []); setSelfie(d.selfie ?? null); setNoPayReason(d.noPayReason ?? ""); setBukti(d.bukti ?? null);
      }
      setSiap(true);
    });
    return () => { batal = true; };
  }, [id]);
  useEffect(() => {
    if (!siap) return;
    simpanDraft(String(id), { step, metWith, paid, paidAmount, payMethod, promiseDate, ordered, products, noOrderReason, trend, productSearched, notes, stockPhotos, selfie, noPayReason, bukti });
  }, [siap, id, step, metWith, paid, paidAmount, payMethod, promiseDate, ordered, products, noOrderReason, trend, productSearched, notes, stockPhotos, selfie, noPayReason, bukti]);

  // ===== Popup bersih (CleanAlert) =====
  const [popup, setPopup] = useState<{
    title: string;
    message: string;
    type?: "info" | "success" | "error";
    onDone?: () => void;
  } | null>(null);
  const show = (title: string, message: string, type: "info" | "success" | "error" = "info", onDone?: () => void) =>
    setPopup({ title, message, type, onDone });
  const closePop = () => {
    const d = popup?.onDone;
    setPopup(null);
    d?.();
  };

  if (!isAuthenticated || !viewer || visit === undefined || !siap) {
    return <View style={styles.center}><IOSSpinner size="large" color={C.primary} /></View>;
  }
  if (!visit || visit.status !== "ongoing") {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyTitle}>Kunjungan sudah selesai.</Text>
        <TouchableOpacity style={styles.btnPrimary} onPress={() => router.replace("/beranda")}>
          <Text style={styles.btnText}>Kembali ke Beranda</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const isTutup = metWith === "toko_tutup";

  const elapsed = Math.max(0, now - visit.checkinAt);
  const mm = String(Math.floor(elapsed / 60000)).padStart(2, "0");
  const ss = String(Math.floor((elapsed % 60000) / 1000)).padStart(2, "0");
  const overdue = elapsed >= 30 * 60 * 1000; // lewat 30 menit

  const fmtDate = (d: Date | null) =>
    d ? `${tgl(d)}` : "Pilih tanggal janji bayar";

  const toISODate = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

  // Pilih opsi bayar; kalau "Tidak ada piutang", bersihkan field yang tidak perlu
  const setPaidOpt = (k: string) => {
    setPaid(k);
    if (k === "N") {
      setPaidAmount("");
      setPayMethod("");
      setPromiseDate(null);
    }
  };

  const pickImage = async (source: "camera" | "gallery", kind: "stock" | "selfie" | "bukti") => {
    try {
      let res;
      if (source === "camera") {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (perm.status !== "granted") { show("Izin Kamera", "Aktifkan izin kamera.", "error"); return; }
        res = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"] as any, quality: 0.6 });
      } else {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (perm.status !== "granted") { show("Izin Galeri", "Aktifkan izin galeri.", "error"); return; }
        res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"] as any, quality: 0.6 });
      }
      if (res.canceled || !res.assets?.length) return;
      const a = res.assets[0];
      const item = { uri: await awetkanFoto(await kompres(a.uri, a.width, kind === "bukti" ? 1200 : 800)), mime: "image/jpeg" };
      if (kind === "selfie") setSelfie(item);
      else if (kind === "bukti") setBukti(item);
      else {
        if (stockPhotos.length >= 2) { show("Maksimal", "Foto stok maksimal 2.", "info"); return; }
        setStockPhotos((p) => [...p, item]);
      }
    } catch (e) {
      show("Gagal", "Tidak dapat mengambil foto.", "error");
    }
  };

  const askSource = (kind: "stock" | "selfie" | "bukti") => {
    Alert.alert(kind === "stock" ? "Foto Produk" : kind === "bukti" ? "Bukti Bayar" : "Foto Selfie", "Pilih sumber foto", [
      { text: "Batal", style: "cancel" },
      { text: "📁 Galeri", onPress: () => pickImage("gallery", kind) },
      { text: "📷 Kamera", onPress: () => pickImage("camera", kind) },
    ]);
  };

  const uploadOne = async (uri: string, mime: string): Promise<string> => {
    const url = await generateUploadUrl();
    const file = new File(uri);
    const up = await expoFetch(url, {
      method: "POST",
      headers: { "Content-Type": mime || "image/jpeg" },
      body: file,
    });
    if (!up.ok) throw new Error("Upload foto gagal (" + up.status + ").");
    const json: any = await up.json();
    return json.storageId;
  };

  const addProduct = () => setProducts([...products, ""]);
  const updProduct = (idx: number, v: string) => setProducts(products.map((p, i) => (i === idx ? v : p)));
  const delProduct = (idx: number) => setProducts(products.filter((_, i) => i !== idx));

  const doCheckout = async () => {
    if (!metWith) { show("Lengkapi SPK", "Pilih 'Bertemu dengan'.", "info"); return; }

    if (isTutup) {
      // Toko tutup → hanya selfie yang wajib
      if (!selfie) { show("Foto Selfie", "Foto selfie wajib diambil untuk toko tutup.", "info"); return; }
    } else {
      // ===== Validasi lengkap (bukan toko tutup) =====
      if (!paid) { show("Lengkapi SPK", "Pilih Bayar Ya / Tidak / Tidak ada piutang.", "info"); return; }
      if (paid === "Y") {
        const amt = parseInt(paidAmount.replace(/\./g, ""), 10);
        if (!amt || amt <= 0) { show("Lengkapi SPK", "Isi nominal bayar.", "info"); return; }
        if (!payMethod) { show("Lengkapi SPK", "Pilih metode bayar.", "info"); return; }
      } else if (paid === "T") {
        if (!noPayReason || (noPayReason === "Janji bayar" && !promiseDate)) { setStep(2); show("Lengkapi data", "Lengkapi alasan tidak bayar.", "info"); return; }
      }
      if (paid === "Y" && !bukti) { setStep(2); show("Lengkapi data", "Unggah foto bukti bayar.", "info"); return; }
      if (!ordered) { show("Lengkapi SPK", "Pilih Order Ya / Tidak.", "info"); return; }
      if (ordered === "Y") {
        const clean = products.map((p) => p.trim()).filter(Boolean);
        if (clean.length === 0) { show("Lengkapi SPK", "Tambah minimal 1 produk order.", "info"); return; }
      } else {
        if (!noOrderReason) { show("Lengkapi SPK", "Pilih alasan tidak order.", "info"); return; }
      }
      if (!trend.trim()) { show("Lengkapi SPK", "Isi trend produk (wajib).", "info"); return; }
      if (stockPhotos.length === 0) { show("Foto Stok", "Foto stok minimal 1 (wajib).", "info"); return; }
      if (!selfie) { show("Foto Selfie", "Foto selfie wajib diambil.", "info"); return; }
    }

    setBusy(true);
    try {
      // Toko tutup → cukup upload selfie; lainnya tidak
      let stockIds: string[] = [];
      if (!isTutup && stockPhotos.length > 0) {
        stockIds = await Promise.all(stockPhotos.map((p) => uploadOne(p.uri, p.mime)));
      }
      const selfieId = await uploadOne(selfie!.uri, selfie!.mime);

      // Lokasi opsional: bila tidak tersedia, check-out tetap jalan.
      let pos: any = null;
      try {
        if ((await Location.requestForegroundPermissionsAsync()).status === "granted") {
          pos = await Promise.race([
            Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
            new Promise<null>((r) => setTimeout(() => r(null), 10000)),
          ]) ?? await Location.getLastKnownPositionAsync();
        }
      } catch {}
      const isMock = !!((pos as any)?.mocked);

      const cleanProducts = products.map((p) => p.trim()).filter(Boolean);

      const buktiId = !isTutup && paid === "Y" && bukti ? await uploadOne(bukti.uri, bukti.mime) : undefined;
      const brands = isTutup ? [] : stockPhotos.flatMap((p: any) => p.brands ?? []);

      await finishVisit({
        noPayReason: !isTutup && paid === "T" ? noPayReason : undefined,
        photoProof: buktiId,
        photoBrands: brands.length ? brands : undefined,
        brandPending: !isTutup && stockPhotos.some((p: any) => !p.brands) ? true : undefined,
        visitId: id as any,
        lat: pos?.coords.latitude,
        lng: pos?.coords.longitude,
        mock: isMock,
        metWith: metWith as any,
        paid: !isTutup && (paid === "Y" || paid === "N") ? true : !isTutup && paid === "T" ? false : undefined,
        noDebt: !isTutup && paid === "N" ? true : undefined,
        paidAmount: !isTutup && paid === "Y" ? parseInt(paidAmount.replace(/\./g, ""), 10) : undefined,
        payMethod: !isTutup && paid === "Y" ? (payMethod as any) : undefined,
        promiseDate: !isTutup && paid === "T" && noPayReason === "Janji bayar" && promiseDate ? toISODate(promiseDate) : undefined,
        ordered: !isTutup && ordered === "Y" ? true : !isTutup && ordered === "T" ? false : undefined,
        orderItems: !isTutup && ordered === "Y" ? cleanProducts.map((p) => ({ product: p })) : undefined,
        noOrderReason: !isTutup && ordered === "T" ? (noOrderReason as any) : undefined,
        productTrend: !isTutup ? (trend.trim() || undefined) : undefined,
        productSearched: !isTutup ? (productSearched.trim() || undefined) : undefined,
        notes: notes.trim() || undefined,
        photoStock: stockIds.length ? stockIds : undefined,
        photoSelfie: selfieId,
      });

      await hapusDraft(String(id));
      show("Check-out Berhasil ✅", "Data kunjungan tersimpan.", "success", () => router.replace("/beranda"));
    } catch (e: any) {
      show("Check-out Gagal", toFriendlyError(e), "error");
    } finally {
      setBusy(false);
    }
  };

  const langkah = isTutup ? 1 : step;
  // Validasi hanya saat maju; kembali ke langkah sebelumnya selalu boleh.
  const lanjut = () => {
    const kurang = (p: string) => show("Lengkapi data", p, "info");
    if (langkah === 1) {
      if (!metWith) return kurang("Pilih 'Bertemu dengan'.");
      if (!stockPhotos.length) return kurang("Foto produk minimal 1.");
      if (!selfie) return kurang("Foto selfie wajib diambil.");
    } else {
      if (!paid) return kurang("Pilih status bayar.");
      if (paid === "Y" && (!parseInt(paidAmount, 10) || !payMethod)) return kurang("Isi nominal dan metode bayar.");
      if (paid === "Y" && !bukti) return kurang("Unggah foto bukti bayar.");
      if (paid === "T" && !noPayReason) return kurang("Pilih alasan tidak bayar.");
      if (paid === "T" && noPayReason === "Janji bayar" && !promiseDate) return kurang("Pilih tanggal janji bayar.");
      if (!ordered) return kurang("Pilih status order.");
      if (ordered === "Y" && !products.some((p) => p.trim())) return kurang("Tambah minimal 1 produk order.");
      if (ordered === "T" && !noOrderReason) return kurang("Pilih alasan tidak order.");
    }
    setStep(langkah + 1);
  };

  const Chip = ({ active, onPress, label }: any) => (
    <TouchableOpacity style={[styles.chip, active && styles.chipActive]} onPress={onPress}>
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </TouchableOpacity>
  );

  const y = calCursor.getFullYear();
  const m = calCursor.getMonth();
  const firstDow = new Date(y, m, 1).getDay();
  const totalDays = new Date(y, m + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array.from({ length: firstDow }, () => null),
    ...Array.from({ length: totalDays }, (_, i) => i + 1),
  ];

  return (
    <View style={styles.screen}>
      <GlobalHeader title={store?.name ?? "Memuat..."} subtitle={<>⏱ {mm}:{ss}</>}
        desktop={
      <View style={styles.header}>
        <TouchableOpacity onPress={() => { if (router.canGoBack()) router.back(); else router.replace("/beranda"); }}>
          <Text style={styles.backText}>‹</Text>
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.storeName} numberOfLines={1}>{store?.name ?? "Memuat..."}</Text>
          <Text style={[styles.timer, overdue && styles.timerWarn]}>⏱ {mm}:{ss}</Text>
          {overdue ? (
            <Text style={styles.overdueNote}>⏰ Sudah lebih dari 30 menit — segera selesaikan & check-out!</Text>
          ) : null}
        </View>
      </View>
        }
      >
        <View style={{ flex: 1, marginLeft: 12 }}>
          {overdue ? (
            <Text style={styles.overdueNote}>⏰ Sudah lebih dari 30 menit — segera selesaikan & check-out!</Text>
          ) : null}
        </View>
      </GlobalHeader>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 140 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: "row", marginBottom: 14, paddingVertical: 12, borderRadius: 16, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface }}>
          {(isTutup ? ["Check-in & Foto"] : ["Check-in & Foto", "Tagihan & Order", "Info & Selesai"]).map((nama, i) => {
            const aktif = i + 1 === langkah, lewat = i + 1 < langkah;
            return (
              <TouchableOpacity key={nama} style={{ flex: 1, alignItems: "center", gap: 5, paddingHorizontal: 4 }} disabled={i + 1 >= langkah} onPress={() => setStep(i + 1)} accessibilityLabel={`Langkah ${i + 1}: ${nama}`}>
                <View style={{ width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: aktif || lewat ? C.primary : C.border2, backgroundColor: aktif ? C.primary : C.surface }}>
                  <Text style={{ fontSize: 13, fontWeight: "800", color: aktif ? C.onPrimary : lewat ? C.primary : C.inkMuted }}>{lewat ? "✓" : i + 1}</Text>
                </View>
                <Text style={{ fontSize: 11, textAlign: "center", fontWeight: aktif ? "800" : "600", color: aktif ? C.ink : C.inkMuted }}>{nama}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
        {langkah === 1 ? (
          <>
        <Section title="Bertemu dengan" required>
          <Dropdown label="Bertemu dengan siapa?" value={metWith} options={MET_LIST} onChange={setMetWith} />
        </Section>

        {isTutup ? (
          <View style={styles.tutupCard}>
            <Text style={styles.tutupTitle}>🏪 Toko Tutup</Text>
            <Text style={styles.tutupText}>
              Toko sedang tutup. Form SPK tidak perlu diisi — cukup ambil foto selfie di depan toko lalu selesaikan kunjungan.
            </Text>
          </View>
        ) : (
          <>
            {/* ===== 5. FOTO STOK ===== */}
            <Section title="Foto produk" required tag="1 wajib, maks 2">
              <View style={styles.photoRow}>
                {stockPhotos.map((p, i) => (
                  <View key={i} style={styles.thumbBox}>
                    <ZoomImage source={{ uri: p.uri }} style={styles.thumb} />
                    <TouchableOpacity style={styles.thumbDel} onPress={() => setStockPhotos(stockPhotos.filter((_, x) => x !== i))}>
                      <Text style={styles.thumbDelText}>✕</Text>
                    </TouchableOpacity>
                  </View>
                ))}
                {stockPhotos.length < 2 ? (
                  <TouchableOpacity style={styles.photoAdd} onPress={() => askSource("stock")}>
                    <Text style={styles.photoAddText}>+ Foto</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </Section>
            <BrandFoto fotos={stockPhotos} setFotos={setStockPhotos as any} />
          </>
        )}
        {/* ===== FOTO SELFIE: satu-satunya wajib kalau Toko Tutup ===== */}
        <Section title="Foto selfie" required>
          <View style={styles.photoRow}>
            {selfie ? (
              <View style={styles.thumbBox}>
                <ZoomImage source={{ uri: selfie.uri }} style={styles.thumb} />
                <TouchableOpacity style={styles.thumbDel} onPress={() => setSelfie(null)}>
                  <Text style={styles.thumbDelText}>✕</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity style={styles.photoAdd} onPress={() => askSource("selfie")}>
                <Text style={styles.photoAddText}>+ Selfie</Text>
              </TouchableOpacity>
            )}
          </View>
        </Section>
          </>
        ) : langkah === 2 ? (
          <>
            {/* ===== 1. PIUTANG TOKO ===== */}
            <Section title="Piutang toko">
              {piutangPrev === undefined ? (
                <Text style={styles.piutangMuted}>Mengecek data piutang…</Text>
              ) : piutangPrev?.found && (piutangPrev.piutang ?? 0) > 0 ? (
                <View style={[styles.piutangCard, styles.piutangHas]}>
                  <Text style={styles.piutangBig}>{rupiah(piutangPrev.piutang)}</Text>
                  <Text style={styles.piutangSub}>
                    Sisa tagihan • Usia {piutangPrev.usia != null ? piutangPrev.usia + " hari" : "-"} • {piutangPrev.area}
                  </Text>
                  {(piutangPrev.faktur ?? []).map((f: any, n: number) => (
                    <Text key={n} style={styles.piutangSub2}>{f.faktur} {f.tanggal} • {rupiah(f.piutang)} • {f.usia ?? "-"} hari</Text>
                  ))}
                  <Text style={styles.piutangHint}>Data dari AR Follow-Up (Google Sheets).</Text>
                </View>
              ) : (
                <TouchableOpacity style={[styles.piutangCard, styles.piutangNone]} onPress={() => setPaidOpt("N")}>
                  <Text style={[styles.piutangBig, { color: C.status.success.fg }]}>
                    {piutangPrev?.found ? "✓ Tidak ada piutang" : "Tidak ditemukan di data piutang"}
                  </Text>
                  <Text style={styles.piutangSub2}>Ketuk untuk memilih "Tidak ada piutang" di opsi Bayar.</Text>
                </TouchableOpacity>
              )}
            </Section>

            {/* ===== 2. SARAN PRODUK (panduan, tanpa isian) ===== */}
            <Section title="Saran produk untuk ditawarkan" tag="Panduan">
              <SaranProduk storeId={store?._id} />
            </Section>

            {/* ===== 3. BAYAR & ORDER (berjejer) ===== */}
            <Section title="Bayar & Order">
              <View style={styles.pair}>
                <View style={styles.pairCol}>
                  <Text style={styles.miniLabel}>Bayar *</Text>
                  <Dropdown label="Apakah toko bayar?" value={paid} options={PAY_LIST} onChange={setPaidOpt} />
                </View>
                <View style={styles.pairCol}>
                  <Text style={styles.miniLabel}>Order *</Text>
                  <Dropdown label="Apakah toko order?" value={ordered}
                    options={[{ key: "Y", label: "Ya, order" }, { key: "T", label: "Tidak order" }]}
                    onChange={setOrdered} />
                </View>
              </View>

              {paid === "Y" ? (
                <View style={styles.sub}>
                  <Text style={styles.subTitle}>Detail pembayaran</Text>
                  <Text style={styles.label}>Nominal bayar (Rp) *</Text>
                  <TextInput style={styles.input} keyboardType="number-pad" placeholder="contoh: 1500000"
                    placeholderTextColor={C.inkFaint}
                    value={paidAmount} onChangeText={(t) => setPaidAmount(t.replace(/[^0-9]/g, ""))} />
                  <Text style={styles.label}>Metode *</Text>
                  <View style={styles.chipRow}>
                    <Chip active={payMethod === "tunai"} onPress={() => setPayMethod("tunai")} label="Tunai" />
                    <Chip active={payMethod === "transfer"} onPress={() => setPayMethod("transfer")} label="Transfer" />
                  </View>
                  <Text style={styles.label}>Foto bukti bayar (kwitansi / transfer) *</Text>
                  <View style={styles.photoRow}>
                    {bukti ? <View style={styles.thumbBox}><ZoomImage source={{ uri: bukti.uri }} style={styles.thumb} /></View> : null}
                    <TouchableOpacity style={styles.photoAdd} onPress={() => askSource("bukti")}>
                      <Text style={styles.photoAddText}>{bukti ? "Ganti" : "+ Foto"}</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : null}

              {paid === "T" ? (
                <View style={styles.sub}>
                  <Text style={styles.subTitle}>Alasan tidak bayar *</Text>
                  <View style={styles.chipRow}>
                    {ALASAN_BAYAR.map((r) => <Chip key={r} label={r} active={noPayReason === r} onPress={() => setNoPayReason(r)} />)}
                  </View>
                  {noPayReason === "Janji bayar" ? (
                  <>
<TouchableOpacity style={styles.dateBtn} onPress={() => { setShowCal(!showCal); setCalCursor(promiseDate ?? new Date()); }}>
                    <Text style={styles.dateText}>📅 {fmtDate(promiseDate)}</Text>
                  </TouchableOpacity>
                  {showCal ? (
                    <View style={styles.calBox}>
                      <View style={styles.calHead}>
                        <TouchableOpacity onPress={() => setCalCursor(new Date(y, m - 1, 1))}><Text style={styles.calNav}>‹</Text></TouchableOpacity>
                        <Text style={styles.calTitle}>{MONTHS[m]} {y}</Text>
                        <TouchableOpacity onPress={() => setCalCursor(new Date(y, m + 1, 1))}><Text style={styles.calNav}>›</Text></TouchableOpacity>
                      </View>
                      <View style={styles.calDowRow}>{DOW.map((d) => <Text key={d} style={styles.calDow}>{d}</Text>)}</View>
                      <View style={styles.calGrid}>
                        {cells.map((day, i) =>
                          day === null ? (
                            <View key={"e" + i} style={styles.calCell} />
                          ) : (
                            <TouchableOpacity
                              key={day}
                              style={[styles.calCell,
                                promiseDate && day === promiseDate.getDate() && m === promiseDate.getMonth() && y === promiseDate.getFullYear()
                                  ? styles.calCellActive : null]}
                              onPress={() => { setPromiseDate(new Date(y, m, day)); setShowCal(false); }}
                            >
                              <Text style={styles.calDay}>{day}</Text>
                            </TouchableOpacity>
                          )
                        )}
                      </View>
                    </View>
                  ) : null}
                  </>
                  ) : null}
                </View>
              ) : null}

              {paid === "N" ? (
                <View style={[styles.sub, { backgroundColor: C.successTint, borderColor: C.status.success.border }]}>
                  <Text style={[styles.label, { color: C.status.success.fg, marginTop: 0, marginBottom: 0 }]}>✓ Tidak ada piutang untuk toko ini.</Text>
                </View>
              ) : null}

              {ordered === "Y" ? (
                <View style={styles.sub}>
                  <Text style={styles.subTitle}>Detail order</Text>
                  <Text style={styles.label}>List order (nama produk) *</Text>
                  {products.map((p, idx) => (
                    <View key={idx} style={styles.itemRow}>
                      <TextInput style={[styles.input, { flex: 1 }]} placeholder="Nama produk (ketik bebas)"
                        placeholderTextColor={C.inkFaint}
                        value={p} onChangeText={(t) => updProduct(idx, t)} />
                      <TouchableOpacity onPress={() => delProduct(idx)} style={styles.delBtn}>
                        <Text style={styles.delText}>✕</Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                  <TouchableOpacity style={styles.addBtn} onPress={addProduct}>
                    <Text style={styles.addText}>+ Tambah produk</Text>
                  </TouchableOpacity>
                </View>
              ) : null}

              {ordered === "T" ? (
                <View style={styles.sub}>
                  <Text style={styles.subTitle}>Alasan tidak order *</Text>
                  <View style={styles.chipRow}>
                    {REASON_LIST.map((r) => (
                      <Chip key={r.key} active={noOrderReason === r.key} onPress={() => setNoOrderReason(r.key)} label={r.label} />
                    ))}
                  </View>
                </View>
              ) : null}
            </Section>

          </>
        ) : (
          <>
            {/* ===== 4. TREND, STOK SUSAH, KETERANGAN ===== */}
            <Section title="Trend produk" required>
              <VoiceNoteInput style={[styles.input, styles.multiline, { marginBottom: 0 }]} placeholder="Catatan trend produk di toko ini"
                placeholderTextColor={C.inkFaint} multiline value={trend} onChangeText={setTrend} />
            </Section>
            <Section title="Produk stok susah di lapangan">
              <VoiceNoteInput style={[styles.input, styles.multiline, { marginBottom: 0 }]} placeholder="Produk yang sulit didapat / stok kosong di lapangan (jika ada)"
                placeholderTextColor={C.inkFaint} multiline value={productSearched} onChangeText={setProductSearched} />
            </Section>
            <Section title="Keterangan">
              <VoiceNoteInput style={[styles.input, styles.multiline, { marginBottom: 0 }]} placeholder="Keterangan kunjungan..."
                placeholderTextColor={C.inkFaint} multiline value={notes} onChangeText={setNotes} />
            </Section>

            <Section title="Ringkasan">
              <Text style={styles.piutangSub2}>Bertemu: {MET_LIST.find((x: any) => x.key === metWith)?.label ?? "-"}</Text>
              <Text style={styles.piutangSub2}>Bayar: {PAY_LIST.find((x: any) => x.key === paid)?.label ?? "-"} • Order: {ordered === "Y" ? "Ya" : ordered === "T" ? "Tidak" : "-"}</Text>
              <Text style={styles.piutangSub2}>Foto produk: {stockPhotos.length} • Selfie: {selfie ? "ada" : "belum"}</Text>
            </Section>
          </>
        )}
      </ScrollView>

      <View style={[styles.footer, { flexDirection: "row", gap: 10 }]}>
        {langkah > 1 ? (
          <TouchableOpacity style={[styles.btnPrimary, { backgroundColor: C.inkMuted, paddingHorizontal: 18 }]} onPress={() => setStep(langkah - 1)} disabled={busy}>
            <Text style={styles.btnText}>Kembali</Text>
          </TouchableOpacity>
        ) : null}
        <TouchableOpacity style={[styles.btnPrimary, { flex: 1 }, busy && { opacity: 0.6 }]} onPress={isTutup || langkah === 3 ? doCheckout : lanjut} disabled={busy}>
          <Text style={styles.btnText}>
            {busy ? "Mengunggah & Menyimpan..." : isTutup ? "Selesai (Toko Tutup)" : langkah < 3 ? "Lanjut" : "✅ Check-out & Simpan"}
          </Text>
        </TouchableOpacity>
      </View>

      <CleanAlert
        visible={popup !== null}
        title={popup?.title ?? ""}
        message={popup?.message ?? ""}
        type={popup?.type ?? "info"}
        onClose={closePop}
      />
    </View>
  );
}

const createStyles = (C: Colors) => StyleSheet.create({
  center: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24, backgroundColor: C.bg },
  screen: { flex: 1, backgroundColor: C.bg },
  header: {
    flexDirection: "row", alignItems: "center", backgroundColor: C.surfaceTint,
    paddingTop: TOP_PAD, paddingHorizontal: 20, paddingBottom: 16,
    borderBottomLeftRadius: 24, borderBottomRightRadius: 24,
    shadowColor: "#101828", shadowOpacity: 0.06, shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 }, elevation: 3,
  },
  backText: { fontSize: 28, color: C.primary, fontWeight: "700", marginTop: -4 },
  storeName: { fontSize: 19, fontWeight: "800", color: C.ink, letterSpacing: -0.2 },
  timer: { fontSize: 14, color: C.status.success.fg, fontWeight: "800", marginTop: 2 },
  timerWarn: { color: C.status.warning.fg },
  overdueNote: { fontSize: 12, color: C.status.warning.fg, fontWeight: "700", marginTop: 3 },
  sec: { backgroundColor: C.card, borderRadius: 16, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: C.divider },
  secHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
  secTitle: { fontSize: 14, fontWeight: "800", color: C.ink0, flexShrink: 1 },
  secReq: { color: C.primary },
  secTag: { backgroundColor: C.surfaceTint, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
  secTagText: { fontSize: 10.5, fontWeight: "700", color: C.inkMuted },
  pair: { flexDirection: "row", gap: 10 },
  pairCol: { flex: 1, minWidth: 0 },
  miniLabel: { fontSize: 12, fontWeight: "700", color: C.inkMuted, marginBottom: 6 },
  sub: { marginTop: 12, padding: 12, borderRadius: 12, backgroundColor: C.surfaceAlt2, borderWidth: 1, borderColor: C.divider },
  subTitle: { fontSize: 12, fontWeight: "800", color: C.inkSoft, textTransform: "uppercase", letterSpacing: 0.3, marginBottom: 4 },
  piutangSub2: { fontSize: 12, color: C.inkMuted, marginTop: 3 },
  section: { fontSize: 14, fontWeight: "800", color: C.ink0, marginTop: 18, marginBottom: 8 },
  optNote: { fontSize: 12, color: C.inkMuted, fontWeight: "400" },
  chipRow: { flexDirection: "row", flexWrap: "wrap" },
  chip: { borderWidth: 1, borderColor: C.status.neutral.border, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8, marginRight: 8, marginBottom: 8, backgroundColor: C.card },
  chipActive: { backgroundColor: C.primary, borderColor: C.primary },
  chipText: { fontSize: 13, color: C.inkSoft, fontWeight: "600" },
  chipTextActive: { color: C.onPrimary },
  ddBtn: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: C.card, borderWidth: 1, borderColor: C.status.neutral.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 12 },
  ddText: { fontSize: 14, color: C.ink0, fontWeight: "600" },
  ddArrow: { fontSize: 14, color: C.inkMuted },
  ddBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" },
  ddSheet: { backgroundColor: C.card, borderTopLeftRadius: 18, borderTopRightRadius: 18, padding: 16, paddingBottom: 30 },
  ddTitle: { fontSize: 14, fontWeight: "800", color: C.inkMuted, marginBottom: 10, textTransform: "uppercase", letterSpacing: 0.4 },
  ddOpt: { paddingVertical: 13, paddingHorizontal: 8, borderRadius: 10 },
  ddOptOn: { backgroundColor: C.chip.danger.bg },
  ddOptText: { fontSize: 15, color: C.ink0 },
  ddOptTextOn: { color: C.primary, fontWeight: "800" },
  card: { backgroundColor: C.card, borderRadius: 12, padding: 14, marginTop: 10, borderWidth: 1, borderColor: C.divider },
  label: { fontSize: 13, fontWeight: "700", color: C.inkSoft, marginTop: 6, marginBottom: 6 },
  input: { backgroundColor: C.card, color: C.ink0, borderWidth: 1, borderColor: C.status.neutral.border, borderRadius: 10, padding: 12, fontSize: 15, marginBottom: 8 },
  multiline: { minHeight: 80, textAlignVertical: "top" },
  dateBtn: { backgroundColor: C.surfaceAlt2, borderWidth: 1, borderColor: C.status.neutral.border, borderRadius: 10, padding: 14, marginBottom: 8 },
  dateText: { fontSize: 15, color: C.ink0 },
  itemRow: { flexDirection: "row", alignItems: "center" },
  delBtn: { padding: 10, marginLeft: 6 },
  delText: { color: C.primary, fontWeight: "800", fontSize: 16 },
  addBtn: { paddingVertical: 10 },
  addText: { color: C.primary, fontWeight: "700", fontSize: 14 },
  calBox: { borderWidth: 1, borderColor: C.border, borderRadius: 12, padding: 10, marginBottom: 8, backgroundColor: C.card },
  calHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 },
  calNav: { fontSize: 24, color: C.primary, fontWeight: "700", paddingHorizontal: 8 },
  calTitle: { fontSize: 14, fontWeight: "800", color: C.ink0 },
  calDowRow: { flexDirection: "row" },
  calDow: { width: "14.28%", textAlign: "center", fontSize: 11, color: C.inkMuted, fontWeight: "700", paddingVertical: 4 },
  calGrid: { flexDirection: "row", flexWrap: "wrap" },
  calCell: { width: "14.28%", alignItems: "center", paddingVertical: 6 },
  calCellActive: { backgroundColor: C.primary, borderRadius: 20 },
  calDay: { fontSize: 13, color: C.ink0 },
  // ===== Style preview piutang =====
  piutangCard: { backgroundColor: C.card, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: C.divider },
  piutangHas: { borderColor: C.status.danger.border, backgroundColor: C.surfaceTint },
  piutangNone: { borderColor: C.status.success.border, backgroundColor: C.successTint },
  piutangBig: { fontSize: 18, fontWeight: "900", color: C.primary },
  piutangSub: { fontSize: 13, color: C.status.danger.fg, marginTop: 3, fontWeight: "600" },
  piutangHint: { fontSize: 11, color: C.inkMuted, marginTop: 6, fontStyle: "italic" },
  piutangMuted: { fontSize: 13, color: C.inkMuted },
  // ===== Style toko tutup =====
  tutupCard: { backgroundColor: C.dangerTint, borderRadius: 16, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: C.status.danger.border },
  tutupTitle: { fontSize: 15, fontWeight: "800", color: C.status.danger.fg },
  tutupText: { fontSize: 13, color: C.status.danger.fg, marginTop: 4, lineHeight: 18 },
  photoRow: { flexDirection: "row", flexWrap: "wrap" },
  thumbBox: { width: 84, height: 84, marginRight: 10, marginBottom: 10 },
  thumb: { width: 84, height: 84, borderRadius: 12 },
  thumbDel: { position: "absolute", top: -6, right: -6, backgroundColor: C.primary, borderRadius: 10, padding: 4 },
  thumbDelText: { color: C.onPrimary, fontWeight: "800", fontSize: 12 },
  photoAdd: { width: 84, height: 84, borderRadius: 12, borderWidth: 1.5, borderColor: C.primary, borderStyle: "dashed", justifyContent: "center", alignItems: "center", marginRight: 10, marginBottom: 10 },
  photoAddText: { color: C.primary, fontWeight: "700", fontSize: 12 },
  footer: { position: "absolute", bottom: 0, left: 0, right: 0, padding: 16, backgroundColor: C.card, borderTopWidth: 1, borderTopColor: C.hairline },
  btnPrimary: { backgroundColor: C.primary, borderRadius: 14, padding: 18, alignItems: "center" },
  btnText: { color: C.onPrimary, fontSize: 16, fontWeight: "800" },
  emptyTitle: { fontSize: 16, fontWeight: "700", color: C.ink3, marginBottom: 16 },
});
