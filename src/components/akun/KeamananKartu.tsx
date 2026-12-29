// Pengaturan Akun → Keamanan: daftar, uji/ubah, dan matikan sidik jari / wajah.
import { useEffect, useState } from "react";
import { Switch, TouchableOpacity, View } from "react-native";
import { aktifkanBiometrik, biometrikAktif, cekBiometrik, matikanBiometrik, verifikasiBiometrik } from "../../lib/biometrik";
import { useColors } from "../../lib/themeContext";
import { Text } from "../AppText";

export default function KeamananKartu({ id, nama, style }: { id: string; nama: string; style?: any }) {
  const C: any = useColors();
  const [dukung, setDukung] = useState<{ bisa: boolean; label: string; alasan?: string } | null>(null);
  const [aktif, setAktif] = useState(false);
  const [info, setInfo] = useState("");
  useEffect(() => { cekBiometrik().then(setDukung); biometrikAktif(id).then(setAktif); }, [id]);

  const ubah = async (nyala: boolean) => {
    setInfo("");
    if (nyala) {
      const ok = await aktifkanBiometrik(id, nama);
      setAktif(ok); setInfo(ok ? "Aktif di perangkat ini." : "Belum aktif, verifikasi dibatalkan.");
    } else if (await verifikasiBiometrik(id)) {
      await matikanBiometrik(id); setAktif(false); setInfo("Dimatikan. Kunci tetap memakai password.");
    }
  };
  const daftarUlang = async () => {
    if (!(await verifikasiBiometrik(id))) return;
    setInfo((await aktifkanBiometrik(id, nama)) ? "Pendaftaran diperbarui." : "Pendaftaran lama tetap dipakai.");
  };

  return (
    <View style={[{ backgroundColor: C.card, borderWidth: 1, borderColor: C.border, borderRadius: 18, padding: 14, gap: 8, marginTop: 14 }, style]}>
      <Text style={{ color: C.ink, fontWeight: "800", fontSize: 15 }}>Keamanan</Text>
      <Text style={{ color: C.inkMuted, fontSize: 12 }}>Konfirmasi selalu diminta setelah aplikasi ditutup.</Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Text style={{ color: C.ink, flex: 1 }}>{dukung?.label ?? "Sidik jari / wajah"}</Text>
        <Switch value={aktif} onValueChange={ubah} disabled={!dukung?.bisa} trackColor={{ true: C.primary, false: C.border }} />
      </View>
      {aktif && <TouchableOpacity onPress={daftarUlang}><Text style={{ color: C.primary, fontWeight: "700", paddingVertical: 6 }}>Daftarkan ulang</Text></TouchableOpacity>}
      {!!(dukung?.alasan || info) && <Text style={{ color: C.inkMuted, fontSize: 12 }}>{dukung?.alasan || info}</Text>}
    </View>
  );
}
