// Kolom cari nama barang CRM Orderan. Sebelum mengetik menampilkan saran dari hafalan sistem.
import { useState } from "react";
import { Modal, Pressable, ScrollView, TouchableOpacity, View } from "react-native";
import { sarankan } from "../../convex/lib/saranBarang";
import { useColors } from "../lib/themeContext";
import AppIcon from "./AppIcon";
import { Text } from "./AppText";
import SearchBar from "./SearchBar";

type Props = { value: string; raw: string; kamus: any; saranAwal?: string[]; onPick: (barang: string) => void };

export default function PilihBarang({ value, raw, kamus, saranAwal = [], onPick }: Props) {
  const C: any = useColors();
  const [buka, setBuka] = useState(false);
  const [cari, setCari] = useState("");
  const q = cari.trim();
  const kata = q.toLowerCase().split(/\s+/);
  const daftar: string[] | undefined = !buka || !kamus ? undefined
    : q ? kamus.katalog.filter((k: string) => kata.every((w) => k.toLowerCase().includes(w))).slice(0, 40)
      : [...new Set([...saranAwal, ...sarankan(value || raw, kamus.katalog, kamus.belajar).saran])];
  const tutup = () => setBuka(false);
  const pilih = (barang: string) => { onPick(barang); tutup(); };
  const baris = (barang: string, label = barang) => (
    <TouchableOpacity key={label} accessibilityRole="button" onPress={() => pilih(barang)}
      style={{ paddingVertical: 12, paddingHorizontal: 10, borderBottomWidth: 1, borderColor: C.border }}>
      <Text style={{ color: C.ink, fontSize: 14 }}>{label}</Text>
    </TouchableOpacity>
  );
  return (
    <View style={{ flex: 1, minWidth: 0 }}>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="Cari nama barang" onPress={() => { setCari(""); setBuka(true); }}
        style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 48, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderRadius: 14, borderColor: value ? C.primary : C.border, backgroundColor: C.surface }}>
        <AppIcon name="search" size={16} color={C.inkMuted} />
        <Text numberOfLines={2} style={{ flex: 1, fontSize: 13, color: value ? C.ink : C.inkMuted, fontWeight: value ? "700" : "400" }}>{value || "Cari nama barang"}</Text>
      </TouchableOpacity>
      <Modal visible={buka} transparent animationType="fade" onRequestClose={tutup}>
        <Pressable onPress={tutup} style={{ flex: 1, backgroundColor: "rgba(16,24,40,0.45)", alignItems: "center", padding: 18, paddingTop: 56 }}>
          <Pressable onPress={() => {}} style={{ width: "100%", maxWidth: 480, maxHeight: "60%", backgroundColor: C.card, borderRadius: 20, padding: 14, gap: 10 }}>
            <Text style={{ color: C.ink, fontWeight: "800", fontSize: 16 }}>{raw || "Pilih barang"}</Text>
            <SearchBar value={cari} onChangeText={setCari} placeholder="Ketik nama atau merek" autoFocus />
            <ScrollView keyboardShouldPersistTaps="handled">
              {!q && saranAwal.length > 0 && <Text style={{ color: C.primary, fontSize: 12, padding: 6 }}>Teratas: terjual di faktur toko ini tapi tidak ada di order</Text>}
              {!daftar ? <Text style={{ color: C.inkMuted, padding: 10 }}>Memuat…</Text> : daftar.map((x) => baris(x))}
              {!!daftar && !daftar.length && <Text style={{ color: C.inkMuted, padding: 10 }}>{q ? "Barang tidak ada di katalog." : "Belum ada saran. Ketik untuk mencari."}</Text>}
              {!!q && !kamus?.katalog.includes(q) && baris(q, `Pakai ketikan "${q}"`)}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}
