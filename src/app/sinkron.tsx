import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import SinkronData from "../components/SinkronData";
import TabBar from "../components/TabBar";
import { useColors } from "../lib/themeContext";
import { TOP_PAD } from "../lib/layout";

export default function Sinkron() {
  const C = useColors();
  const router = useRouter();
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={[s.topbar, { backgroundColor: C.surfaceTint }]}>
        <TouchableOpacity onPress={() => (router.canGoBack() ? router.back() : router.replace("/spv" as any))}>
          <Text style={{ color: C.primary, fontSize: 15, fontWeight: "700" }}>‹ Kembali</Text>
        </TouchableOpacity>
        <Text style={[s.title, { color: C.ink }]}>Sinkronisasi Data</Text>
        <Text style={{ fontSize: 13, color: C.inkMuted }}>Data hanya berubah saat Anda menekan Sinkron</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 130 }}>
        <SinkronData />
      </ScrollView>
      <TabBar active="spv" />
    </View>
  );
}

const s = StyleSheet.create({
  topbar: { paddingTop: TOP_PAD, paddingHorizontal: 20, paddingBottom: 16, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
  title: { fontSize: 21, fontWeight: "800", marginTop: 8, marginBottom: 2 },
});
