import GlobalHeader from "../components/GlobalHeader";
import IOSSpinner from "../components/IOSSpinner";
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import TabBar from "../components/TabBar";
import { MenuSections } from "../components/MenuTiles";
import { spvSections } from "../lib/mobileMenus";
import { theme } from "../lib/theme";
import { TOP_PAD } from "../lib/layout";

import { useColors, useStyles } from "../lib/themeContext";
import type { Colors } from "../lib/colors";
const { radius: R } = theme;

const SHADOW = {
  shadowColor: "#101828",
  shadowOpacity: 0.05,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 3 },
  elevation: 2,
};

export default function SpvHub() {
  const C = useColors();
  const styles = useStyles(createStyles);
  const router = useRouter();
  const viewer = useQuery(api.users.viewer) as any;
  const pending = useQuery(api.locationRequests.listPendingRequests) as any;
  const jadwalPending = useQuery(api.jadwalRequests.pendingCount) as any;

  if (!viewer) {
    return <View style={styles.center}><IOSSpinner size="large" color={C.primary} /></View>;
  }

  if (viewer.role !== "supervisor") {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyTitle}>Khusus Supervisor</Text>
        <TouchableOpacity style={styles.btnOutline} onPress={() => { if (router.canGoBack()) router.back(); else router.replace("/beranda"); }}>
          <Text style={styles.btnOutlineText}>Kembali</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const pendingCount = pending === undefined ? null : pending.length;

  const approvalCount = (jadwalPending ?? 0) + (pendingCount ?? 0);
  const sections = spvSections(C, viewer.role);
  // Persetujuan langsung ke tab yang ada isinya
  const goTo = (it: any) => {
    if (it.key === "approval") {
      router.push(((jadwalPending ?? 0) === 0 && (pendingCount ?? 0) > 0 ? "/spv-approval?tab=lokasi" : "/spv-approval?tab=jadwal") as any);
      return;
    }
    router.push(it.to as any);
  };

  return (
    <View style={styles.screen}>
      <GlobalHeader title="Menu Supervisor" subtitle="Kelola semua aktivitas di sini"
        desktop={
      <View style={styles.topbar}>
        <TouchableOpacity onPress={() => { if (router.canGoBack()) router.back(); else router.replace("/beranda"); }} style={styles.backBtn}>
          <Text style={styles.backText}>‹ Kembali</Text>
        </TouchableOpacity>
        <Text style={styles.brand}>PMD Ecosystem</Text>
        <Text style={styles.title}>Menu Supervisor</Text>
        <Text style={styles.meta}>Halo, {viewer.name} — kelola semua aktivitas di sini</Text>
      </View>
        }
      />

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 130 }}>
        <MenuSections sections={sections} badges={{ approval: approvalCount }} onPress={goTo} />
      </ScrollView>

      <TabBar active="spv" />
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
  backBtn: { alignSelf: "flex-start" },
  backText: { color: C.primary, fontSize: 15, fontWeight: "700" },
  brand: { fontSize: 11, fontWeight: "800", color: C.primary, letterSpacing: 1.1, textTransform: "uppercase", marginBottom: 2 },
  title: { fontSize: 21, fontWeight: "800", color: C.ink, letterSpacing: -0.2, marginTop: 2 },
  meta: { fontSize: 13, color: C.inkMuted, marginTop: 3, lineHeight: 18 },
  note: { fontSize: 12, color: C.inkMuted, marginTop: 2, paddingHorizontal: 4, fontStyle: "italic" },
  emptyTitle: { fontSize: 16, fontWeight: "700", color: C.ink },
  badgeSmall: { backgroundColor: C.primary, borderRadius: 12, minWidth: 22, height: 22, justifyContent: "center", alignItems: "center", paddingHorizontal: 6, marginRight: 6 },
  badgeSmallText: { color: C.onPrimary, fontWeight: "800", fontSize: 11 },
  section: { fontSize: 12, fontWeight: "800", color: C.inkMuted, textTransform: "uppercase", letterSpacing: 0.6, marginTop: 22, marginBottom: 8, paddingHorizontal: 4 },
  menuCard: { flexDirection: "row", alignItems: "center", backgroundColor: C.surface, borderRadius: R.lg, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: C.border, ...SHADOW },
  iconBox: { width: 44, height: 44, borderRadius: R.md, justifyContent: "center", alignItems: "center", marginRight: 12 },
  menuLabel: { fontSize: 15, fontWeight: "800", color: C.ink },
  menuDesc: { fontSize: 12, color: C.inkMuted, marginTop: 3, lineHeight: 16, flexShrink: 1 },
  btnOutline: { borderWidth: 1, borderColor: C.primary, borderRadius: R.md, padding: 14, paddingHorizontal: 30, marginTop: 14 },
  btnOutlineText: { color: C.primary, fontWeight: "800", fontSize: 15 },
});
