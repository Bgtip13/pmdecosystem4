// Header kecil yang menggantikan header penuh saat daftar digulir.
import { View } from "react-native";
import { Text } from "./AppText";
import { useColors } from "../lib/themeContext";
import { TOP_PAD } from "../lib/layout";

export default function HeaderRingkas({ judul }: { judul: string }) {
  const C: any = useColors();
  return (
    <View style={{ backgroundColor: C.surface, paddingTop: TOP_PAD, paddingHorizontal: 20, paddingBottom: 10, borderBottomWidth: 1, borderColor: C.border }}>
      <Text style={{ fontSize: 17, fontWeight: "800", color: C.ink }}>{judul}</Text>
    </View>
  );
}
