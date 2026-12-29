import { useEffect, useState } from "react";
import { View, TouchableOpacity, StyleSheet, Platform, BackHandler } from "react-native";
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
import { MenuPopup } from "./MenuTiles";
import { POPUP_TABS, POPUP_TITLE, sectionsForTab } from "../lib/mobileMenus";
import type { MobileMenuItem } from "../lib/mobileMenus";
import { useColors, useStyles } from "../lib/themeContext";
import type { Colors } from "../lib/colors";

export default function TabBar({ active }: { active: string }) {
  const C = useColors();
  const styles = useStyles(createStyles);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const viewer = useQuery(api.users.viewer) as any;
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
  //  (2) 15.00 SPK Admin masih OPEN      → telemarketing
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

      // (2) telemarketing: SPK Admin yang masih OPEN
      if (isTeleRole) {
        await scheduleWeekdayReminder({
          id: "pmd-spk-admin-1500",
          hour: 15,
          minute: 0,
          title: "Cek SPK Admin 📋",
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

  // Susunan tab — Chat TIDAK lagi di sini (pindah ke ikon header via ChatHeaderButton)
  const TABS: any[] = [
    { key: "beranda", label: "Dashboard", icon: "home" },
    { key: "spk", label: "SPK", icon: "clipboard" },
    ...(isSuper ? [{ key: "spv", label: "SPV", icon: "shield" }] : []),
    { key: "laporan", label: "Laporan", icon: "chart" },
    { key: "akun", label: "Akun", icon: "user" },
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
    router.push(it.to as any);
  };

  return (
    <>
      {menuTab ? (
        <MenuPopup
          title={POPUP_TITLE[menuTab] ?? "Menu"}
          sections={popupSections}
          badges={badges}
          anchorX={xs[menuTab] ?? 0}
          bottom={barH}
          onSelect={onSelect}
          onClose={() => setMenuTab(null)}
        />
      ) : null}
      <View
        style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]}
        onLayout={(e) => setBarH(e.nativeEvent.layout.height)}
      >
        {TABS.map((t) => {
          const on = menuTab ? menuTab === t.key : active === t.key;
          const showBadge = t.key === "spk" ? badge : 0;
          return (
            <TouchableOpacity
              key={t.key}
              style={styles.item}
              onPress={() => onTabPress(t.key)}
              onLayout={(e) => {
                const { x, width } = e.nativeEvent.layout;
                setXs((p) => (p[t.key] === x + width / 2 ? p : { ...p, [t.key]: x + width / 2 }));
              }}
            >
              <View style={[styles.iconWrap, on && styles.iconWrapOn]}>
                <AppIcon name={t.icon} size={19} color={on ? C.primary : C.inkMuted} />
                {showBadge > 0 ? (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{showBadge > 9 ? "9+" : showBadge}</Text>
                  </View>
                ) : null}
              </View>
              <Text style={[styles.label, on && styles.labelOn]}>{t.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </>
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
    position: "absolute", bottom: 0, left: 0, right: 0, zIndex: 60, elevation: 60,
    flexDirection: "row", backgroundColor: C.bg,
    borderTopWidth: 1, borderTopColor: C.borderTint,
    paddingTop: 8,
    ...(Platform.OS === "web" ? { justifyContent: "center" as const } : {}),
  },
  item: {
    flex: 1,
    alignItems: "center",
    ...(Platform.OS === "web" ? { maxWidth: 180 } : {}),
  },
  iconWrap: {
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 16,
    flexDirection: "row", alignItems: "center",
  },
  iconWrapOn: { backgroundColor: C.primaryTint },
  label: { fontSize: 10, color: C.inkMuted, marginTop: 3, fontWeight: "600" },
  labelOn: { color: C.primary, fontWeight: "800" },
  badge: {
    position: "absolute", top: -4, right: -4, backgroundColor: C.primary,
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
