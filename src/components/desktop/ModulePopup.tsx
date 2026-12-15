import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import AppIcon from "../AppIcon";
import { A, FONT, SHADOW_POP } from "./tokens";
import { TILE_COLORS, sectionsFor } from "../../lib/webModules";
import type { WebItem, WebModule } from "../../lib/webModules";

// Popup menu modul (gaya Accurate Online): melayang di atas halaman yang sedang terbuka,
// kartu berwarna per jenis, dikelompokkan per bagian. Halaman di belakangnya tidak berpindah.
export default function ModulePopup({
  mod, role, badgeOf, onOpen, onClose, left, maxHeight,
}: {
  mod: WebModule;
  role?: string | null;
  badgeOf: (it: WebItem) => number;
  onOpen: (it: WebItem) => void;
  onClose: () => void;
  left: number;
  maxHeight: number;
}) {
  const sections = sectionsFor(mod, role);
  return (
    <View style={[s.pop, { left, maxHeight }] as any}>
      <View style={s.head}>
        <Text style={s.title}>{mod.title}</Text>
        <Pressable onPress={onClose} accessibilityLabel="Tutup" style={[s.close, { cursor: "pointer" } as any]}>
          <AppIcon name="close" size={16} color={A.muted} />
        </Pressable>
      </View>
      <ScrollView showsVerticalScrollIndicator>
        <View style={{ padding: 22, paddingTop: 6 }}>
          {sections.length === 0 ? (
            <Text style={s.empty}>Akun Anda belum memiliki menu di modul ini.</Text>
          ) : sections.map((sec, i) => (
            <View key={sec.title} style={i > 0 ? { marginTop: 22 } : undefined}>
              <Text style={s.secTitle}>{sec.title}</Text>
              <View style={s.rule} />
              <View style={s.grid}>
                {sec.items.map((it) => (
                  <Tile key={it.key} item={it} badge={badgeOf(it)} onPress={() => onOpen(it)} />
                ))}
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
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
      style={[s.tile, { backgroundColor: c.bg, borderColor: c.border }, hov && s.tileHover, { cursor: "pointer" } as any]}
    >
      <AppIcon name={item.icon} size={36} color={c.fg} />
      <Text style={[s.tileLabel, { color: c.fg }]} numberOfLines={3}>{item.label}</Text>
      {item.url ? <View style={s.ext}><AppIcon name="share" size={12} color={c.fg} /></View> : null}
      {badge > 0 ? <View style={s.badge}><Text style={s.badgeText}>{badge > 99 ? "99+" : badge}</Text></View> : null}
    </Pressable>
  );
}

const s = StyleSheet.create({
  pop: {
    position: "absolute", top: 12, right: 12, zIndex: 75,
    backgroundColor: A.surface, borderRadius: 18, borderWidth: 1, borderColor: A.border,
    overflow: "hidden", ...SHADOW_POP,
  } as any,
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 22, paddingTop: 18, paddingBottom: 6 },
  title: { fontSize: 22, fontWeight: "500", color: A.ink, letterSpacing: -0.4, fontFamily: FONT },
  close: { width: 34, height: 34, borderRadius: 17, backgroundColor: A.borderSoft, alignItems: "center", justifyContent: "center" },
  empty: { fontSize: 13.5, color: A.muted, paddingVertical: 24, fontFamily: FONT },
  secTitle: { fontSize: 13, fontWeight: "700", color: A.muted, letterSpacing: 0.3, textTransform: "uppercase", fontFamily: FONT } as any,
  rule: { height: 2, backgroundColor: "#F2386A", borderRadius: 2, marginTop: 8, marginBottom: 14 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  tile: {
    width: 160, height: 138, borderRadius: 12, borderWidth: 1, paddingHorizontal: 10,
    alignItems: "center", justifyContent: "center", gap: 10,
    shadowColor: "#1C2033", shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 3 },
  },
  tileHover: { transform: [{ translateY: -2 }], shadowOpacity: 0.16, shadowRadius: 14 } as any,
  tileLabel: { fontSize: 13.5, fontWeight: "500", textAlign: "center", lineHeight: 18, fontFamily: FONT },
  ext: { position: "absolute", top: 9, right: 10, opacity: 0.7 },
  badge: { position: "absolute", top: 8, right: 8, minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: A.red, alignItems: "center", justifyContent: "center" },
  badgeText: { color: "#fff", fontSize: 11, fontWeight: "800", fontFamily: FONT },
});
