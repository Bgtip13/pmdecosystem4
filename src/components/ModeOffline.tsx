// Mode offline (APK) untuk sales lapangan: berdiri sendiri, tidak butuh server maupun navigasi.
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, AppState, BackHandler, Platform, ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import { useConvex, useConvexAuth, useConvexConnectionState, useMutation, useQuery } from "convex/react";
import * as Location from "expo-location";
import { api } from "../../convex/_generated/api";
import { tgl, tglJam } from "../../convex/lib/tgl";
import { bacaAntrean, bacaPaket, dengar, hapusItem, hapusPaket, kirimAntrean, simpanFoto, simpanItem, simpanPaket, type Antrean } from "../lib/offline";
import { useColors } from "../lib/themeContext";
import { Text } from "./AppText";
import VisitResultForm from "./VisitResultForm";

export default function ModeOffline() {
  return Platform.OS === "web" ? null : <Isi />;
}

const hariIni = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
function meter(a: number, b: number, c: number, d: number) {
  const r = (x: number) => (x * Math.PI) / 180;
  const h = Math.sin(r(c - a) / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(r(d - b) / 2) ** 2;
  return Math.round(2 * 6371000 * Math.asin(Math.sqrt(h)));
}
async function posisi() {
  if ((await Location.requestForegroundPermissionsAsync()).status !== "granted") throw new Error("Izin lokasi belum diaktifkan.");
  const p: any = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
  return { lat: p.coords.latitude as number, lng: p.coords.longitude as number, mock: p.mocked === true };
}

function Isi() {
  const C: any = useColors();
  const convex = useConvex();
  const tersambung = useConvexConnectionState().isWebSocketConnected;
  const { isAuthenticated, isLoading } = useConvexAuth();
  const viewer = useQuery(api.users.viewer) as any;
  const generateUploadUrl = useMutation(api.files.generateUploadUrl);
  const kirim = useMutation(api.offline.kirim);
  const [paket, setPaket] = useState<any>(null);
  const [antrean, setAntrean] = useState<Antrean[]>([]);
  const [offline, setOffline] = useState(false);
  const [buka, setBuka] = useState(false);
  const [isi, setIsi] = useState<Antrean | null>(null);
  const [sibuk, setSibuk] = useState("");
  const pernahSambung = useRef(false);

  const muat = useCallback(() => { bacaPaket().then(setPaket); bacaAntrean().then(setAntrean); }, []);
  useEffect(() => { muat(); return dengar(muat); }, [muat]);

  // Dianggap offline kalau terputus lebih dari 4 detik (menghindari kedip saat sinyal goyang).
  useEffect(() => {
    if (tersambung) { pernahSambung.current = true; setOffline(false); return; }
    const t = setTimeout(() => setOffline(true), 4000);
    return () => clearTimeout(t);
  }, [tersambung]);
  // Aplikasi dibuka tanpa sinyal → langsung ke mode offline.
  const punyaPaket = !!paket;
  useEffect(() => { if (offline && punyaPaket && !pernahSambung.current) setBuka(true); }, [offline, punyaPaket]);

  // Keluar akun (dalam keadaan tersambung) → bekal dihapus. Antrean tetap disimpan.
  useEffect(() => { if (tersambung && !isLoading && !isAuthenticated) hapusPaket(); }, [tersambung, isLoading, isAuthenticated]);

  const userId: string | undefined = viewer?._id;
  const peran: string | undefined = viewer?.role;
  const segarkan = useCallback(async () => {
    if (!tersambung || !userId) return;
    if (peran !== "field") { await hapusPaket(); return; }
    try {
      await kirimAntrean(userId, async (uri) => {
        const url = await generateUploadUrl();
        const blob = await (await fetch(uri)).blob();
        const up = await fetch(url, { method: "POST", headers: { "Content-Type": "image/jpeg" }, body: blob });
        if (!up.ok) throw new Error(`Upload foto gagal (${up.status}).`);
        return (await up.json()).storageId;
      }, (a) => kirim(a));
      const p = await convex.query(api.offline.paket, {});
      if (p) await simpanPaket(p);
    } catch { /* dicoba lagi pada kesempatan berikutnya */ }
  }, [tersambung, userId, peran, convex, generateUploadUrl, kirim]);
  // Check-in/out yang dilakukan online langsung memperbarui bekal (langganan ini sudah dipakai layar lain).
  const berjalanId = (useQuery(api.visits.getMyOngoing, peran === "field" ? {} : "skip") as any)?.visit?._id;
  const terbaru = useRef(segarkan);
  terbaru.current = segarkan;
  useEffect(() => { terbaru.current(); }, [tersambung, userId, peran, berjalanId]);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => { if (s === "active") terbaru.current(); });
    const t = setInterval(() => terbaru.current(), 15 * 60_000);
    return () => { sub.remove(); clearInterval(t); };
  }, []);
  useEffect(() => {
    if (!buka) return;
    const h = BackHandler.addEventListener("hardwareBackPress", () => { if (isi) setIsi(null); else setBuka(false); return true; });
    return () => h.remove();
  }, [buka, isi]);

  const milik = antrean.filter((a) => a.userId === (paket?.userId ?? userId));
  const draf = milik.find((a) => !a.checkoutAt);
  const menunggu = milik.filter((a) => a.checkoutAt);
  if (!paket && !milik.length) return null;

  const serverBerjalan = paket?.berjalan && !milik.some((a) => a.visitId === paket.berjalan.visitId) ? paket.berjalan : null;
  const dipakai = new Set(milik.map((a) => a.scheduleId).filter(Boolean));
  const jadwal = (paket?.jadwal ?? []).filter((j: any) => j.dateKey === hariIni());

  const coba = async (label: string, f: () => Promise<void>) => {
    if (sibuk) return;
    setSibuk(label);
    try { await f(); } catch (e: any) { Alert.alert("Belum bisa", e?.message ?? "Coba lagi."); }
    setSibuk("");
  };
  const checkIn = (j: any) => coba(j.scheduleId, async () => {
    const p = await posisi();
    if (j.lat != null && j.lng != null) {
      const m = meter(p.lat, p.lng, j.lat, j.lng);
      if (m > 200) throw new Error(`Kamu ${m} m dari toko (batas 200 m).`);
    }
    await simpanItem({ clientId: `${paket.userId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, userId: paket.userId,
      toko: j.toko, scheduleId: j.scheduleId, checkinAt: Date.now(), checkinLat: p.lat, checkinLng: p.lng, mock: p.mock });
  });
  const lanjutServer = () => setIsi({ clientId: `server-${serverBerjalan.visitId}`, userId: paket.userId, toko: serverBerjalan.toko,
    visitId: serverBerjalan.visitId, checkinAt: serverBerjalan.checkinAt, checkinLat: 0, checkinLng: 0, mock: false });

  const tombol = (label: string, onPress: () => void, utama = true) => (
    <TouchableOpacity accessibilityRole="button" onPress={onPress} style={[s.tombol, { backgroundColor: utama ? C.primary : "transparent", borderColor: C.primary }]}>
      <Text style={{ color: utama ? C.onPrimary : C.primary, fontWeight: "800" }}>{label}</Text>
    </TouchableOpacity>
  );
  const kartu = [s.kartu, { backgroundColor: C.card, borderColor: C.border }];
  const redup = { color: C.inkMuted, fontSize: 12 };
  const judul = { color: C.ink, fontWeight: "800" as const };

  if (!buka) {
    if (!offline && !menunggu.length && !draf) return null;
    return (
      <TouchableOpacity accessibilityRole="button" onPress={() => setBuka(true)} style={[s.pita, { backgroundColor: C.ink }]}>
        <Text style={{ color: C.bg, fontWeight: "800", textAlign: "center" }}>
          {offline ? "Sinyal hilang · Buka Mode Offline" : menunggu.length ? `${menunggu.length} kunjungan menunggu dikirim` : "Kunjungan offline belum check-out"}
        </Text>
      </TouchableOpacity>
    );
  }

  return (
    <View style={[StyleSheet.absoluteFill, s.layar, { backgroundColor: C.bg }]}>
      <View style={[s.atas, { borderColor: C.border, backgroundColor: C.card }]}>
        <View style={{ flex: 1 }}>
          <Text style={[judul, { fontSize: 18 }]}>Mode Offline</Text>
          <Text style={redup}>{offline ? "Tanpa sinyal. Data disimpan di HP." : "Sudah online."}{paket ? ` Jadwal diambil ${tglJam(paket.diambil)}.` : ""}</Text>
        </View>
        {tombol("Tutup", () => { setIsi(null); setBuka(false); }, false)}
      </View>

      {isi ? (
        <View style={{ padding: 14, flex: 1 }}>
          <Text style={[judul, { marginBottom: 6 }]}>{isi.toko}</Text>
          <VisitResultForm requirePhotos submitLabel="Check-out & simpan" upload={simpanFoto} onCancel={() => setIsi(null)} maxHeight={520}
            onSubmit={async (hasil) => {
              if (hasil.metWith !== "toko_tutup" && Date.now() - isi.checkinAt < 300_000)
                throw new Error(`Kunjungan minimal 5 menit. Tunggu ${Math.ceil((300_000 - (Date.now() - isi.checkinAt)) / 60_000)} menit lagi.`);
              const p = await posisi();
              await simpanItem({ ...isi, checkoutAt: Date.now(), checkoutLat: p.lat, checkoutLng: p.lng, mock: isi.mock || p.mock, hasil });
              setIsi(null);
              if (tersambung) terbaru.current();
              else Alert.alert("Tersimpan", "Kunjungan akan dikirim otomatis saat ada sinyal.");
            }} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 14, gap: 10 }}>
          {(draf || serverBerjalan) && <View style={kartu}>
            <Text style={redup}>Sedang berkunjung sejak {tglJam((draf ?? serverBerjalan).checkinAt)}</Text>
            <Text style={judul}>{(draf ?? serverBerjalan).toko}</Text>
            {tombol("Isi hasil & check-out", () => (draf ? setIsi(draf) : lanjutServer()))}
            {draf && tombol("Batalkan check-in", () => Alert.alert("Batalkan check-in?", draf.toko, [{ text: "Tidak" }, { text: "Batalkan", style: "destructive", onPress: () => hapusItem(draf) }]), false)}
          </View>}

          {menunggu.length > 0 && <View style={kartu}>
            <Text style={judul}>Menunggu dikirim ({menunggu.length})</Text>
            {menunggu.map((a) => <View key={a.clientId} style={{ gap: 4 }}>
              <Text style={{ color: C.ink }}>{a.toko} · {tglJam(a.checkinAt)}</Text>
              {!!a.galat && <Text style={{ color: C.status.danger.fg, fontSize: 12 }}>{a.galat}</Text>}
              {!!a.galat && tombol("Hapus dari antrean", () => Alert.alert("Hapus data ini?", "Data belum terkirim dan tidak bisa dikembalikan.", [{ text: "Batal" }, { text: "Hapus", style: "destructive", onPress: () => hapusItem(a) }]), false)}
            </View>)}
            {!offline && tombol("Kirim sekarang", () => terbaru.current())}
          </View>}

          <Text style={judul}>Jadwal hari ini, {tgl(hariIni())}</Text>
          {!jadwal.length && <Text style={redup}>Tidak ada jadwal tersimpan untuk hari ini. Buka aplikasi sekali saat ada sinyal.</Text>}
          {jadwal.map((j: any) => <View key={j.scheduleId} style={kartu}>
            <Text style={judul}>{j.toko}</Text>
            {j.status === "DONE" || dipakai.has(j.scheduleId) ? <Text style={redup}>{j.status === "DONE" ? "Selesai" : "Tersimpan di HP"}</Text>
              : j.status === "ONGOING" ? <Text style={redup}>Sedang berjalan</Text>
              : !j.storeId ? <Text style={redup}>Toko belum terhubung. Kerjakan saat online.</Text>
              : !offline ? <Text style={redup}>Sudah online: kerjakan lewat menu Visit Plan.</Text>
              : draf || serverBerjalan ? <Text style={redup}>Selesaikan kunjungan berjalan dulu.</Text>
              : tombol(sibuk === j.scheduleId ? "Mencari lokasi…" : "Check-in", () => checkIn(j))}
          </View>)}
        </ScrollView>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  layar: { zIndex: 800, elevation: 800, paddingTop: 36 },
  atas: { flexDirection: "row", alignItems: "center", gap: 10, padding: 14, borderBottomWidth: 1 },
  kartu: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 8 },
  tombol: { minHeight: 44, paddingHorizontal: 16, borderWidth: 1, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  pita: { position: "absolute", left: 14, right: 14, bottom: 92, zIndex: 700, elevation: 700, borderRadius: 14, padding: 14 },
});
