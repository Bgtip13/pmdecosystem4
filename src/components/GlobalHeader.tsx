// Satu header untuk semua halaman mobile. Di web layar lebar memakai `desktop` (tampilan lama).
import { useQuery } from "convex/react";
import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { Platform, StyleSheet, TouchableOpacity, useWindowDimensions, View } from "react-native";
import Svg, { Defs, LinearGradient, Path, Stop } from "react-native-svg";
import { api } from "../../convex/_generated/api";
import { TOP_PAD } from "../lib/layout";
import AppIcon from "./AppIcon";
import { Text } from "./AppText";
import BrandMark from "./BrandMark";
import { ROLE_LABEL } from "./home/ui";
import { ChatHeaderButton } from "./TabBar";

type Props = { beranda?: boolean; aksi?: ReactNode; title?: string; subtitle?: ReactNode; children?: ReactNode; desktop?: ReactNode };
const MERAH = "#D92D20";

export default function GlobalHeader({ title, subtitle, children, desktop, aksi, beranda }: Props) {
  const { width } = useWindowDimensions();
  const router = useRouter();
  const viewer = useQuery(api.users.viewer) as any;
  if (Platform.OS === "web" && width >= 900 && desktop !== undefined) return <>{desktop}</>;
  const sekarang = new Date();
  const jam = new Date(sekarang.getTime() + 7 * 3600000).getUTCHours();
  const sapa = jam < 11 ? "Pagi" : jam < 15 ? "Siang" : jam < 18 ? "Sore" : "Malam";
  const tanggal = sekarang.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" });
  const super_ = viewer?.role === "supervisor";
  return (
    <View style={s.wadah}>
      <Svg style={{ position: "absolute", right: 0, bottom: 0, width: "55%", height: "75%", opacity: 0.35 }} viewBox="320 0 320 230" preserveAspectRatio="xMaxYMax slice" pointerEvents="none">
        <Defs><LinearGradient id="m" x1="0" y1="1" x2="1" y2="0"><Stop offset="0" stopColor="#F04438" /><Stop offset="1" stopColor="#B42318" /></LinearGradient></Defs>
        <Path d="M330 230 C470 215 520 110 640 80 L640 230 Z" fill="#FDE4E2" />
        <Path d="M400 230 C500 210 545 125 640 110 L640 230 Z" fill="url(#m)" />
        <Path d="M460 230 C540 225 570 175 640 165 L640 185 C580 195 550 225 500 230 Z" fill="#FFFFFF" opacity="0.7" />
      </Svg>
      <View style={s.baris}>
        <BrandMark size={34} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={s.nama} numberOfLines={1}>PMD Ecosystem</Text>
          <Text style={s.cv} numberOfLines={1}>CV Prima Mandiri Distribusi</Text>
        </View>
        {aksi}
        {/* Chat & Pengaturan hanya di beranda */}
        {beranda && (<>
        {Platform.OS === "web" ? (
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Chat" style={s.tombol} onPress={() => router.push("/chat" as any)}>
            <AppIcon name="chat" size={18} color="#344054" />
          </TouchableOpacity>
        ) : <ChatHeaderButton color={MERAH} size={18} />}
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Pengaturan akun" style={s.tombol} onPress={() => router.push("/akun" as any)}>
          <AppIcon name="settings" size={18} color="#344054" />
        </TouchableOpacity>
        </>)}
      </View>
      {beranda && <Text style={s.sub}>Selamat {sapa}, {tanggal}</Text>}
      <Text style={s.judul} numberOfLines={1}>{beranda ? `Halo, ${viewer?.name ?? ""} 👋` : title}</Text>
      <View style={s.info}>
        {!beranda && <Text style={s.sub} numberOfLines={1}>{subtitle}</Text>}
        {!!viewer?.role && (
          <View style={s.lencana}>
            <View style={s.titik} />
            <Text style={s.peran}>{ROLE_LABEL[viewer.role] ?? viewer.role}</Text>
            <Text style={s.akses}>{super_ ? "Full Access" : viewer.area ?? "Akses Terbatas"}</Text>
          </View>
        )}
      </View>
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  wadah: { backgroundColor: "#FFFFFF", paddingTop: TOP_PAD, paddingHorizontal: 16, paddingBottom: 10, gap: 2, overflow: "hidden", borderBottomLeftRadius: 20, borderBottomRightRadius: 20, elevation: 3 },
  baris: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 4 },
  nama: { fontSize: 13, fontWeight: "800", color: "#101828" },
  cv: { fontSize: 10, color: "#667085" },
  tombol: { width: 36, height: 36, borderRadius: 12, backgroundColor: "#F9F1F1", alignItems: "center", justifyContent: "center" },
  judul: { fontSize: 20, fontWeight: "800", color: "#101828" },
  info: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 8, rowGap: 4 },
  sub: { fontSize: 12, color: "#667085", flexShrink: 1 },
  lencana: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: "#FFFFFF", borderRadius: 999, borderWidth: 1, borderColor: "#F2D5D3", paddingVertical: 1, paddingLeft: 8, paddingRight: 2 },
  titik: { width: 7, height: 7, borderRadius: 4, backgroundColor: MERAH },
  peran: { fontSize: 11, fontWeight: "700", color: "#101828" },
  akses: { fontSize: 10, fontWeight: "700", color: MERAH, borderWidth: 1, borderColor: MERAH, borderRadius: 999, paddingHorizontal: 7, paddingVertical: 1 },
});

// Tombol ringkas untuk slot `aksi` di header.
export function TombolHeader({ icon, label, onPress, disabled }: { icon: any; label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} style={[s.tombol, disabled && { opacity: 0.5 }]}>
      <AppIcon name={icon} size={18} color={MERAH} />
    </TouchableOpacity>
  );
}

export function LencanaArea({ area }: { area: string }) {
  return <Text numberOfLines={1} style={[s.akses, { maxWidth: 96, paddingVertical: 4 }]}>{area}</Text>;
}
