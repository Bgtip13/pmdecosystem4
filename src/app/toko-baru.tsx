import GlobalHeader from "../components/GlobalHeader";
import IOSSpinner from "../components/IOSSpinner";
import { useState } from "react";
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, Alert, Platform, Linking } from "react-native";
import { useRouter } from "expo-router";
import { useQuery, useMutation } from "convex/react";
import { ConvexError } from "convex/values";
import * as Location from "expo-location";
import { api } from "../../convex/_generated/api";
import { toFriendlyError } from "../lib/msg";
import { theme } from "../lib/theme";
import { TOP_PAD } from "../lib/layout";

import { useColors, useStyles } from "../lib/themeContext";
import type { Colors } from "../lib/colors";
const { radius: R } = theme;

// Alert.alert tidak melakukan apa-apa di peramban, jadi web memakai window.alert.
function beritahu(title: string, message: string, onOk?: () => void) {
  if (Platform.OS === "web") {
    window.alert(`${title}\n\n${message}`);
    onOk?.();
    return;
  }
  Alert.alert(title, message, onOk ? [{ text: "OK", onPress: onOk }] : undefined);
}

// "-7.7056" atau "-7,7056" → angka; selain itu NaN (huruf sisa tidak diterima).
function keAngka(raw: string): number {
  const t = raw.trim().replace(",", ".");
  return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
}

// Tempelan dari Google Maps: "-7.705600, 110.606500"
const PASANGAN = /^\s*\(?\s*(-?\d+\.\d+)\s*[,;\s]\s*(-?\d+\.\d+)\s*\)?\s*$/;

function cekKoordinat(lat: number, lng: number): string | null {
  if (isNaN(lat) || lat < -90 || lat > 90) return "Latitude tidak valid (contoh: -7.705600).";
  if (isNaN(lng) || lng < -180 || lng > 180) return "Longitude tidak valid (contoh: 110.606500).";
  if (lat === 0 && lng === 0) return "Koordinat 0, 0 bukan lokasi toko.";
  return null;
}

export default function TokoBaru() {
  const C = useColors();
  const styles = useStyles(createStyles);
  const router = useRouter();
  const viewer = useQuery(api.users.viewer) as any;
  const addStore = useMutation(api.stores.addStore);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [area, setArea] = useState("");
  const [lat, setLat] = useState("");
  const [lng, setLng] = useState("");
  const [busy, setBusy] = useState(false);

  if (!viewer) return <View style={styles.center}><IOSSpinner size="large" color={C.primary} /></View>;

  // Supervisor mengisi koordinat manual; sales tetap memakai GPS di lokasi toko.
  const manual = viewer.role === "supervisor";

  // Satu pasang koordinat yang ditempel di salah satu kolom otomatis dipisah.
  const isiKoordinat = (teks: string, set: (v: string) => void) => {
    const m = teks.match(PASANGAN);
    if (m) {
      setLat(m[1]);
      setLng(m[2]);
    } else set(teks);
  };

  const bukaMaps = () => {
    const a = keAngka(lat);
    const b = keAngka(lng);
    const salah = cekKoordinat(a, b);
    if (salah) return beritahu("Cek Koordinat", salah);
    Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${a},${b}`)
      .catch(() => beritahu("Gagal", "Tidak bisa membuka peta."));
  };

  const doSave = async () => {
    if (!name.trim()) return beritahu("Lengkapi Data", "Nama toko wajib diisi.");
    if (!phone.trim()) return beritahu("Lengkapi Data", "No. HP wajib diisi.");
    if (!address.trim()) return beritahu("Lengkapi Data", "Alamat wajib diisi.");
    if (manual && !area) return beritahu("Lengkapi Data", "Pilih area toko.");
    if (manual) {
      const salah = cekKoordinat(keAngka(lat), keAngka(lng));
      if (salah) return beritahu("Cek Koordinat", salah);
    }

    setBusy(true);
    try {
      let titik: { lat: number; lng: number };
      if (manual) {
        titik = { lat: keAngka(lat), lng: keAngka(lng) };
      } else {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") throw new Error("Aktifkan izin lokasi (GPS) untuk mendaftarkan toko di lokasi.");
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        titik = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      }

      await addStore({
        name: name.trim(),
        phone: phone.trim(),
        address: address.trim(),
        ...titik,
        // supervisor memilih area; sales memakai area akunnya (server yang menentukan)
        area: manual ? (area as "SOLO" | "DIY" | "SEMARANG") : undefined,
      });

      beritahu("Berhasil ✅", "Toko baru terdaftar.", () => router.replace("/beranda"));
    } catch (e: any) {
      beritahu("Gagal", e instanceof ConvexError ? String(e.data) : toFriendlyError(e));
    } finally {
      setBusy(false);
    }
  };

  const Chip = ({ label, active, onPress }: any) => (
    <TouchableOpacity style={[styles.chip, active && styles.chipActive]} onPress={onPress}>
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={styles.screen}>
      <GlobalHeader title="Daftarkan Toko Baru"
        desktop={
      <View style={styles.topbar}>
        <TouchableOpacity onPress={() => router.back()}><Text style={styles.backText}>‹ Kembali</Text></TouchableOpacity>
        <Text style={styles.title}>Daftarkan Toko Baru</Text>
      </View>
        }
      />

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 60 }}>
        <Text style={styles.label}>Nama toko *</Text>
        <TextInput style={styles.input} placeholder="Nama toko" placeholderTextColor={C.inkFaint} value={name} onChangeText={setName} />

        <Text style={styles.label}>No. HP *</Text>
        <TextInput style={styles.input} placeholder="contoh: 0812xxxx" placeholderTextColor={C.inkFaint} keyboardType="phone-pad" value={phone} onChangeText={setPhone} />

        <Text style={styles.label}>Alamat *</Text>
        <TextInput style={[styles.input, styles.multiline]} placeholder="Alamat lengkap toko" placeholderTextColor={C.inkFaint} multiline value={address} onChangeText={setAddress} />

        {viewer.role === "supervisor" ? (
          <>
            <Text style={styles.label}>Area *</Text>
            <View style={styles.chipRow}>
              {["SOLO", "DIY", "SEMARANG"].map((a) => (
                <Chip key={a} label={a} active={area === a} onPress={() => setArea(a)} />
              ))}
            </View>
          </>
        ) : null}

        {manual ? (
          <>
            <Text style={styles.label}>Latitude *</Text>
            <TextInput style={styles.input} placeholder="contoh: -7.705600" placeholderTextColor={C.inkFaint} keyboardType="numbers-and-punctuation" autoCorrect={false} value={lat} onChangeText={(t) => isiKoordinat(t, setLat)} />

            <Text style={styles.label}>Longitude *</Text>
            <TextInput style={styles.input} placeholder="contoh: 110.606500" placeholderTextColor={C.inkFaint} keyboardType="numbers-and-punctuation" autoCorrect={false} value={lng} onChangeText={(t) => isiKoordinat(t, setLng)} />

            <TouchableOpacity onPress={bukaMaps}>
              <Text style={styles.mapLink}>🗺️ Cek titik di Google Maps</Text>
            </TouchableOpacity>
          </>
        ) : null}

        <View style={styles.noteBox}>
          <Text style={styles.noteText}>
            {manual
              ? "📍 Salin koordinat dari Google Maps (tekan lama atau klik kanan lokasi toko), lalu tempel di kolom Latitude. Longitude terisi otomatis."
              : "📍 Saat menyimpan, posisi GPS kamu saat ini akan dipakai sebagai koordinat toko. Pastikan kamu berada di lokasi toko."}
          </Text>
        </View>

        <TouchableOpacity style={[styles.btnPrimary, busy && { opacity: 0.6 }]} onPress={doSave} disabled={busy}>
          <Text style={styles.btnText}>{busy ? (manual ? "Menyimpan..." : "Mendeteksi GPS...") : "📍 Simpan & Daftarkan"}</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const createStyles = (C: Colors) => StyleSheet.create({
  center: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24, backgroundColor: C.bg },
  screen: { flex: 1, backgroundColor: C.bg },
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

  label: { fontSize: 12, fontWeight: "800", color: C.inkSoft, marginBottom: 6, marginTop: 14, letterSpacing: 0.3, textTransform: "uppercase" },
  input: {
    backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: R.md,
    padding: 13, fontSize: 15, color: C.ink,
  },
  multiline: { minHeight: 90, textAlignVertical: "top" },

  chipRow: { flexDirection: "row", flexWrap: "wrap" },
  chip: { borderWidth: 1, borderColor: C.border, borderRadius: R.pill, paddingHorizontal: 18, paddingVertical: 9, marginRight: 8, backgroundColor: C.surface },
  chipActive: { backgroundColor: C.primary, borderColor: C.primary },
  chipText: { fontSize: 14, color: C.inkSoft, fontWeight: "700" },
  chipTextActive: { color: C.onPrimary },

  noteBox: { backgroundColor: C.status.warning.bg, borderWidth: 1, borderColor: C.status.warning.border, borderRadius: R.md, padding: 12, marginTop: 18 },
  noteText: { fontSize: 13, color: C.status.warning.fg, lineHeight: 18 },

  mapLink: { color: C.primary, fontSize: 14, fontWeight: "800", marginTop: 12 },

  btnPrimary: {
    backgroundColor: C.primary, borderRadius: R.md, padding: 17, alignItems: "center", marginTop: 22,
    shadowColor: C.primary, shadowOpacity: 0.25, shadowRadius: 10, elevation: 3,
  },
  btnText: { color: C.onPrimary, fontSize: 16, fontWeight: "800" },
});
