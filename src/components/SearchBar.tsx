import { View, TextInput, TouchableOpacity, StyleSheet, Platform } from "react-native";
import AppIcon from "./AppIcon";
import { useColors } from "../lib/themeContext";

// Kolom pencarian dinamis: dipakai di HP (APK) dan web.
// Lebar mengikuti induknya (100%), tinggi sentuh ≥ 44 supaya nyaman di layar kecil.
export default function SearchBar({
  value, onChangeText, placeholder = "Cari…", style, autoFocus,
}: {
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  style?: any;
  autoFocus?: boolean;
}) {
  const C = useColors();
  return (
    <View style={[s.box, { backgroundColor: C.surface, borderColor: C.border }, style]}>
      <AppIcon name="search" size={16} color={C.inkMuted} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={C.inkFaint}
        autoCapitalize="none"
        autoCorrect={false}
        autoFocus={autoFocus}
        returnKeyType="search"
        clearButtonMode="never"
        style={[s.input, { color: C.ink }, Platform.OS === "web" ? ({ outlineStyle: "none" } as any) : null]}
      />
      {value ? (
        <TouchableOpacity onPress={() => onChangeText("")} hitSlop={10} accessibilityLabel="Hapus pencarian">
          <AppIcon name="closeCircle" size={18} color={C.inkMuted} />
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  box: {
    flexDirection: "row", alignItems: "center", gap: 8,
    borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, minHeight: 44,
    width: "100%",
  },
  input: { flex: 1, fontSize: 15, paddingVertical: 8, minWidth: 0 },
});
