// Layar konfirmasi keamanan setiap aplikasi dibuka lagi setelah ditutup.
import { useEffect, useState } from "react";
import { ActivityIndicator, BackHandler, KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import { Fingerprint } from "lucide-react-native";
import { useAuthActions } from "@convex-dev/auth/react";
import { useConvexAuth, useConvexConnectionState, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { biometrikAktif, bukaPerangkat, bukaSesi, sesiTerbuka, verifikasiBiometrik } from "../lib/biometrik";
import { saatSplashSelesai } from "../lib/splashSelesai";
import { useColors } from "../lib/themeContext";
import { Text, TextInput } from "./AppText";
import BrandMark from "./BrandMark";

export default function KunciAplikasi() {
  const C: any = useColors();
  const { isAuthenticated, isLoading } = useConvexAuth();
  const { signIn, signOut } = useAuthActions();
  const viewer = useQuery(api.users.viewer) as any;
  const tersambung = useConvexConnectionState().isWebSocketConnected;
  const [terbuka, setTerbuka] = useState(sesiTerbuka);
  const [bio, setBio] = useState<boolean | null>(null); // null = belum diketahui
  const [mauSandi, setMauSandi] = useState(false);
  const [sandi, setSandi] = useState("");
  const [galat, setGalat] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const buka = () => { bukaSesi(); setTerbuka(true); setSandi(""); setMauSandi(false); setGalat(""); };
  const kunci = !terbuka && (isLoading || isAuthenticated);

  // Belum login saat dibuka → login berikutnya sudah merupakan konfirmasi.
  useEffect(() => { if (tersambung && !isLoading && !isAuthenticated) buka(); }, [tersambung, isLoading, isAuthenticated]);

  const pakaiBio = async (id: string) => { if (await verifikasiBiometrik(id)) buka(); };
  useEffect(() => {
    if (!kunci || !viewer?._id) return;
    let lepas = () => {};
    biometrikAktif(viewer._id).then((aktif) => {
      setBio(aktif);
      // Browser mewajibkan klik pengguna, jadi dialog otomatis hanya di APK.
      if (aktif && Platform.OS !== "web") lepas = saatSplashSelesai(() => pakaiBio(viewer._id));
    });
    return () => lepas();
  }, [kunci, viewer?._id]);
  useEffect(() => {
    if (!kunci) return;
    const h = BackHandler.addEventListener("hardwareBackPress", () => true);
    return () => h.remove();
  }, [kunci]);

  const pakaiSandi = async () => {
    if (!sandi || !viewer?.email || sibuk) return;
    setSibuk(true); setGalat("");
    try {
      const form = new FormData();
      form.append("email", viewer.email); form.append("password", sandi); form.append("flow", "signIn");
      await signIn("password", form);
      buka();
    } catch { setGalat("Password salah atau koneksi terputus. Coba lagi."); }
    setSibuk(false);
  };

  if (!kunci) return null;
  // Hanya satu cara membuka yang tampil pada satu waktu.
  const luring = !tersambung && !viewer && Platform.OS !== "web";
  const layar = luring ? "luring" : !viewer || bio === null ? "muat" : bio && !mauSandi ? "bio" : "sandi";
  const tautan = (teks: string, tekan: () => void, warna: string) => (
    <TouchableOpacity accessibilityRole="button" onPress={tekan} style={s.tautan}>
      <Text style={{ color: warna, fontWeight: "700" }}>{teks}</Text>
    </TouchableOpacity>
  );
  const tombolBulat = (label: string, tekan: () => void) => (
    <View style={{ alignItems: "center", gap: 10 }}>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel={label} onPress={tekan} style={[s.bulat, { backgroundColor: C.primaryTint }]}>
        <Fingerprint size={52} color={C.primary} />
      </TouchableOpacity>
      <Text style={{ color: C.ink, fontWeight: "700", textAlign: "center" }}>{label}</Text>
    </View>
  );
  const isi = (
    <KeyboardAvoidingView behavior="padding" style={[s.layar, { backgroundColor: C.bg }]}>
      <ScrollView style={{ alignSelf: "stretch" }} contentContainerStyle={s.badan} keyboardShouldPersistTaps="handled">
        <View style={s.kepala}>
          <BrandMark size={84} />
          <Text style={[s.judul, { color: C.ink }]}>{viewer?.name ? `Halo, ${viewer.name}` : "PMD Ecosystem"}</Text>
          <Text style={{ color: C.inkMuted, textAlign: "center" }}>Buka kunci untuk melanjutkan</Text>
        </View>

        <View style={s.aksi}>
          {layar === "muat" && <ActivityIndicator color={C.primary} size="large" />}
          {layar === "luring" && <>
            <Text style={{ color: C.inkMuted, textAlign: "center" }}>Tanpa sinyal. Gunakan sidik jari, wajah, atau PIN HP.</Text>
            {tombolBulat("Buka dengan kunci HP", async () => { if (await bukaPerangkat()) buka(); else setGalat("Gagal. Pastikan HP sudah memakai kunci layar."); })}
          </>}
          {layar === "bio" && tombolBulat("Ketuk untuk memakai sidik jari / wajah", () => pakaiBio(viewer._id))}
          {layar === "sandi" && <>
            <TextInput value={sandi} onChangeText={setSandi} onSubmitEditing={pakaiSandi} secureTextEntry placeholder="Password akun" placeholderTextColor={C.inkFaint}
              style={[s.isian, { borderColor: C.border, color: C.ink, backgroundColor: C.card }]} />
            <TouchableOpacity accessibilityRole="button" onPress={pakaiSandi} style={[s.tombol, { backgroundColor: C.primary }, (!sandi || sibuk) && { opacity: 0.5 }]}>
              <Text style={{ color: C.onPrimary, fontWeight: "800" }}>{sibuk ? "Memeriksa…" : "Buka"}</Text>
            </TouchableOpacity>
          </>}
          {!!galat && <Text style={{ color: C.status.danger.fg, fontSize: 13, textAlign: "center" }}>{galat}</Text>}
        </View>

        <View style={{ alignItems: "center" }}>
          {layar === "bio" && tautan("Pakai password", () => { setGalat(""); setMauSandi(true); }, C.primary)}
          {layar === "sandi" && bio && tautan("Pakai sidik jari / wajah", () => { setGalat(""); setMauSandi(false); pakaiBio(viewer._id); }, C.primary)}
          {tautan("Keluar dari akun", async () => { await signOut(); buka(); }, C.inkMuted)}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
  // Web: Modal menahan fokus keyboard agar layar di belakang tidak bisa dipakai.
  return Platform.OS === "web" ? <Modal visible transparent>{isi}</Modal> : <View style={[StyleSheet.absoluteFill, { zIndex: 900, elevation: 900, backgroundColor: C.bg }]}>{isi}</View>;
}

const s = StyleSheet.create({
  layar: { flex: 1, alignItems: "center" },
  badan: { flexGrow: 1, justifyContent: "center", width: "100%", maxWidth: 360, alignSelf: "center", padding: 28, gap: 32 },
  kepala: { alignItems: "center", gap: 8 },
  judul: { fontSize: 21, fontWeight: "800", textAlign: "center" },
  aksi: { alignItems: "stretch", gap: 14 },
  bulat: { width: 104, height: 104, borderRadius: 52, alignItems: "center", justifyContent: "center" },
  tombol: { minHeight: 50, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  isian: { minHeight: 50, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, fontSize: 16 },
  tautan: { minHeight: 44, justifyContent: "center", paddingHorizontal: 16 },
});
