import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import AppIcon from "../AppIcon";
import { A, FONT, SHADOW_POP } from "./tokens";
import { TILE_COLORS, sectionsFor } from "../../lib/webModules";
import type { WebItem, WebModule } from "../../lib/webModules";

// Popup menu modul (gaya Accurate Online): melayang di atas halaman yang sedang terbuka,
// kartu berwarna per jenis, dikelompokkan per bagian. Halaman di belakangnya tidak berpindah.
export default function ModulePopup({
  mod, role, badgeOf, onOpen, onClose, left, anchorTop, viewW, viewH,
}: {
  mod: WebModule;
  role?: string | null;
  badgeOf: (it: WebItem) => number;
  onOpen: (it: WebItem) => void;
  onClose: () => void;
  left: number;
  anchorTop?: number | null; // posisi atas ikon modul yang diklik (popup sejajar dengannya)
  viewW: number;
  viewH: number;
}) {
  const sections = sectionsFor(mod, role);

  // ===== Ukuran dinamis: lebar & tinggi kartu mengikuti isi menu =====
  const maxItems = Math.max(1, ...sections.map((x) => x.items.length));
  const availW = Math.max(240, viewW - left - 12);
  const fit = Math.max(1, Math.floor((availW - PAD * 2 + GAP) / (TILE_W + GAP)));
  const cols = Math.max(1, Math.min(4, maxItems, fit));
  const cardW = Math.min(availW, Math.max(280, cols * TILE_W + (cols - 1) * GAP + PAD * 2));
  const rowsH = sections.reduce((h, sec) => h + 36 + Math.ceil(sec.items.length / cols) * (TILE_H + GAP), 0);
  const estH = Math.min(viewH - 24, HEAD_H + rowsH + PAD + 8);
  const top = anchorTop == null
    ? 12
    : Math.max(12, Math.min(anchorTop - 12, viewH - 12 - estH));
  const maxHeight = Math.max(200, viewH - top - 12);

  return (
    <View style={[s.pop, { left, top, width: cardW, maxHeight }] as any}>
      <View style={s.head}>
        <Text style={s.title}>{mod.title}</Text>
        <Pressable onPress={onClose} accessibilityLabel="Tutup" style={[s.close, { cursor: "pointer" } as any]}>
          <AppIcon name="close" size={16} color={A.muted} />
        </Pressable>
      </View>
      <ScrollView showsVerticalScrollIndicator>
        <View style={{ padding: PAD, paddingTop: 6 }}>
          {sections.length === 0 ? (
            <Text style={s.empty}>Akun Anda belum memiliki menu di modul ini.</Text>
          ) : sections.map((sec, i) => (
            <View key={sec.title} style={i > 0 ? { marginTop: 22 } : undefined}>
              <Text style={s.secTitle}>{sec.title}</Text>
              <View style={s.rule} />
              <View style={[s.grid, { gap: GAP }]}>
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

const TILE_W = 160;
const TILE_H = 138;
const GAP = 12;
const PAD = 22;
const HEAD_H = 64;

const s = StyleSheet.create({
  pop: {
    position: "absolute", zIndex: 75,
    backgroundColor: A.surface, borderRadius: 18, borderWidth: 1, borderColor: A.border,
    overflow: "hidden", ...SHADOW_POP,
  } as any,
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 22, paddingTop: 18, paddingBottom: 6 },
  title: { fontSize: 22, fontWeight: "500", color: A.ink, letterSpacing: -0.4, fontFamily: FONT },
  close: { width: 34, height: 34, borderRadius: 17, backgroundColor: A.borderSoft, alignItems: "center", justifyContent: "center" },
  empty: { fontSize: 13.5, color: A.muted, paddingVertical: 24, fontFamily: FONT },
  secTitle: { fontSize: 13, fontWeight: "700", color: A.muted, letterSpacing: 0.3, textTransform: "uppercase", fontFamily: FONT } as any,
  rule: { height: 2, backgroundColor: "#F2386A", borderRadius: 2, marginTop: 8, marginBottom: 14 },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  tile: {
    width: TILE_W, height: TILE_H, borderRadius: 12, borderWidth: 1, paddingHorizontal: 10,
    alignItems: "center", justifyContent: "center", gap: 10,
    shadowColor: "#1C2033", shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 3 },
  },
  tileHover: { transform: [{ translateY: -2 }], shadowOpacity: 0.16, shadowRadius: 14 } as any,
  tileLabel: { fontSize: 13.5, fontWeight: "500", textAlign: "center", lineHeight: 18, fontFamily: FONT },
  ext: { position: "absolute", top: 9, right: 10, opacity: 0.7 },
  badge: { position: "absolute", top: 8, right: 8, minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: A.red, alignItems: "center", justifyContent: "center" },
  badgeText: { color: "#fff", fontSize: 11, fontWeight: "800", fontFamily: FONT },
});
