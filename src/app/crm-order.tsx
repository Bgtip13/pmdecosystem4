import { ScrollView, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import { Text } from "../components/AppText";
import CrmOrder from "../components/CrmOrder";
import TabBar from "../components/TabBar";
import { TOP_PAD } from "../lib/layout";
import { useColors } from "../lib/themeContext";

export default function Screen() {
  const C: any = useColors();
  const router = useRouter();
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ backgroundColor: C.surfaceTint, paddingTop: TOP_PAD, paddingHorizontal: 20, paddingBottom: 16, borderBottomLeftRadius: 24, borderBottomRightRadius: 24, elevation: 3 }}>
        <Text style={{ color: C.primary, fontSize: 12, fontWeight: "800", letterSpacing: 1 }}>PMD ECOSYSTEM</Text>
        <TouchableOpacity onPress={() => (router.canGoBack() ? router.back() : router.replace("/beranda" as any))} style={{ paddingVertical: 8 }}>
          <Text style={{ color: C.primary, fontSize: 15, fontWeight: "700" }}>‹ Menu</Text>
        </TouchableOpacity>
        <Text style={{ fontSize: 21, fontWeight: "800", color: C.ink }}>CRM Orderan</Text>
        <Text style={{ fontSize: 13, color: C.inkMuted }}>Realisasi order dan alasan</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 110 }} keyboardShouldPersistTaps="handled">
        <CrmOrder />
      </ScrollView>
      <TabBar active="spk" />
    </View>
  );
}
