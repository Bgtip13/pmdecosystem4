// ============================================================================
// Geser kiri/kanan di layar detail untuk pindah ke record sebelum/sesudahnya.
//  1) Layar DAFTAR memanggil setDetailSeq([...href]) sebelum router.push(href)
//  2) Layar DETAIL memanggil useDetailSeq(hrefSekarang) → panHandlers + tombol
// Geser ke KANAN = record sebelumnya (lebih atas di daftar), ke KIRI = sesudahnya.
// Web desktop: tombol ‹ › dan tombol panah keyboard (geser mouse dimatikan agar
// tidak bentrok dengan seleksi teks). Web layar sentuh: geser jari seperti di HP.
// ============================================================================
import { useEffect, useMemo, useRef } from "react";
import { PanResponder, Platform, StyleSheet, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import { Text } from "../components/AppText";
import { useColors } from "./themeContext";

let seq: string[] = [];

// Penanda: penampil foto sedang terbuka → panah keyboard jangan pindah record.
export const detailNavLock = { viewerOpen: false };

export function setDetailSeq(hrefs: (string | null | undefined)[]) {
  const out: string[] = [];
  for (const h of hrefs) if (h && !out.includes(h)) out.push(h);
  seq = out;
}

const SWIPE_DIST = 70;

function touchWeb(): boolean {
  if (Platform.OS !== "web") return true;
  try { return typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches; } catch { return false; }
}

export function useDetailSeq(href: string) {
  const router = useRouter();
  const idx = seq.indexOf(href);
  const total = seq.length;
  const prev = idx > 0 ? seq[idx - 1] : null;
  const next = idx >= 0 && idx < total - 1 ? seq[idx + 1] : null;

  // nilai terkini untuk handler yang dibuat sekali
  const ref = useRef({ prev, next });
  ref.current = { prev, next };

  const go = (h: string | null) => { if (h) router.replace(h as any); };
  const goPrev = () => go(ref.current.prev);
  const goNext = () => go(ref.current.next);
  const goRef = useRef({ goPrev, goNext });
  goRef.current = { goPrev, goNext };

  const panHandlers = useMemo(() => {
    if (!touchWeb()) return {};
    const horiz = (g: any) => Math.abs(g.dx) > 18 && Math.abs(g.dx) > Math.abs(g.dy) * 2;
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_e, g) => horiz(g) && (g.dx > 0 ? !!ref.current.prev : !!ref.current.next),
      onPanResponderTerminationRequest: () => false,
      onPanResponderRelease: (_e, g) => {
        const far = Math.abs(g.dx) > SWIPE_DIST || (Math.abs(g.dx) > 40 && Math.abs(g.vx) > 0.5);
        if (!far || Math.abs(g.dx) < Math.abs(g.dy) * 1.5) return;
        if (g.dx > 0) goRef.current.goPrev(); else goRef.current.goNext();
      },
    }).panHandlers;
  }, []);

  // Panah keyboard (web)
  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;
    const h = (ev: KeyboardEvent) => {
      if (detailNavLock.viewerOpen) return;
      if (ev.key !== "ArrowLeft" && ev.key !== "ArrowRight") return;
      if (ev.metaKey || ev.ctrlKey || ev.altKey || ev.shiftKey) return;
      const el = document.activeElement as HTMLElement | null;
      const tag = el?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el?.isContentEditable) return;
      if (ev.key === "ArrowLeft") goRef.current.goPrev(); else goRef.current.goNext();
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  return { idx, total, prev, next, goPrev, goNext, panHandlers, active: idx >= 0 && total > 1 };
}

export type DetailSeq = ReturnType<typeof useDetailSeq>;

// Penunjuk kecil:  ‹  3 / 12  ›
export function SeqBar({ nav, style }: { nav: DetailSeq; style?: any }) {
  const C = useColors();
  if (!nav.active) return null;
  return (
    <View style={[st.row, { backgroundColor: C.surfaceAlt }, style]}>
      <TouchableOpacity onPress={nav.goPrev} disabled={!nav.prev} hitSlop={8} style={st.btn} accessibilityLabel="Record sebelumnya">
        <Text style={[st.arrow, { color: nav.prev ? C.ink0 : C.inkFaint }]}>‹</Text>
      </TouchableOpacity>
      <Text style={[st.count, { color: C.inkSoft }]}>{nav.idx + 1} / {nav.total}</Text>
      <TouchableOpacity onPress={nav.goNext} disabled={!nav.next} hitSlop={8} style={st.btn} accessibilityLabel="Record sesudahnya">
        <Text style={[st.arrow, { color: nav.next ? C.ink0 : C.inkFaint }]}>›</Text>
      </TouchableOpacity>
    </View>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", borderRadius: 999, paddingHorizontal: 4 },
  btn: { paddingHorizontal: 10, paddingVertical: 4 },
  arrow: { fontSize: 22, fontWeight: "700", marginTop: -2 },
  count: { fontSize: 12, fontWeight: "800", minWidth: 44, textAlign: "center" },
});
