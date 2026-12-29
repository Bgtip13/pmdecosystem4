// Filter dropdown dengan pencarian (pengganti deretan chip di HP).
import { useState } from "react";
import { Modal, Pressable, ScrollView, TouchableOpacity, View } from "react-native";
import { useColors } from "../lib/themeContext";
import { Text } from "./AppText";
import SearchBar from "./SearchBar";

export default function Pilih({ label, value, options, onChange }: { label: string; value: string; options: [string, string][]; onChange: (v: string) => void }) {
  const C: any = useColors();
  const [buka, setBuka] = useState(false);
  const [q, setQ] = useState("");
  const aktif = options.find((o) => o[0] === value)?.[1] ?? "Pilih…";
  return (
    <View style={{ flexGrow: 1, flexBasis: "45%" }}>
      <TouchableOpacity accessibilityRole="button" onPress={() => { setQ(""); setBuka(true); }}
        style={{ minHeight: 44, paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1, borderColor: C.border, borderRadius: 12, backgroundColor: C.surface }}>
        <Text style={{ fontSize: 10, color: C.inkMuted }}>{label}</Text>
        <Text numberOfLines={1} style={{ fontSize: 13, fontWeight: "700", color: C.ink }}>{aktif}  ▾</Text>
      </TouchableOpacity>
      <Modal visible={buka} transparent animationType="fade" onRequestClose={() => setBuka(false)}>
        <Pressable onPress={() => setBuka(false)} style={{ flex: 1, backgroundColor: "rgba(16,24,40,0.45)", justifyContent: "center", padding: 24 }}>
          <Pressable onPress={() => {}} style={{ maxHeight: "70%", backgroundColor: C.card, borderRadius: 18, padding: 14, gap: 8 }}>
            <SearchBar value={q} onChangeText={setQ} placeholder={`Cari ${label.toLowerCase()}`} />
            <ScrollView keyboardShouldPersistTaps="handled">
              {options.filter((o) => o[1].toLowerCase().includes(q.trim().toLowerCase())).map(([v, l]) => (
                <TouchableOpacity key={v} onPress={() => { onChange(v); setBuka(false); }} style={{ paddingVertical: 13, paddingHorizontal: 8, borderBottomWidth: 1, borderColor: C.border }}>
                  <Text style={{ fontSize: 14, color: v === value ? C.primary : C.ink, fontWeight: v === value ? "800" : "400" }}>{l}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}
