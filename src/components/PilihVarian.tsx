// "Barang A all varian @10": cari nama/brand, centang, isi qty sekali (sama seperti dashboard).
import { useState } from "react";
import { ScrollView, TouchableOpacity, View } from "react-native";
import { useColors } from "../lib/themeContext";
import { Text, TextInput } from "./AppText";
import LogoBrand from "./LogoBrand";
import SearchBar from "./SearchBar";

export default function PilihVarian({ katalog, onTambah, onTutup }: { katalog: string[]; onTambah: (barang: string[], qty: string) => void; onTutup: () => void }) {
  const C: any = useColors();
  const [cari, setCari] = useState("");
  const [qty, setQty] = useState("");
  const [pilih, setPilih] = useState<string[]>([]);
  const kata = cari.toLowerCase().split(/\s+/).filter(Boolean);
  const hasil = kata.length ? katalog.filter((p) => kata.every((k) => p.toLowerCase().includes(k))).sort() : [];
  const semua = hasil.length > 0 && hasil.every((p) => pilih.includes(p));
  const siap = pilih.length > 0 && Number(qty.replace(",", ".")) > 0;
  return (
    <View style={{ borderWidth: 1, borderColor: C.primary, borderRadius: 16, padding: 10, gap: 8 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text style={{ color: C.ink, fontWeight: "800" }}>Tambah semua varian</Text>
        <Text onPress={onTutup} accessibilityRole="button" style={{ color: C.inkMuted, paddingHorizontal: 8 }}>✕</Text>
      </View>
      <SearchBar value={cari} onChangeText={setCari} placeholder="Nama barang / brand" autoFocus />
      {hasil.length > 0 && <Text onPress={() => setPilih(semua ? pilih.filter((x) => !hasil.includes(x)) : [...new Set([...pilih, ...hasil])])}
        style={{ color: C.primary, fontWeight: "700", paddingVertical: 4 }}>{semua ? "Batal pilih semua" : `Pilih semua (${hasil.length})`}</Text>}
      <ScrollView style={{ maxHeight: 260 }} nestedScrollEnabled keyboardShouldPersistTaps="handled">
        {hasil.slice(0, 100).map((p) => {
          const on = pilih.includes(p);
          return <TouchableOpacity key={p} accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => setPilih(on ? pilih.filter((x) => x !== p) : [...pilih, p])}
            style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 8, borderBottomWidth: 1, borderColor: C.border }}>
            <Text style={{ color: on ? C.primary : C.inkFaint, fontSize: 18, width: 20 }}>{on ? "☑" : "☐"}</Text>
            <LogoBrand nama={p} size={28} /><Text style={{ color: C.ink, flex: 1 }}>{p}</Text>
          </TouchableOpacity>;
        })}
      </ScrollView>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <TextInput value={qty} onChangeText={setQty} keyboardType="numeric" placeholder="Qty" placeholderTextColor={C.inkFaint}
          style={{ width: 90, borderWidth: 1, borderColor: C.border, borderRadius: 12, paddingHorizontal: 12, minHeight: 46, color: C.ink }} />
        <TouchableOpacity accessibilityRole="button" disabled={!siap} onPress={() => onTambah(pilih, qty)}
          style={{ flex: 1, minHeight: 46, borderRadius: 12, backgroundColor: C.primary, opacity: siap ? 1 : 0.5, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: C.onPrimary, fontWeight: "800" }}>Tambah {pilih.length} baris</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
