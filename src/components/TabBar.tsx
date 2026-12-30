import { useEffect, useRef, useState } from "react";
import Svg, { Circle, Defs, LinearGradient, Stop } from "react-native-svg";
import { openExternal } from "../lib/externalLinks";
import { View, TouchableOpacity, StyleSheet, Platform, BackHandler, Animated } from "react-native";
import { Text } from "./AppText";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import {
  getPushToken,
  scheduleWeekdayReminder,
  cancelWeekdayReminder,
  cancelLegacyReminders,
} from "../lib/notif";
import AppIcon from "./AppIcon";
import { Moon, Sun } from "lucide-react-native";
import { MenuPopup } from "./MenuTiles";
import { POPUP_TABS, POPUP_TITLE, sectionsForTab } from "../lib/mobileMenus";
import type { MobileMenuItem } from "../lib/mobileMenus";
import { useColors, useStyles, useTheme } from "../lib/themeContext";
import type { Colors } from "../lib/colors";

export default function TabBar({ active }: { active: string }) {
  const C = useColors();
  const styles = useStyles(createStyles);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const viewer = useQuery(api.users.viewer) as any;
  const aktif = useQuery(api.visits.getMyOngoing) as any;
  const registerPush = useMutation(api.chat.registerPushToken);
  const [pushDone, setPushDone] = useState(false);
  const [notifSetupFor, setNotifSetupFor] = useState<string | null>(null);

  const role = viewer?.role;
  const isSuper = role === "supervisor";
  // Badge SPK: hanya telemarketing & supervisor
  const withSpkBadge = role === "telemarketing" || role === "supervisor";

  // ← HEMAT: dulu query ini jalan di SEMUA role & SEMUA layar.
  // Sekarang hanya role yang menampilkan badge, dan hanya di layar SPK/Dashboard.
  // Popup menu: tab mana yang sedang terbuka + posisi tab-nya
  const [menuTab, setMenuTab] = useState<string | null>(null);
  const [xs, setXs] = useState<Record<string, number>>({});
  const [barH, setBarH] = useState(0);

  const needSpkBadge = withSpkBadge && (active === "spk" || active === "spk-sales" || active === "beranda" || menuTab === "spk");
  const pending = useQuery(api.piutang.pendingCount, needSpkBadge ? {} : "skip") as any;
  // Badge isi popup — hanya ditarik saat popup-nya terbuka
  const spvPopup = menuTab === "spv" && isSuper;
  const locPending = useQuery(api.locationRequests.listPendingRequests, spvPopup ? {} : "skip") as any;
  const jadwalPending = useQuery(api.jadwalRequests.pendingCount, spvPopup ? {} : "skip") as any;
  const fuCounts = useQuery(
    api.fuDap.counts,
    menuTab === "spk" && role && role !== "field" && role !== "owner" && role !== "hr" && role !== "akunting" ? {} : "skip",
  ) as any;
  const badge = withSpkBadge && pending?.count > 0 ? pending.count : 0;

  // Tombol back HP menutup popup dulu
  useEffect(() => {
    if (!menuTab || Platform.OS === "web") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => { setMenuTab(null); return true; });
    return () => sub.remove();
  }, [menuTab]);

  // Daftarkan token push perangkat (sekali) supaya bisa terima notif chat
  useEffect(() => {
    if (!viewer || pushDone) return;
    (async () => {
      try {
        const token = await getPushToken();
        if (token) await registerPush({ token });
      } catch {}
      setPushDone(true);
    })();
  }, [viewer, pushDone, registerPush]);

  // ===== NOTIFIKASI SISTEM — hanya 5 aturan, lokal Senin–Sabtu (Minggu libur) =====
  //  (2) 15.00 AR Follow-Up masih OPEN      → telemarketing
  //  (3) 12.00 / 15.00 / 17.00 cek riwayat → supervisor & owner
  //  (5) 15.00 kunjungan < 7 toko        → sales lapangan
  //  (1) piutang selesai disinkron SPV   → telemarketing (dikirim server, bukan di sini)
  //  (4) Minggu: tidak ada notifikasi
  useEffect(() => {
    const r = viewer?.role;
    if (!r || notifSetupFor === r) return;
    setNotifSetupFor(r);

    const isFieldRole = r === "field";
    const isTeleRole = r === "telemarketing";
    const cekRiwayat = r === "supervisor" || r === "owner";

    (async () => {
      // Buang jadwal notifikasi versi lama sekali jalan (janji bayar 08.00, checkout,
      // approval lokasi, SPK 15.00 lama, kunjungan 17.00, rekap 20.00).
      await cancelLegacyReminders();

      // (3) supervisor & owner: cek riwayat kunjungan + follow-up
      const riwayat = [
        { id: "pmd-cek-riwayat-1200", hour: 12, body: "Cek kunjungan sales dan follow-up (SPK sales & SPK admin) hari ini." },
        { id: "pmd-cek-riwayat-1500", hour: 15, body: "Cek kunjungan sales dan follow-up (SPK sales & SPK admin) sore ini." },
        { id: "pmd-cek-riwayat-1700", hour: 17, body: "Cek riwayat kunjungan dan follow-up sebelum tutup hari." },
      ];
      for (const it of riwayat) {
        if (cekRiwayat) {
          await scheduleWeekdayReminder({
            id: it.id,
            hour: it.hour,
            minute: 0,
            title: `Cek riwayat (${it.hour}.00)`,
            body: it.body,
          });
        } else {
          await cancelWeekdayReminder(it.id);
        }
      }

      // (2) telemarketing: AR Follow-Up yang masih OPEN
      if (isTeleRole) {
        await scheduleWeekdayReminder({
          id: "pmd-spk-admin-1500",
          hour: 15,
          minute: 0,
          title: "Cek AR Follow-Up 📋",
          body: "Masih ada tugas OPEN hari ini. Kerjakan lalu kirim hasilnya ke SPV.",
        });
      } else {
        await cancelWeekdayReminder("pmd-spk-admin-1500");
      }

      // (5) sales lapangan: kunjungan masih di bawah 7 toko
      if (isFieldRole) {
        await scheduleWeekdayReminder({
          id: "pmd-kunjungan-1500",
          hour: 15,
          minute: 0,
          title: "Cek kunjungan ⏰",
          body: "Target minimal 7 toko/hari. Kalau masih kurang, lanjut kunjungan.",
        });
      } else {
        await cancelWeekdayReminder("pmd-kunjungan-1500");
      }
    })();
  }, [viewer, notifSetupFor]);

  // Susunan tab: Dashboard selalu di tengah. Selain supervisor, slot SPV diisi tombol Tampilan.
  const TABS: any[] = [
    { key: "spk", label: "SPK", icon: "clipboard", color: "#3985F7" },
    isSuper ? { key: "spv", label: "SPV", icon: "shield", color: "#9164E8" } : { key: "tema" },
    { key: "beranda", label: "Dashboard", icon: "home", color: "#F04452" },
    { key: "laporan", label: "Laporan", icon: "chart", color: "#12A995" },
    { key: "akun", label: "Akun", icon: "user", color: "#E9A23B" },
  ];

  const popupSections = menuTab ? sectionsForTab(menuTab, C, role) : [];
  const badges = {
    spkAdmin: withSpkBadge ? pending?.count ?? 0 : 0,
    fuToko: fuCounts?.open ?? 0,
    approval: (jadwalPending ?? 0) + (locPending?.length ?? 0),
  };

  const onTabPress = (key: string) => {
    if ((POPUP_TABS as readonly string[]).includes(key)) {
      // Tab yang punya sub-menu → popup (halaman di belakang tidak berpindah)
      if (sectionsForTab(key, C, role).length > 0) {
        setMenuTab((cur) => (cur === key ? null : key));
        return;
      }
    }
    setMenuTab(null);
    if (key !== active) router.push(`/${key}` as any);
  };

  const onSelect = (it: MobileMenuItem) => {
    setMenuTab(null);
    if (it.to.startsWith("http")) openExternal(it.to);
    else router.push(it.to as any);
  };

  return (
    <>
      {menuTab ? (
        <MenuPopup
          title={POPUP_TITLE[menuTab] ?? "Menu"}
          sections={popupSections}
          badges={badges}
          anchorX={xs[menuTab] ?? 0}
          bottom={barH + Math.max(insets.bottom, 8)}
          onSelect={onSelect}
          onClose={() => setMenuTab(null)}
        />
      ) : null}
      {aktif && !menuTab ? (
        <TouchableOpacity accessibilityRole="button" style={[styles.aktif, { bottom: Math.max(insets.bottom, 8) + 72 }]} onPress={() => router.push(`/visit/${aktif.visit._id}` as any)}>
          <AppIcon name="timer" size={16} color="#FFFFFF" />
          <Text numberOfLines={1} style={styles.aktifTeks}>Kunjungan aktif: {aktif.store?.name ?? "toko"} • ketuk untuk kembali</Text>
        </TouchableOpacity>
      ) : null}
      <View
        style={[styles.bar, { bottom: Math.max(insets.bottom, 8) }]}
        onLayout={(e) => setBarH(e.nativeEvent.layout.height)}
      >
        {TABS.map((t) => {
          if (t.key === "tema") return role ? <TombolTema key="tema" /> : <View key="tema" style={styles.item} />;
          const on = menuTab ? menuTab === t.key : active === t.key;
          return (
            <ItemNav
              key={t.key}
              {...t}
              tengah={t.key === "beranda"}
              on={on}
              badge={t.key === "spk" ? badge : 0}
              onPress={() => onTabPress(t.key)}
              onLayout={(e: any) => {
                const { x, width } = e.nativeEvent.layout;
                setXs((p) => (p[t.key] === x + width / 2 + 14 ? p : { ...p, [t.key]: x + width / 2 + 14 }));
              }}
            />
          );
        })}
      </View>
    </>
  );
}

function ItemNav({ label, icon, on, badge, onPress, onLayout, tengah }: any) {
  const C = useColors();
  const styles = useStyles(createStyles);
  const v = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => {
    Animated.spring(v, { toValue: on ? 1 : 0, friction: 6, useNativeDriver: Platform.OS !== "web" }).start();
  }, [on, v]);
  const skala = { transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }) }] };
  return (
    <TouchableOpacity accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: on }} style={styles.item} onPress={onPress} onLayout={onLayout}>
      {tengah ? (
        <Animated.View style={[styles.bulat, skala]}>
          <Svg width={46} height={46} style={StyleSheet.absoluteFill}>
            <Defs>
              <LinearGradient id="navTengah" x1="0" y1="1" x2="1" y2="0">
                <Stop offset="0" stopColor="#FF6B7A" /><Stop offset="1" stopColor="#8B5CF6" />
              </LinearGradient>
            </Defs>
            <Circle cx={23} cy={23} r={23} fill="url(#navTengah)" />
          </Svg>
          <AppIcon name={icon} size={22} color="#FFFFFF" />
        </Animated.View>
      ) : (
        <>
          <Animated.View style={skala}><AppIcon name={icon} size={22} color={on ? C.ink : C.inkMuted} /></Animated.View>
          <Text numberOfLines={1} style={[styles.label, on && { color: C.ink, fontWeight: "800" }]}>{label}</Text>
        </>
      )}
      {badge > 0 ? (
        <View style={styles.badge}><Text style={styles.badgeText}>{badge > 9 ? "9+" : badge}</Text></View>
      ) : null}
    </TouchableOpacity>
  );
}

// Ketuk untuk berganti: Terang → Otomatis → Gelap.
function TombolTema() {
  const C = useColors();
  const styles = useStyles(createStyles);
  const { pref, setPref } = useTheme();
  const [label, berikut] = pref === "terang" ? ["Terang", "otomatis"] as const : pref === "otomatis" ? ["Otomatis", "gelap"] as const : ["Gelap", "terang"] as const;
  return (
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Tampilan ${label}, ketuk untuk ganti`} style={styles.item} onPress={() => setPref(berikut)}>
      {pref === "otomatis"
        ? <View style={styles.auto}><Text style={styles.autoHuruf}>A</Text></View>
        : pref === "terang" ? <Sun size={22} color={C.inkMuted} /> : <Moon size={22} color={C.inkMuted} />}
      <Text numberOfLines={1} style={styles.label}>{label}</Text>
    </TouchableOpacity>
  );
}

// ===== Tombol Chat untuk HEADER layar (pengganti tab Chat) =====
// Pakai di header mana pun:  <ChatHeaderButton />
export function ChatHeaderButton({ color: colorProp, size = 21 }: { color?: string; size?: number }) {
  const C = useColors();
  const color = colorProp ?? C.primary;
  const styles = useStyles(createStyles);
  const router = useRouter();
  const viewer = useQuery(api.users.viewer) as any;
  // ← HEMAT: chat.ts sudah dibatasi rentang (dari lastRead) + take(50),
  //   jadi query ini ringan walau tombol ikut terpasang di beberapa header.
  const chatUnread = useQuery(api.chat.totalUnread, viewer ? undefined : "skip") as any;

  const n = (chatUnread as any) ?? 0;

  return (
    <TouchableOpacity style={styles.chatBtn} activeOpacity={0.8} onPress={() => router.push("/chat" as any)}>
      <AppIcon name="chat" size={size} color={color} />
      {n > 0 ? (
        <View style={styles.chatBadge}>
          <Text style={styles.chatBadgeText}>{n > 9 ? "9+" : n}</Text>
        </View>
      ) : null}
    </TouchableOpacity>
  );
}

const createStyles = (C: Colors) => StyleSheet.create({
  bar: {
    position: "absolute", left: 14, right: 14, zIndex: 60,
    flexDirection: "row", alignItems: "center", backgroundColor: C.surface,
    height: 64, borderRadius: 20,
    shadowColor: "#101828", shadowOpacity: 0.12, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 12,
  },
  aktif: { position: "absolute", left: 14, right: 14, zIndex: 60, elevation: 12, flexDirection: "row", gap: 8, alignItems: "center", paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14, backgroundColor: "#B42318" },
  aktifTeks: { flex: 1, color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
  item: {
    flex: 1,
    alignItems: "center",
    ...(Platform.OS === "web" ? { maxWidth: 180 } : {}),
  },
  label: { fontSize: 10, color: C.inkMuted, marginTop: 3, fontWeight: "600" },
  bulat: { width: 46, height: 46, alignItems: "center", justifyContent: "center" },
  auto: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.8, borderColor: C.inkMuted, alignItems: "center", justifyContent: "center", marginVertical: 0.5 },
  autoHuruf: { fontSize: 11, lineHeight: 14, fontWeight: "800", color: C.inkMuted },
  badge: {
    position: "absolute", top: -4, right: "22%", backgroundColor: C.primary,
    borderRadius: 10, minWidth: 17, height: 17, paddingHorizontal: 3,
    justifyContent: "center", alignItems: "center",
  },
  badgeText: { color: C.onPrimary, fontSize: 9, fontWeight: "800" },

  // ===== Tombol chat di header =====
  chatBtn: {
    width: 38, height: 38, borderRadius: 12,
    backgroundColor: C.primaryTint,
    alignItems: "center", justifyContent: "center",
  },
  chatBadge: {
    position: "absolute", top: -4, right: -4, backgroundColor: C.primary,
    borderRadius: 10, minWidth: 17, height: 17, paddingHorizontal: 3,
    justifyContent: "center", alignItems: "center",
  },
  chatBadgeText: { color: C.onPrimary, fontSize: 9, fontWeight: "800" },
});
