import Pilih from "./Pilih";
import { useEffect, useMemo, useState } from "react";
import { ScrollView, Text, TouchableOpacity, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useConvex, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useColors } from "../lib/themeContext";
import { toFriendlyError } from "../lib/msg";
import { cariJalur, Jalur, jarakKm, petaHtml, Titik } from "../lib/petaHtml";
import PetaView from "./PetaView";
import SearchBar from "./SearchBar";

const hari = (geser: number) => new Date(Date.now() + 7 * 3600000 + geser * 86400000).toISOString().slice(0, 10);

export default function PetaKunjungan() {
  const C = useColors();
  const convex = useConvex();
  const info = useQuery(api.peta.info, {});
  const [mode, setMode] = useState<"toko" | "rute">("toko");
  const [area, setArea] = useState("ALL");
  const [cari, setCari] = useState("");
  const [titik, setTitik] = useState<(Titik & { area: string })[]>([]);
  const [pilih, setPilih] = useState<string | null>(null);
  const [geser, setGeser] = useState(0);
  const [pesan, setPesan] = useState("");

  // Cache per akun di perangkat; unduh hanya kalau sinkron terbaru berbeda.
  useEffect(() => {
    if (!info) return;
    const key = `peta:${info.userId}:${info.area}`;
    (async () => {
      try {
        const lama = JSON.parse((await AsyncStorage.getItem(key)) ?? "null");
        if (lama?.syncedAt === info.syncedAt) return setTitik(lama.titik);
        const baru = await convex.query(api.peta.titik, {});
        setTitik(baru);
        await AsyncStorage.setItem(key, JSON.stringify({ syncedAt: info.syncedAt, titik: baru }));
      } catch (e) { setPesan(toFriendlyError(e)); }
    })();
  }, [info?.syncedAt, info?.userId, info?.area]);

  const sales = useQuery(api.peta.daftarSales, mode === "rute" ? {} : "skip");
  const daftar = (sales ?? []).filter((s) => area === "ALL" || s.area === area);
  const salesId = daftar.find((s) => s.id === pilih)?.id ?? daftar.find((s) => String(s.id) === info?.userId)?.id ?? daftar[0]?.id;
  const rute = useQuery(api.peta.rute, mode === "rute" && salesId ? { salesId, day: hari(geser) } : "skip");

  const needle = cari.trim().toLowerCase();
  const tampil: Titik[] = useMemo(
    () => mode === "rute" ? (rute ?? []).filter((t) => t.lat && t.lng)
      : titik.filter((t) => (area === "ALL" || t.area === area) && t.n.toLowerCase().includes(needle)),
    [mode, rute, titik, area, needle],
  );
  // Jalur disimpan bersama kunci titiknya, supaya rute lama tidak menempel di sales/tanggal lain.
  const kunci = mode === "rute" ? tampil.map((t) => `${t.lat},${t.lng}`).join(";") : "";
  const [hasil, setHasil] = useState<{ kunci: string; jalur: Jalur | null } | null>(null);
  useEffect(() => {
    if (mode !== "rute" || tampil.length < 2) return;
    const c = new AbortController();
    const batas = setTimeout(() => c.abort(), 12000);
    let batal = false;
    cariJalur(tampil, c.signal)
      .then((jalur) => { if (!batal) setHasil({ kunci, jalur }); })
      .catch(() => { if (!batal) setHasil({ kunci, jalur: null }); });
    return () => { batal = true; clearTimeout(batas); c.abort(); };
  }, [kunci]); // eslint-disable-line react-hooks/exhaustive-deps
  const siap = hasil?.kunci === kunci ? hasil : null;
  // jarak[i] = km dari toko sebelumnya. Cadangan bila layanan rute gagal: garis lurus (ditandai).
  const jarak: (number | null)[] = mode !== "rute" ? [] : tampil.map((t, i) =>
    i === 0 || !siap ? null : siap.jalur ? siap.jalur.km[i - 1] : jarakKm([tampil[i - 1], t]));
  const lurus = !!siap && !siap.jalur;
  const label = jarak.map((k) => (k == null ? "" : `${lurus ? "±" : ""}${k.toFixed(1)} km`));
  const total = jarak.reduce<number>((s, k) => s + (k ?? 0), 0);
  const html = useMemo(() => petaHtml(tampil, mode === "rute", C.primary, siap?.jalur?.garis, label), [tampil, mode, C.primary, siap]);

  const chip = (key: string, label: string, on: boolean, press: () => void) => (
    <TouchableOpacity key={key} onPress={press} style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, marginRight: 8, borderWidth: 1, borderColor: on ? C.primary : C.border, backgroundColor: on ? C.primary : C.surface }}>
      <Text style={{ fontSize: 13, fontWeight: "700", color: on ? C.onPrimary : C.inkSoft }}>{label}</Text>
    </TouchableOpacity>
  );
  const deret = (isi: any) => <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }}>{isi}</ScrollView>;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ padding: 12, gap: 8 }}>
        {deret([chip("toko", "Semua toko", mode === "toko", () => setMode("toko")), chip("rute", "Rute kunjungan", mode === "rute", () => setMode("rute"))])}
        {info?.semua && <View style={{ flexDirection: "row" }}><Pilih label="Area" value={area} onChange={setArea} options={[["ALL", "Semua Area"], ["SOLO", "SOLO"], ["DIY", "DIY"], ["SEMARANG", "SEMARANG"]]} /></View>}
        {mode === "toko" ? <SearchBar value={cari} onChangeText={setCari} placeholder="Cari toko di peta" /> : (
          <>
            <View style={{ flexDirection: "row" }}><Pilih label="Sales" value={String(salesId ?? "")} onChange={(v) => setPilih(daftar.find((x) => String(x.id) === v)?.id as any)} options={daftar.map((x) => [String(x.id), x.nama] as [string, string])} /></View>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              {chip("prev", "‹", false, () => setGeser(geser - 1))}
              <Text style={{ color: C.ink, fontWeight: "700" }}>{geser === 0 ? "Hari ini" : hari(geser)}</Text>
              {chip("next", "›", false, () => setGeser(Math.min(0, geser + 1)))}
            </View>
          </>
        )}
      </View>
      <View style={{ flex: 1, minHeight: 320, marginHorizontal: 12, borderRadius: 20, overflow: "hidden", borderWidth: 1, borderColor: C.border }}>
        <PetaView html={html} />
      </View>
      <View style={{ margin: 12, padding: 14, borderRadius: 18, backgroundColor: C.surface, elevation: 3, flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: C.ink, fontWeight: "800" }}>
            {mode === "rute" ? `${tampil.length} kunjungan${siap ? ` • ${lurus ? "±" : ""}${total.toFixed(1)} km` : ""}` : `${tampil.length} toko di peta`}
          </Text>
          <Text style={{ color: C.inkMuted, fontSize: 12 }}>
            {pesan || (mode === "rute" ? (tampil.length < 2 ? "Jarak muncul mulai kunjungan kedua" : !siap ? "Mencari rute jalan…" : lurus ? "Rute jalan gagal dimuat. ± = jarak garis lurus" : "Perkiraan rute jalan antar titik check-in") : info?.syncedAt ? `${info.tanpa} toko belum punya titik` : "Menunggu supervisor menyinkronkan peta")}
          </Text>
          {mode === "rute" && tampil.length > 0 && (
            <ScrollView style={{ maxHeight: 132, marginTop: 8 }}>
              {tampil.map((t, i) => (
                <View key={i} style={{ flexDirection: "row", gap: 8, paddingVertical: 5, borderTopWidth: 1, borderTopColor: C.border }}>
                  <Text style={{ width: 22, color: C.inkMuted, fontSize: 12 }}>{i + 1}</Text>
                  <Text numberOfLines={1} style={{ flex: 1, color: C.ink, fontSize: 12 }}>{t.n}</Text>
                  <Text style={{ color: C.ink, fontWeight: "700", fontSize: 12 }}>{i === 0 ? "awal" : label[i] ? `+${label[i]}` : "…"}</Text>
                </View>
              ))}
            </ScrollView>
          )}
        </View>
      </View>
    </View>
  );
}
