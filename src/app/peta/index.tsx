import { Text, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import PetaKunjungan from "../../components/PetaKunjungan";
import { useColors } from "../../lib/themeContext";
import { TOP_PAD } from "../../lib/layout";

export default function Peta() {
  const C = useColors();
  const router = useRouter();
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ backgroundColor: C.surfaceTint, paddingTop: TOP_PAD, paddingHorizontal: 20, paddingBottom: 14, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 }}>
        <TouchableOpacity onPress={() => (router.canGoBack() ? router.back() : router.replace("/beranda" as any))}>
          <Text style={{ color: C.primary, fontWeight: "700", paddingVertical: 8 }}>‹ Menu</Text>
        </TouchableOpacity>
        <Text style={{ fontSize: 21, fontWeight: "800", color: C.ink }}>Map Kunjungan</Text>
      </View>
      <PetaKunjungan />
    </View>
  );
}
