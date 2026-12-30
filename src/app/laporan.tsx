import GlobalHeader from "../components/GlobalHeader";
import IOSSpinner from "../components/IOSSpinner";
import { View, ScrollView, StyleSheet } from "react-native";
import { Text } from "../components/AppText";
import { useRouter } from "expo-router";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { openExternal } from "../lib/externalLinks";
import TabBar from "../components/TabBar";
import { MenuSections } from "../components/MenuTiles";
import { laporanSections } from "../lib/mobileMenus";
import { TOP_PAD } from "../lib/layout";
import { useColors, useStyles } from "../lib/themeContext";
import type { Colors } from "../lib/colors";

export default function Laporan() {
  const C = useColors();
  const styles = useStyles(createStyles);
  const router = useRouter();
  const viewer = useQuery(api.users.viewer) as any;

  if (!viewer) {
    return <View style={styles.center}><IOSSpinner size="large" color={C.primary} /></View>;
  }

  const isPpic = viewer.role === "ppic";
  const sections = laporanSections(C, viewer.role);

  return (
    <View style={styles.screen}>
      <GlobalHeader title="Laporan" subtitle={isPpic ? "Belum ada laporan untuk akun ini" : "Pencapaian penjualan & target"}
        desktop={
      <View style={styles.topbar}>
        <Text style={styles.brand}>PMD Ecosystem</Text>
        <Text style={styles.title}>Laporan</Text>
        <Text style={styles.meta}>
          {isPpic ? "Belum ada laporan untuk akun ini" : "Pencapaian penjualan & target"}
        </Text>
      </View>
        }
      />

      <ScrollView contentContainerStyle={styles.body}>
        {sections.length === 0 ? (
          <Text style={styles.note}>Belum ada laporan yang tersedia.</Text>
        ) : (
          <MenuSections sections={sections} onPress={(it) => (it.to.startsWith("http") ? openExternal(it.to) : router.push(it.to as any))} />
        )}

        <Text style={styles.note}>
          {isPpic
            ? "Akun PPIC tidak memiliki menu laporan di sini."
            : viewer.role === "supervisor"
              ? "Anda melihat semua area — pakai filter area di dalam tiap laporan."
              : `Data laporan otomatis mengikuti area Anda (${viewer.area ?? "-"}).`}
        </Text>
      </ScrollView>

      <TabBar active="laporan" />
    </View>
  );
}

const createStyles = (C: Colors) => StyleSheet.create({
  center: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24, backgroundColor: C.bg },
  screen: { flex: 1, backgroundColor: C.bg },
  topbar: {
    backgroundColor: C.surfaceTint,
    paddingTop: TOP_PAD,
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    shadowColor: "#101828",
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  brand: { fontSize: 11, fontWeight: "800", color: C.primary, letterSpacing: 1.1, textTransform: "uppercase", marginBottom: 2 },
  title: { fontSize: 21, fontWeight: "800", color: C.ink, letterSpacing: -0.2, marginTop: 2 },
  meta: { fontSize: 13, color: C.inkMuted, marginTop: 3, lineHeight: 18 },
  body: { padding: 20, paddingBottom: 130 },
  note: { fontSize: 12, color: C.inkMuted, marginTop: 16, paddingHorizontal: 4, lineHeight: 17 },
});
