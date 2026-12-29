// Layar konfirmasi keamanan setiap aplikasi dibuka lagi setelah ditutup.
import { useEffect, useState } from "react";
import { BackHandler, Modal, Platform, StyleSheet, TouchableOpacity, View } from "react-native";
import { useAuthActions } from "@convex-dev/auth/react";
import { useConvexAuth, useConvexConnectionState, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { biometrikAktif, bukaPerangkat, bukaSesi, sesiTerbuka, verifikasiBiometrik } from "../lib/biometrik";
import { saatSplashSelesai } from "../lib/splashSelesai";
import { useColors } from "../lib/themeContext";
import { Text, TextInput } from "./AppText";
import AppIcon from "./AppIcon";
import BrandMark from "./BrandMark";

export default function KunciAplikasi() {
  const C: any = useColors();
  const { isAuthenticated, isLoading } = useConvexAuth();
  const { signIn, signOut } = useAuthActions();
  const viewer = useQuery(api.users.viewer) as any;
  const tersambung = useConvexConnectionState().isWebSocketConnected;
  const [terbuka, setTerbuka] = useState(sesiTerbuka);
  const [bio, setBio] = useState(false);
  const [sandi, setSandi] = useState("");
  const [galat, setGalat] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const buka = () => { bukaSesi(); setTerbuka(true); setSandi(""); };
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
  const isi = (
    <View style={[s.layar, { backgroundColor: C.bg }]}>
      <View style={[s.kartu, { backgroundColor: C.card, borderColor: C.border }]}>
        <BrandMark size={72} />
        <Text style={[s.judul, { color: C.ink }]}>Konfirmasi keamanan</Text>
        <Text style={{ color: C.inkMuted, textAlign: "center" }}>{viewer?.name ? `Halo ${viewer.name}. ` : ""}Buka kunci untuk melanjutkan.</Text>
        {!tersambung && !viewer && Platform.OS !== "web" && <>
          <Text style={{ color: C.inkMuted, textAlign: "center", fontSize: 12 }}>Tanpa sinyal. Buka dengan sidik jari, wajah, atau PIN HP.</Text>
          <TouchableOpacity accessibilityRole="button" onPress={async () => { if (await bukaPerangkat()) buka(); else setGalat("Gagal. Pastikan HP sudah memakai kunci layar."); }} style={[s.tombol, { backgroundColor: C.primary }]}>
            <Text style={{ color: C.onPrimary, fontWeight: "800" }}>Buka dengan kunci HP</Text>
          </TouchableOpacity>
        </>}
        {bio && <TouchableOpacity accessibilityRole="button" onPress={() => pakaiBio(viewer._id)} style={[s.tombol, { backgroundColor: C.primary }]}>
          <AppIcon name="key" size={16} color={C.onPrimary} />
          <Text style={{ color: C.onPrimary, fontWeight: "800" }}>Pakai sidik jari / wajah</Text>
        </TouchableOpacity>}
        <TextInput value={sandi} onChangeText={setSandi} onSubmitEditing={pakaiSandi} secureTextEntry placeholder="Password akun" placeholderTextColor={C.inkFaint}
          style={[s.isian, { borderColor: C.border, color: C.ink }]} />
        {!!galat && <Text style={{ color: C.status.danger.fg, fontSize: 12 }}>{galat}</Text>}
        <TouchableOpacity accessibilityRole="button" onPress={pakaiSandi} style={[s.tombol, { borderWidth: 1, borderColor: C.primary }]}>
          <Text style={{ color: C.primary, fontWeight: "800" }}>{sibuk ? "Memeriksa…" : "Buka dengan password"}</Text>
        </TouchableOpacity>
        <Text onPress={async () => { await signOut(); buka(); }} style={{ color: C.inkMuted, padding: 8 }}>Keluar dari akun</Text>
      </View>
    </View>
  );
  // Web: Modal menahan fokus keyboard agar layar di belakang tidak bisa dipakai.
  return Platform.OS === "web" ? <Modal visible transparent>{isi}</Modal> : <View style={[StyleSheet.absoluteFill, { zIndex: 900, elevation: 900 }]}>{isi}</View>;
}

const s = StyleSheet.create({
  layar: { flex: 1, alignItems: "center", justifyContent: "center", padding: 20 },
  kartu: { width: "100%", maxWidth: 360, borderWidth: 1, borderRadius: 24, padding: 22, gap: 12, alignItems: "center" },
  judul: { fontSize: 19, fontWeight: "800" },
  tombol: { alignSelf: "stretch", minHeight: 48, borderRadius: 14, flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center" },
  isian: { alignSelf: "stretch", minHeight: 48, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14 },
});
