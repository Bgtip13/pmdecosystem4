// Pop up bertema untuk SELURUH aplikasi. Alert.alert bawaan diganti di sini,
// jadi semua pemanggil lama otomatis memakai tampilan ini (HP dan web).
import { useEffect, useState } from "react";
import { Alert, AlertButton, AlertOptions, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useColors } from "../lib/themeContext";

type Item = { id: number; title: string; message?: string; buttons: AlertButton[]; options?: AlertOptions };

let antrean: Item[] = [];
let nomor = 0;
let kabari: () => void = () => {};

Alert.alert = (title: string, message?: string, buttons?: AlertButton[], options?: AlertOptions) => {
  antrean = [...antrean, { id: ++nomor, title: title ?? "", message, buttons: buttons?.length ? buttons : [{ text: "OK" }], options }];
  kabari();
};

function jenis(it: Item) {
  const t = `${it.title} ${it.message ?? ""}`.toLowerCase();
  const judul = it.title.toLowerCase();
  if (it.buttons.some((b) => b.style === "destructive")) return "hapus";
  if (it.buttons.length > 1) return "tanya";
  if (/❌|gagal|error|ditolak/.test(judul)) return "gagal";
  if (/⚠|peringatan|belum|tidak|wajib|perlu|lengkapi|pilih|isi /.test(judul)) return "awas";
  if (/✅|berhasil|sukses|disetujui|tersimpan|disimpan|terkirim|selesai/.test(t)) return "sukses";
  return "info";
}

export default function AppAlertHost() {
  const C = useColors();
  const [, segarkan] = useState(0);
  useEffect(() => {
    kabari = () => segarkan((n) => n + 1);
    kabari(); // tampilkan pop up yang masuk sebelum komponen siap
    return () => { kabari = () => {}; };
  }, []);

  const it = antrean[0];
  if (!it) return null;

  const tutup = (aksi?: () => void) => {
    if (antrean[0]?.id !== it.id) return; // cegah ketuk ganda
    antrean = antrean.slice(1);
    kabari();
    if (aksi) setTimeout(aksi, Platform.OS === "ios" ? 350 : 0);
  };
  const batal = it.buttons.find((b) => b.style === "cancel");
  const kembali = () => {
    if (batal) tutup(() => batal.onPress?.());
    else if (it.options?.cancelable) tutup(it.options.onDismiss);
    else if (it.buttons.length === 1 && !it.buttons[0].onPress) tutup();
  };

  const gaya = {
    sukses: { tanda: "✓", ...C.status.success },
    gagal: { tanda: "✕", ...C.status.danger },
    hapus: { tanda: "!", ...C.status.danger },
    awas: { tanda: "!", ...C.status.warning },
    tanya: { tanda: "?", ...C.status.info },
    info: { tanda: "i", ...C.status.info },
  }[jenis(it)];
  const judul = it.title.replace(/[\u2600-\u27BF\uFE0F]|[\uD83C-\uDBFF][\uDC00-\uDFFF]/g, "").trim();
  const susunTegak = it.buttons.length > 2;
  // Tombol batal selalu di kiri (atau paling bawah bila disusun tegak).
  const urut = [...it.buttons].sort((a, b) => (Number(b.style === "cancel") - Number(a.style === "cancel")) * (susunTegak ? -1 : 1));

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={kembali}>
      <View style={s.latar}>
        <View style={[s.kartu, { backgroundColor: C.card, borderColor: C.border }]}>
          <View style={[s.ikon, { backgroundColor: gaya.bg, borderColor: gaya.border }]}>
            <Text style={[s.tanda, { color: gaya.fg }]}>{gaya.tanda}</Text>
          </View>
          {judul ? <Text style={[s.judul, { color: C.ink }]}>{judul}</Text> : null}
          {it.message ? (
            <ScrollView style={s.gulung}>
              <Text style={[s.pesan, { color: C.inkMuted }]}>{it.message}</Text>
            </ScrollView>
          ) : null}
          <View style={[s.tombolBaris, susunTegak && s.tegak]}>
            {urut.map((b, i) => {
              const sekunder = b.style === "cancel";
              const warna = b.style === "destructive" ? C.status.danger.fg : C.primary;
              return (
                <Pressable
                  key={i}
                  accessibilityRole="button"
                  onPress={() => tutup(() => b.onPress?.())}
                  style={({ pressed }) => [
                    s.tombol, !susunTegak && s.lebar,
                    sekunder ? { borderColor: C.border, backgroundColor: C.card } : { borderColor: warna, backgroundColor: warna },
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <Text style={[s.teksTombol, { color: sekunder ? C.inkSoft : C.onPrimary }]}>{b.text ?? "OK"}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  latar: { flex: 1, backgroundColor: "rgba(16,24,40,0.55)", alignItems: "center", justifyContent: "center", padding: 24 },
  kartu: { width: "100%", maxWidth: 380, maxHeight: "85%", borderRadius: 24, borderWidth: 1, padding: 20, alignItems: "center" },
  ikon: { width: 60, height: 60, borderRadius: 30, borderWidth: 6, alignItems: "center", justifyContent: "center", marginBottom: 14 },
  tanda: { fontSize: 24, fontWeight: "800" },
  judul: { fontSize: 18, fontWeight: "800", textAlign: "center" },
  gulung: { alignSelf: "stretch", flexGrow: 0, flexShrink: 1, marginTop: 8 },
  pesan: { fontSize: 14, lineHeight: 21, textAlign: "center" },
  tombolBaris: { flexDirection: "row", gap: 10, alignSelf: "stretch", marginTop: 20 },
  tegak: { flexDirection: "column" },
  tombol: { minHeight: 46, borderRadius: 14, borderWidth: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 12, paddingVertical: 8 },
  lebar: { flex: 1 },
  teksTombol: { fontSize: 14, fontWeight: "700", textAlign: "center" },
});
