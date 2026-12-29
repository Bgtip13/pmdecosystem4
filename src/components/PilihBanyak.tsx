// Pilih banyak barang sekaligus.
import { useState } from "react";
import { Modal, Pressable, ScrollView, TouchableOpacity, View } from "react-native";
import { useColors } from "../lib/themeContext";
import { Text } from "./AppText";
import SearchBar from "./SearchBar";

export default function PilihBanyak({ katalog, onPilih }: { katalog: string[] | undefined; onPilih: (barang: string[]) => void }) {
  const C: any = useColors();
  const [buka, setBuka] = useState(false);
  const [q, setQ] = useState("");
  const [pilih, setPilih] = useState<string[]>([]);
  const kata = q.toLowerCase().split(/\s+/);
  const tombol = (label: string, tekan: () => void) => (
    <TouchableOpacity accessibilityRole="button" onPress={tekan} style={{ minHeight: 44, paddingHorizontal: 14, borderWidth: 1, borderRadius: 12, borderColor: C.primary, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ color: C.primary, fontWeight: "700", fontSize: 13 }}>{label}</Text>
    </TouchableOpacity>
  );
  return (<>
    {tombol("+ Pilih banyak", () => { setQ(""); setPilih([]); setBuka(true); })}
    <Modal visible={buka} transparent animationType="fade" onRequestClose={() => setBuka(false)}>
      <Pressable onPress={() => setBuka(false)} style={{ flex: 1, backgroundColor: "rgba(16,24,40,0.45)", justifyContent: "center", padding: 18 }}>
        <Pressable onPress={() => {}} style={{ maxHeight: "75%", backgroundColor: C.card, borderRadius: 18, padding: 14, gap: 8 }}>
          <SearchBar value={q} onChangeText={setQ} placeholder="Ketik nama atau merek" />
          <ScrollView keyboardShouldPersistTaps="handled">
            {(katalog ?? []).filter((k) => kata.every((w) => k.toLowerCase().includes(w))).slice(0, 60).map((k) => (
              <TouchableOpacity key={k} onPress={() => setPilih((a) => (a.includes(k) ? a.filter((x) => x !== k) : [...a, k]))} style={{ paddingVertical: 12, borderBottomWidth: 1, borderColor: C.border }}>
                <Text style={{ color: pilih.includes(k) ? C.primary : C.ink, fontWeight: pilih.includes(k) ? "800" : "400" }}>{pilih.includes(k) ? "☑ " : "☐ "}{k}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
          {tombol(`Tambahkan ${pilih.length} barang`, () => { onPilih(pilih); setBuka(false); })}
        </Pressable>
      </Pressable>
    </Modal>
  </>);
}
