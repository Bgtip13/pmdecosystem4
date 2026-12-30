import { View, TouchableOpacity, Pressable, ScrollView, StyleSheet, useWindowDimensions } from "react-native";
import { Text } from "./AppText";
import AppIcon from "./AppIcon";
import { useColors, useStyles } from "../lib/themeContext";
import type { Colors } from "../lib/colors";
import type { MobileMenuItem, MobileMenuSection } from "../lib/mobileMenus";

// ===== Kotak menu seragam: ikon + nama saja =====
// Dipakai di semua halaman tab (Laporan, SPV, hub SPK, Akun) dan di popup menu tab bar,
// supaya tampilannya sama di mana-mana.

export const TILE_GAP = 10;
const POPUP_TILE_W = 92;

export type Badges = Partial<Record<NonNullable<MobileMenuItem["badgeKey"]>, number>>;

export function MenuTile({
  item, width, badge = 0, onPress,
}: { item: MobileMenuItem; width: number; badge?: number; onPress: () => void }) {
  const s = useStyles(createStyles);
  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onPress}
      accessibilityLabel={item.label}
      style={[s.tile, { width }]}
    >
      <View style={[s.tileIkon, { backgroundColor: item.bg }]}>
        <AppIcon name={item.icon} size={22} color={item.color} />
      </View>
      <Text style={s.tileLabel} numberOfLines={2}>{item.label}</Text>
      {badge > 0 ? (
        <View style={s.badge}><Text style={s.badgeText}>{badge > 99 ? "99+" : badge}</Text></View>
      ) : null}
    </TouchableOpacity>
  );
}

function SectionLabel({ title }: { title: string }) {
  const s = useStyles(createStyles);
  return <Text style={s.secTitle}>{title}</Text>;
}

/** Daftar bagian + kotak menu. Lebar kotak: tetap (popup) atau dibagi rata 3 kolom (halaman). */
export function MenuSections({
  sections, badges, onPress, tileWidth, columns = 3, sidePad = 40,
}: {
  sections: MobileMenuSection[];
  badges?: Badges;
  onPress: (it: MobileMenuItem) => void;
  tileWidth?: number;
  columns?: number;
  sidePad?: number; // total padding kiri+kanan di sekitar grid (untuk hitung lebar kotak)
}) {
  const s = useStyles(createStyles);
  const { width: sw } = useWindowDimensions();
  const w = tileWidth ?? Math.floor((sw - sidePad - TILE_GAP * (columns - 1)) / columns);
  const showTitles = sections.length > 1;
  return (
    <View>
      {sections.map((sec, i) => (
        <View key={sec.title ?? i} style={i > 0 ? { marginTop: 16 } : undefined}>
          {showTitles && sec.title ? <SectionLabel title={sec.title} /> : null}
          <View style={s.grid}>
            {sec.items.map((it) => (
              <MenuTile
                key={it.key}
                item={it}
                width={w}
                badge={it.badgeKey ? badges?.[it.badgeKey] ?? 0 : 0}
                onPress={() => onPress(it)}
              />
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

/**
 * Popup menu ala Accurate Online: kartu kecil di atas tab bar (BUKAN full layar).
 * Lebar & tinggi mengikuti isi menu; halaman di belakangnya tidak berpindah.
 * Dipasang di dalam layar (absolute), jadi tab bar tetap bisa diketuk.
 */
export function MenuPopup({
  title, sections, badges, anchorX, bottom, onSelect, onClose,
}: {
  title: string;
  sections: MobileMenuSection[];
  badges?: Badges;
  anchorX: number; // titik tengah tab yang diketuk
  bottom: number; // tinggi tab bar
  onSelect: (it: MobileMenuItem) => void;
  onClose: () => void;
}) {
  const s = useStyles(createStyles);
  const C = useColors();
  const { width: sw, height: sh } = useWindowDimensions();

  // Selalu 3 kotak ke samping (kalau menunya memang ≥ 3); tinggi mengikuti isi
  const totalItems = sections.reduce((n, x) => n + x.items.length, 0);
  const cols = Math.max(1, Math.min(3, totalItems));
  const CARD_PAD = 16;
  const CARD_BORDER = 1;
  const chrome = CARD_PAD * 2 + CARD_BORDER * 2;
  const wantW = cols * POPUP_TILE_W + (cols - 1) * TILE_GAP + chrome;
  const cardW = Math.min(sw - 24, Math.max(200, wantW));
  // Kalau layar sempit, kotak ikut mengecil supaya tetap 3 ke samping
  const tileW = Math.min(POPUP_TILE_W, Math.floor((cardW - chrome - TILE_GAP * (cols - 1)) / cols));
  const left = Math.max(12, Math.min(anchorX - cardW / 2, sw - cardW - 12));
  const caretLeft = Math.max(18, Math.min(anchorX - left - 7, cardW - 32));
  const maxH = Math.max(160, sh - bottom - 120);

  return (
    <View style={s.overlay} pointerEvents="box-none">
      <Pressable style={[s.backdrop, { bottom }]} onPress={onClose} accessibilityLabel="Tutup menu" />
      <View style={[s.card, { left, width: cardW, bottom: bottom + 10 }]}>
        <Text style={s.title}>{title}</Text>
        <View style={s.rule} />
        {sections.length === 0 ? (
          <Text style={s.empty}>Akun Anda belum memiliki menu di sini.</Text>
        ) : (
          <ScrollView style={{ flexGrow: 0, maxHeight: maxH }} showsVerticalScrollIndicator={false} bounces={false}>
            <MenuSections sections={sections} badges={badges} onPress={onSelect} tileWidth={tileW} />
          </ScrollView>
        )}
        <View style={[s.caret, { left: caretLeft, backgroundColor: C.surface, borderColor: C.border }]} />
      </View>
    </View>
  );
}

const createStyles = (C: Colors) => StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: TILE_GAP },
  tile: {
    alignItems: "center", gap: 8, paddingVertical: 12, paddingHorizontal: 4, borderRadius: 18,
    backgroundColor: C.surface,
    shadowColor: "#101828", shadowOpacity: 0.07, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 2,
  },
  tileIkon: { width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center" },
  tileLabel: { fontSize: 11.5, fontWeight: "700", color: C.ink, textAlign: "center", lineHeight: 15 },
  badge: {
    position: "absolute", top: 6, right: 6, minWidth: 20, height: 20, borderRadius: 10,
    paddingHorizontal: 5, backgroundColor: C.primary, alignItems: "center", justifyContent: "center",
  },
  badgeText: { color: C.onPrimary, fontSize: 10.5, fontWeight: "800" },
  secTitle: {
    fontSize: 11, fontWeight: "800", color: C.inkMuted, letterSpacing: 0.6,
    textTransform: "uppercase", marginBottom: 8, paddingHorizontal: 2,
  },

  overlay: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 50, elevation: 50 },
  backdrop: { position: "absolute", top: 0, left: 0, right: 0, backgroundColor: "rgba(16,24,40,0.28)" },
  card: {
    position: "absolute", backgroundColor: C.surface, borderRadius: 18, padding: 16,
    borderWidth: 1, borderColor: C.border,
    shadowColor: "#101828", shadowOpacity: 0.22, shadowRadius: 18, shadowOffset: { width: 0, height: 8 },
    elevation: 24,
  },
  title: { fontSize: 19, fontWeight: "600", color: C.ink, letterSpacing: -0.3 },
  rule: { height: 2, borderRadius: 2, backgroundColor: C.primary, marginTop: 8, marginBottom: 14 },
  empty: { fontSize: 13, color: C.inkMuted, paddingVertical: 8 },
  caret: {
    position: "absolute", bottom: -7, width: 14, height: 14,
    borderRightWidth: 1, borderBottomWidth: 1, transform: [{ rotate: "45deg" }],
  },
});
