// ===== PENJAGA RUTE (hak akses menu) =====
// Dipasang sekali di _layout. Kalau supervisor mencabut izin sebuah menu dari akun ini,
// layar menu itu ditutup (walau dibuka lewat tautan langsung / notifikasi / riwayat).
// Juga menyalakan blokir unduhan CSV kalau fungsi "Unduh CSV" dicabut.
import { useEffect } from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { usePathname, useRouter } from "expo-router";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import AppIcon from "./AppIcon";
import { useColors } from "../lib/themeContext";
import { menuKeyForPath, menuLabel } from "../lib/permissions";
import { setCsvBlocked } from "../lib/downloadCsv";

export default function PermissionGuard() {
  const C = useColors();
  const router = useRouter();
  const pathname = usePathname();
  const viewer = useQuery(api.users.viewer) as any;

  const denied: string[] =
    viewer && viewer.role !== "supervisor" && Array.isArray(viewer.permDenied) ? viewer.permDenied : [];
  const csvOff = denied.includes("fn:unduh-csv");

  useEffect(() => {
    setCsvBlocked(csvOff);
    return () => setCsvBlocked(false);
  }, [csvOff]);

  const key = menuKeyForPath(pathname);
  // Menu order dibatasi per peran, termasuk bila dibuka lewat tautan.
  const salahPeran = !!viewer && ((pathname === "/crm-order" && !["supervisor", "owner", "hr", "akunting"].includes(viewer.role))
    || (pathname === "/spk-orderan" && !["telemarketing", "supervisor"].includes(viewer.role)));
  if (!viewer || (!salahPeran && (!key || !denied.includes("menu:" + key)))) return null;

  return (
    <View style={[StyleSheet.absoluteFill, s.wrap, { backgroundColor: C.bg }]} pointerEvents="auto">
      <View style={[s.iconBox, { backgroundColor: C.chip.danger.bg }]}>
        <AppIcon name="lock" size={28} color={C.dangerDeep} />
      </View>
      <Text style={[s.title, { color: C.ink }]}>Menu dinonaktifkan</Text>
      <Text style={[s.desc, { color: C.inkMuted }]}>
        {salahPeran ? "Menu ini tidak tersedia untuk peranmu." : `“${menuLabel(key!)}” dinonaktifkan supervisor untuk akunmu. Hubungi supervisor kalau kamu butuh akses ini.`}
      </Text>
      <TouchableOpacity
        style={[s.btn, { backgroundColor: C.primary }]}
        onPress={() => router.replace("/beranda" as any)}
        activeOpacity={0.85}
      >
        <Text style={[s.btnText, { color: C.onPrimary }]}>Ke Beranda</Text>
      </TouchableOpacity>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { zIndex: 9999, elevation: 9999, alignItems: "center", justifyContent: "center", padding: 28 },
  iconBox: { width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center", marginBottom: 16 },
  title: { fontSize: 20, fontWeight: "800", marginBottom: 8 },
  desc: { fontSize: 14, lineHeight: 20, textAlign: "center", maxWidth: 360 },
  btn: { marginTop: 20, borderRadius: 14, paddingHorizontal: 28, paddingVertical: 14 },
  btnText: { fontSize: 15, fontWeight: "800" },
});
