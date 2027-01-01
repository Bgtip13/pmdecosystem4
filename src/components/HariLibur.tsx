// Daftar tanggal merah (supervisor): dilewati saat menghitung H+1 / H+2.
import { useState } from "react";
import { Alert, Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useColors } from "../lib/themeContext";

export default function HariLibur({ buka, tutup }: { buka: boolean; tutup: () => void }) {
  const C = useColors();
  const [isi, setIsi] = useState("");
  const daftar = useQuery(api.orderCrm.daftarLibur, buka ? {} : "skip") as string[] | undefined;
  const atur = useMutation(api.orderCrm.aturLibur);
  const balik = (t: string) => t.split("-").reverse().join("-");
  const simpan = (tanggal: string, libur: boolean) =>
    atur({ tanggal, libur }).then(() => setIsi("")).catch((e) => Alert.alert("Gagal", e.message));
  const tombol = { borderWidth: 1, borderColor: C.border, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: C.card };
  const teks = { color: C.ink, fontSize: 14 };
  return (
    <>
      <Modal visible={buka} transparent animationType="fade" onRequestClose={tutup}>
        <View style={{ flex: 1, backgroundColor: "rgba(16,24,40,0.55)", justifyContent: "center", alignItems: "center", padding: 24 }}>
          <View style={{ width: "100%", maxWidth: 380, maxHeight: "80%", backgroundColor: C.card, borderRadius: 24, padding: 20, gap: 12 }}>
            <Text style={[teks, { fontSize: 18, fontWeight: "800" }]}>Tanggal merah</Text>
            <TextInput value={isi} onChangeText={setIsi} placeholder="dd-mm-yyyy" placeholderTextColor={C.inkMuted} style={[teks, { borderWidth: 1, borderColor: C.border, borderRadius: 12, padding: 12 }]} />
            <Pressable style={[tombol, { backgroundColor: C.primary, alignItems: "center" }]} onPress={() => simpan(balik(isi.trim()), true)}><Text style={{ color: C.onPrimary, fontWeight: "700" }}>Tambah</Text></Pressable>
            <ScrollView style={{ flexGrow: 0 }}>
              {(daftar ?? []).map((t) => (
                <View key={t} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 8 }}>
                  <Text style={teks}>{balik(t)}</Text>
                  <Pressable onPress={() => simpan(t, false)}><Text style={{ color: C.primary }}>Hapus</Text></Pressable>
                </View>
              ))}
            </ScrollView>
            <Pressable style={[tombol, { alignItems: "center" }]} onPress={tutup}><Text style={teks}>Tutup</Text></Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
}
