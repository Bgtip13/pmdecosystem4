import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import IOSSpinner from "../../components/IOSSpinner";
import AppIcon from "../../components/AppIcon";
import DesktopShell from "../../components/desktop/DesktopShell";
import { Card, EmptyState, WebButton } from "../../components/desktop/ui";
import { A, FONT } from "../../components/desktop/tokens";
import { openExternal } from "../../lib/externalLinks";
import { TILE_COLORS, WEB_MODULES, sectionsFor } from "../../lib/webModules";
import type { WebItem } from "../../lib/webModules";

// Hub modul gaya Accurate Online: kartu menu berwarna per jenis, dikelompokkan per bagian.
export default function MenuGroupWeb() {
  const router = useRouter();
  const { group } = useLocalSearchParams<{ group: string }>();
  const viewer = useQuery(api.users.viewer) as any;
  const role = viewer?.role;
  const isSuper = role === "supervisor";
  const canUseSpk = isSuper || role === "telemarketing" || role === "owner" || role === "hr" || role === "akunting";

  const piutangCount = useQuery(api.piutang.pendingCount, canUseSpk ? undefined : "skip") as any;
  const orderCount = useQuery(api.orderFollowups.pendingCount, canUseSpk ? undefined : "skip") as any;
  const pendingLoc = useQuery(api.locationRequests.listPendingRequests, isSuper ? undefined : "skip") as any;
  const pendingJadwal = useQuery(api.jadwalRequests.pendingCount, isSuper ? undefined : "skip") as any;

  const mod = WEB_MODULES.find((m) => m.key === group);

  if (!viewer) {
    return <View style={s.center}><IOSSpinner size="large" color={A.ink} /></View>;
  }

  if (!mod) {
    return (
      <DesktopShell active="beranda" title="Menu" subtitle="Halaman tidak ditemukan">
        <Card>
          <EmptyState icon="grid" title="Modul tidak ditemukan" desc="Pilih modul dari sidebar di kiri."
            action={<WebButton label="Kembali ke Beranda" onPress={() => router.replace("/beranda" as any)} />} />
        </Card>
      </DesktopShell>
    );
  }

  const sections = sectionsFor(mod, role);
  const badgeOf = (it: WebItem) =>
    it.badge === "spk" ? Number(piutangCount?.count ?? 0) + Number(orderCount?.count ?? 0)
    : it.badge === "approval" ? Number(pendingLoc?.length ?? 0) + Number(pendingJadwal ?? 0)
    : 0;

  const open = (it: WebItem) => {
    if (it.url) openExternal(it.url);
    else if (it.href) router.push(it.href as any);
  };

  return (
    <DesktopShell active={mod.key} title={mod.title} subtitle={mod.sub}>
      {sections.length === 0 ? (
        <Card><EmptyState icon="lock" title="Belum ada menu" desc="Akun Anda belum memiliki menu di modul ini." /></Card>
      ) : (
        <View style={s.panel}>
          {sections.map((sec, i) => (
            <View key={sec.title} style={[s.section, i > 0 && { marginTop: 26 }]}>
              <Text style={s.sectionTitle}>{sec.title}</Text>
              <View style={s.rule} />
              <View style={s.grid}>
                {sec.items.map((it) => (
                  <Tile key={it.key} item={it} badge={badgeOf(it)} onPress={() => open(it)} />
                ))}
              </View>
            </View>
          ))}
        </View>
      )}
    </DesktopShell>
  );
}

function Tile({ item, badge, onPress }: { item: WebItem; badge: number; onPress: () => void }) {
  const [hov, setHov] = useState(false);
  const c = TILE_COLORS[item.kind];
  return (
    <Pressable
      onPress={onPress}
      onHoverIn={() => setHov(true)}
      onHoverOut={() => setHov(false)}
      accessibilityLabel={item.label}
      {...({ title: item.desc } as any)}
      style={[
        s.tile,
        { backgroundColor: c.bg, borderColor: c.border },
        hov && s.tileHover,
        { cursor: "pointer" } as any,
      ]}
    >
      <AppIcon name={item.icon} size={38} color={c.fg} />
      <Text style={[s.tileLabel, { color: c.fg }]} numberOfLines={3}>{item.label}</Text>
      {item.url ? <View style={s.ext}><AppIcon name="share" size={12} color={c.fg} /></View> : null}
      {badge > 0 ? (
        <View style={s.badge}><Text style={s.badgeText}>{badge > 99 ? "99+" : badge}</Text></View>
      ) : null}
    </Pressable>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24, backgroundColor: A.page },
  panel: {
    backgroundColor: A.surface, borderRadius: 22, borderWidth: 1, borderColor: A.border,
    padding: 26,
    shadowColor: "#1C2033", shadowOpacity: 0.06, shadowRadius: 22, shadowOffset: { width: 0, height: 8 },
  },
  section: {},
  sectionTitle: { fontSize: 20, fontWeight: "500", color: A.ink, letterSpacing: -0.4, fontFamily: FONT },
  rule: { height: 3, backgroundColor: "#F2386A", borderRadius: 2, marginTop: 10, marginBottom: 16 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 14 },
  tile: {
    width: 172, height: 150, borderRadius: 12, borderWidth: 1, paddingHorizontal: 10,
    alignItems: "center", justifyContent: "center", gap: 12,
    shadowColor: "#1C2033", shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 3 },
  },
  tileHover: { transform: [{ translateY: -2 }], shadowOpacity: 0.16, shadowRadius: 14 } as any,
  tileLabel: { fontSize: 14, fontWeight: "500", textAlign: "center", lineHeight: 19, fontFamily: FONT },
  ext: { position: "absolute", top: 9, right: 10, opacity: 0.7 },
  badge: {
    position: "absolute", top: 8, right: 8, minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6,
    backgroundColor: A.red, alignItems: "center", justifyContent: "center",
  },
  badgeText: { color: "#fff", fontSize: 11, fontWeight: "800", fontFamily: FONT },
});
