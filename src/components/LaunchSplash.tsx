import { useEffect, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import * as SplashScreen from "expo-splash-screen";
import { useConvexAuth } from "@convex-dev/auth/react";
import { useConvexConnectionState, useQuery } from "convex/react";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import BrandMark from "./BrandMark";
import SplashProgress from "./SplashProgress";
import { api } from "../../convex/_generated/api";
import { theme } from "../lib/theme";
import { tandaiSplashSelesai } from "../lib/splashSelesai";

const FADE_OUT = 260;
const DURASI_SPLASH = 900;

type Props = {
  /** Dipakai LoadingScreen: tampil statis tanpa menunggu sesi & tanpa fade. */
  inline?: boolean;
};

/**
 * Splash dan loading screen SATU tampilan. Animasinya sengaja ringan (hanya
 * opacity + transform pada dua lapisan) supaya tetap mulus di HP.
 */
export default function LaunchSplash({ inline = false }: Props) {
  return inline ? <Tampilan /> : <SplashVideo />;
}

const BATAS = 9000;    // jangan menahan aplikasi kalau sesi / gambar lambat

/** Menutupi aplikasi sampai sesi siap. Ketuk untuk melewati. */
function SplashVideo() {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const viewer = useQuery(api.users.viewer);
  const tersambung = useConvexConnectionState().isWebSocketConnected;
  const appReady = !tersambung || (!isLoading && !(isAuthenticated && viewer === undefined));
  const [selesaiPutar, setSelesaiPutar] = useState(false);
  const [paksa, setPaksa] = useState(false);
  const [gone, setGone] = useState(false);
  const fade = useSharedValue(1);
  const tutup = (appReady && selesaiPutar) || paksa;

  useEffect(() => {
    if (Platform.OS !== "web") SplashScreen.hideAsync().catch(() => {});
    const a = setTimeout(() => setSelesaiPutar(true), DURASI_SPLASH);
    const b = setTimeout(() => setPaksa(true), BATAS);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, []);
  useEffect(() => {
    if (!tutup) return;
    fade.value = withTiming(0, { duration: FADE_OUT });
    const t = setTimeout(() => { setGone(true); tandaiSplashSelesai(); }, FADE_OUT + 40);
    return () => clearTimeout(t);
  }, [tutup, fade]);
  const gaya = useAnimatedStyle(() => ({ opacity: fade.value }));

  if (gone) return null;
  return (
    <Animated.View style={[styles.rootOverlay, gaya]} accessibilityLabel="Membuka PMD Ecosystem">
      <Pressable style={StyleSheet.absoluteFill} onPress={() => setSelesaiPutar(true)}>
        <Tampilan masuk />
      </Pressable>
    </Animated.View>
  );
}

function Tampilan({ masuk = false }: { masuk?: boolean }) {
  const t = useSharedValue(masuk ? 0 : 1);
  useEffect(() => { t.value = withTiming(1, { duration: 600, easing: Easing.out(Easing.cubic) }); }, [t]);
  const logo = useAnimatedStyle(() => ({ opacity: t.value, transform: [{ scale: 0.85 + 0.15 * t.value }] }));
  const teks = useAnimatedStyle(() => ({ opacity: t.value, transform: [{ translateY: 14 * (1 - t.value) }] }));
  return (
    <View style={styles.diam} accessibilityRole="progressbar" accessibilityLabel="Memuat PMD Ecosystem">
      <Animated.View style={logo}><BrandMark size={120} /></Animated.View>
      <Animated.View style={[{ alignItems: "center" }, teks]}>
        <Text style={styles.title}>PMD Ecosystem</Text>
        <Text style={styles.subtitle}>Prima Mandiri Distribusi</Text>
        <SplashProgress style={{ marginTop: 24 }} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  rootOverlay: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 1000, elevation: 1000, overflow: "hidden" },
  diam: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: theme.colors.bg, padding: 32 },
  title: { fontSize: 22, lineHeight: 28, fontWeight: "900", color: theme.colors.ink, marginTop: 22, textAlign: "center" },
  subtitle: { fontSize: 12.5, lineHeight: 18, fontWeight: "600", color: theme.colors.inkMuted, marginTop: 5, textAlign: "center" },
});
