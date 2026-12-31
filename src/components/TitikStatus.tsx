// Titik status di header: merah offline, kuning sinyal lemah / GPS susah, biru GPS tidak stabil, hijau online.
// Hanya membaca GPS bila izin SUDAH diberikan; aturan GPS untuk kunjungan & tambah toko tidak berubah.
import { useEffect, useState } from "react";
import { Alert, AppState, Platform, TouchableOpacity, View } from "react-native";
import * as Location from "expo-location";
import { useConvexConnectionState } from "convex/react";

type Ukur = { ping: "baik" | "lemah" | "gagal"; gps: "baik" | "goyang" | "susah" };
let data: Ukur = { ping: "baik", gps: "baik" };
const pendengar = new Set<(u: Ukur) => void>();
let timer: any = null;
let akhir: { lat: number; lng: number } | null = null;
let sibuk = false;

const batas = <T,>(p: Promise<T>, ms: number) => Promise.race([p, new Promise<null>((r) => setTimeout(() => r(null), ms))]);

async function ukurPing(): Promise<Ukur["ping"]> {
  const mulai = Date.now();
  try {
    const r = await batas(fetch(`${process.env.EXPO_PUBLIC_CONVEX_URL}/version`), 8000);
    return !r ? "lemah" : Date.now() - mulai > 2500 ? "lemah" : "baik";
  } catch { return "gagal"; }
}

async function ukurGps(): Promise<Ukur["gps"]> {
  if (Platform.OS === "web") return "baik";
  try {
    if (!(await Location.getForegroundPermissionsAsync()).granted) return "baik"; // tidak pernah meminta izin di sini
    if (!(await Location.hasServicesEnabledAsync())) return "susah";
    const p: any = await batas(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }), 12000);
    if (!p) return "susah";
    const { latitude: lat, longitude: lng, accuracy, speed } = p.coords;
    // Lompatan > 100 m saat diam = tidak stabil.
    const lompat = akhir && (speed ?? 0) < 1 && Math.hypot(lat - akhir.lat, lng - akhir.lng) * 111000 > 100;
    akhir = { lat, lng };
    if ((accuracy ?? 999) > 100) return "susah";
    return (accuracy ?? 0) > 35 || lompat ? "goyang" : "baik";
  } catch { return "susah"; }
}

async function ukur() {
  if (sibuk || AppState.currentState === "background") return;
  sibuk = true;
  const [ping, gps] = await Promise.all([ukurPing(), ukurGps()]);
  sibuk = false;
  data = { ping, gps };
  pendengar.forEach((f) => f(data));
}

export default function TitikStatus() {
  const [u, setU] = useState(data);
  const sambung = useConvexConnectionState();
  useEffect(() => {
    pendengar.add(setU);
    if (!timer) { ukur(); timer = setInterval(ukur, 45000); }
    return () => { pendengar.delete(setU); if (!pendengar.size) { clearInterval(timer); timer = null; } };
  }, []);

  const putus = !sambung.isWebSocketConnected && (sambung.hasEverConnected || sambung.connectionRetries > 1);
  const [warna, arti] = putus || u.ping === "gagal" ? ["#D92D20", "Offline"]
    : u.ping === "lemah" ? ["#EAB308", "Sinyal lemah"]
    : u.gps === "susah" ? ["#EAB308", "Titik GPS susah didapatkan"]
    : u.gps === "goyang" ? ["#2563EB", "GPS tidak stabil"]
    : ["#16A34A", "Online"];

  return (
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Status: ${arti}`} hitSlop={14} onPress={() => { ukur(); if (Platform.OS === "web") window.alert(arti); else Alert.alert("Status koneksi", arti); }}>
      <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: warna }} />
    </TouchableOpacity>
  );
}
