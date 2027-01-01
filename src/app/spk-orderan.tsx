import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import GlobalHeader from "../components/GlobalHeader";
import { ScrollView, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "../components/AppText";
import CrmDaftar from "../components/CrmDaftar";
import { useRef, type ComponentRef } from "react";
import TabBar from "../components/TabBar";
import { TOP_PAD } from "../lib/layout";
import { useColors } from "../lib/themeContext";

export default function Screen() {
  const C: any = useColors();
  const router = useRouter();
  const gulir = useRef<ComponentRef<typeof ScrollView>>(null);
  const posisi = useRef(0);
  const insets = useSafeAreaInsets();
  const viewer = useQuery(api.users.viewer) as any;
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <GlobalHeader title="Lost Order" subtitle="Barang belum / kurang terealisasi"
        desktop={
      <View style={{ backgroundColor: C.surfaceTint, paddingTop: TOP_PAD, paddingHorizontal: 20, paddingBottom: 16, borderBottomLeftRadius: 24, borderBottomRightRadius: 24, elevation: 3 }}>
        <Text style={{ color: C.primary, fontSize: 12, fontWeight: "800", letterSpacing: 1 }}>PMD ECOSYSTEM</Text>
        <TouchableOpacity onPress={() => (router.canGoBack() ? router.back() : router.replace("/beranda" as any))} style={{ paddingVertical: 8 }}>
          <Text style={{ color: C.primary, fontSize: 15, fontWeight: "700" }}>‹ Menu</Text>
        </TouchableOpacity>
        <Text style={{ fontSize: 21, fontWeight: "800", color: C.ink }}>Lost Order</Text>
        <Text style={{ fontSize: 13, color: C.inkMuted }}>Barang belum / kurang terealisasi</Text>
      </View>
        }
      />
      <ScrollView ref={gulir} scrollEventThrottle={32} onScroll={(e) => { const y = e.nativeEvent.contentOffset.y; posisi.current = y; }} contentContainerStyle={{ padding: 16, paddingBottom: 150 + insets.bottom }} keyboardShouldPersistTaps="handled">
        <CrmDaftar mode="spk" bisaIsi={viewer?.role !== "ppic"} isSuper={false} gulirKe={(node) => node?.measureInWindow((_x: number, y: number) => gulir.current?.scrollTo({ y: Math.max(0, posisi.current + y - 200), animated: false }))} />
      </ScrollView>
      <TabBar active="spk" />
    </View>
  );
}
