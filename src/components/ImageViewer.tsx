// ============================================================================
// Penampil foto layar penuh: zoom + geser + simpan.
//  - HP   : cubit 2 jari untuk zoom, geser 1 jari saat diperbesar, ketuk 2x untuk zoom cepat
//  - Web  : tombol + / −, ketuk 2x, scroll mouse
//  - Simpan: HP → galeri (expo-media-library, kalau tidak ada → lembar bagikan)
//            Web → unduh lewat browser
// Pemakaian:
//   <ZoomImage source={{ uri }} style={...} resizeMode="cover" />
//   <ZoomImage source={{ uri }} gallery={[uri1, uri2]} index={0} style={...} />
// ============================================================================
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated, Image, type ImageProps, type ImageStyle, type StyleProp,
  Modal, PanResponder, Platform, StyleSheet, TouchableOpacity, View, Alert, ActivityIndicator,
  type GestureResponderEvent, type LayoutChangeEvent,
} from "react-native";
import { Text } from "./AppText";
import { detailNavLock } from "../lib/detailNav";

const MIN_SCALE = 1;
const MAX_SCALE = 6;
const DOUBLE_TAP_MS = 280;

const dist = (e: GestureResponderEvent) => {
  const t = e.nativeEvent.touches;
  if (t.length < 2) return 0;
  const dx = t[0].pageX - t[1].pageX;
  const dy = t[0].pageY - t[1].pageY;
  return Math.sqrt(dx * dx + dy * dy);
};
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

// ---- Nama berkas dari URL ---------------------------------------------------
function fileNameFor(uri: string): string {
  const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15);
  let ext = "jpg";
  try {
    const clean = uri.split("?")[0];
    const m = clean.match(/\.(jpe?g|png|webp|gif|heic)$/i);
    if (m) ext = m[1].toLowerCase();
  } catch {}
  return `PMD_foto_${stamp}.${ext}`;
}

// ---- Simpan -----------------------------------------------------------------
async function saveWeb(uri: string): Promise<string> {
  const name = fileNameFor(uri);
  try {
    const res = await fetch(uri);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  } catch {
    // Server tanpa CORS → buka di tab baru (pengguna bisa simpan manual)
    const a = document.createElement("a");
    a.href = uri;
    a.download = name;
    a.target = "_blank";
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
  return "Foto diunduh.";
}

async function saveNative(uri: string): Promise<string> {
  const { File, Paths } = require("expo-file-system");
  const name = fileNameFor(uri);

  // Foto lokal (belum diunggah) sudah berupa berkas; foto dari server diunduh dulu ke cache.
  let localUri = uri;
  if (!/^file:|^content:/i.test(uri)) {
    const target = new File(Paths.cache, name);
    try { if (target.exists) target.delete(); } catch {}
    const out = await File.downloadFileAsync(uri, target);
    localUri = out.uri;
  }

  // 1) Simpan ke galeri kalau modul native tersedia di build ini
  let MediaLibrary: any = null;
  try { MediaLibrary = require("expo-media-library"); } catch {}
  if (MediaLibrary?.requestPermissionsAsync) {
    const perm = await MediaLibrary.requestPermissionsAsync(true); // true = hanya tulis
    if (perm.granted) {
      await MediaLibrary.saveToLibraryAsync(localUri);
      return "Foto tersimpan di galeri.";
    }
    throw new Error("Izin galeri ditolak. Aktifkan izin foto untuk aplikasi ini di pengaturan HP.");
  }

  // 2) Cadangan: lembar bagikan (ada pilihan "Simpan gambar" / "Simpan ke Berkas")
  const Sharing = require("expo-sharing");
  if (!(await Sharing.isAvailableAsync())) throw new Error("Fitur simpan tidak tersedia di perangkat ini.");
  await Sharing.shareAsync(localUri, { dialogTitle: "Simpan foto", mimeType: "image/jpeg", UTI: "public.image" });
  return "";
}

// ---- Satu gambar yang bisa di-zoom -----------------------------------------
function ZoomPane({ uri, onScaleChange, resetKey }: { uri: string; onScaleChange: (s: number) => void; resetKey: number }) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  const scale = useRef(new Animated.Value(1)).current;
  const tx = useRef(new Animated.Value(0)).current;
  const ty = useRef(new Animated.Value(0)).current;

  // nilai terkini (Animated.Value tidak bisa dibaca sinkron dengan aman)
  const cur = useRef({ s: 1, x: 0, y: 0 });
  const start = useRef({ s: 1, x: 0, y: 0, d: 0 });
  const lastTap = useRef(0);
  const moved = useRef(false);

  const apply = useCallback((s: number, x: number, y: number, animate = false) => {
    const maxX = (box.w * (s - 1)) / 2;
    const maxY = (box.h * (s - 1)) / 2;
    const nx = clamp(x, -maxX, maxX);
    const ny = clamp(y, -maxY, maxY);
    cur.current = { s, x: nx, y: ny };
    if (animate) {
      Animated.parallel([
        Animated.timing(scale, { toValue: s, duration: 180, useNativeDriver: true }),
        Animated.timing(tx, { toValue: nx, duration: 180, useNativeDriver: true }),
        Animated.timing(ty, { toValue: ny, duration: 180, useNativeDriver: true }),
      ]).start();
    } else {
      scale.setValue(s); tx.setValue(nx); ty.setValue(ny);
    }
    onScaleChange(s);
  }, [box.w, box.h, scale, tx, ty, onScaleChange]);

  useEffect(() => { apply(1, 0, 0); /* eslint-disable-next-line */ }, [resetKey, uri]);

  // dipanggil juga oleh tombol +/− (lewat event "zoom" di bawah)
  const zoomBy = useCallback((factor: number) => {
    const s = clamp(cur.current.s * factor, MIN_SCALE, MAX_SCALE);
    apply(s, s === 1 ? 0 : cur.current.x, s === 1 ? 0 : cur.current.y, true);
  }, [apply]);
  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;
    const h = (ev: any) => zoomBy(ev.detail);
    window.addEventListener("pmd-zoom", h);
    return () => window.removeEventListener("pmd-zoom", h);
  }, [zoomBy]);

  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => {
      moved.current = false;
      start.current = { ...cur.current, d: dist(e) };
    },
    onPanResponderMove: (e, g) => {
      const d = dist(e);
      if (Math.abs(g.dx) + Math.abs(g.dy) > 6) moved.current = true;
      if (d > 0) {
        // cubit 2 jari
        if (!start.current.d) { start.current = { ...cur.current, d }; return; }
        const s = clamp(start.current.s * (d / start.current.d), MIN_SCALE, MAX_SCALE);
        apply(s, cur.current.x, cur.current.y);
      } else if (cur.current.s > 1) {
        // geser 1 jari saat diperbesar
        apply(cur.current.s, start.current.x + g.dx, start.current.y + g.dy);
      }
    },
    onPanResponderRelease: () => {
      if (moved.current) { start.current.d = 0; if (cur.current.s < 1.02) apply(1, 0, 0, true); return; }
      // ketuk 2x → zoom / reset
      const now = Date.now();
      if (now - lastTap.current < DOUBLE_TAP_MS) {
        lastTap.current = 0;
        if (cur.current.s > 1.05) apply(1, 0, 0, true);
        else apply(2.5, 0, 0, true);
      } else {
        lastTap.current = now;
      }
    },
  }), [apply]);

  const onLayout = (e: LayoutChangeEvent) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });

  // scroll mouse (web)
  const webWheel: any = Platform.OS === "web"
    ? { onWheel: (ev: any) => { ev.preventDefault?.(); zoomBy(ev.deltaY < 0 ? 1.15 : 1 / 1.15); } }
    : {};

  return (
    <View style={st.pane} onLayout={onLayout} {...pan.panHandlers} {...webWheel}>
      <Animated.View style={[st.fill, { transform: [{ translateX: tx }, { translateY: ty }, { scale }] }]}>
        <Image source={{ uri }} style={st.fill} resizeMode="contain" />
      </Animated.View>
    </View>
  );
}

// ---- Penampil (modal) ------------------------------------------------------
export function ImageViewerModal({
  visible, uris, index = 0, onClose,
}: { visible: boolean; uris: string[]; index?: number; onClose: () => void }) {
  const [i, setI] = useState(index);
  const [scaleNow, setScaleNow] = useState(1);
  const [resetKey, setResetKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");

  useEffect(() => { detailNavLock.viewerOpen = visible; return () => { detailNavLock.viewerOpen = false; }; }, [visible]);

  useEffect(() => { if (visible) { setI(index); setScaleNow(1); setResetKey((k) => k + 1); setToast(""); } }, [visible, index]);

  const uri = uris[i];
  const multi = uris.length > 1;

  const go = (d: number) => {
    const n = i + d;
    if (n < 0 || n >= uris.length) return;
    setI(n); setScaleNow(1); setResetKey((k) => k + 1);
  };

  const flash = (m: string) => { setToast(m); setTimeout(() => setToast(""), 2200); };

  const onSave = async () => {
    if (!uri || busy) return;
    setBusy(true);
    try {
      const msg = Platform.OS === "web" ? await saveWeb(uri) : await saveNative(uri);
      if (msg) flash(msg);
    } catch (e: any) {
      Alert.alert("Gagal menyimpan", e?.message ?? "Coba lagi.");
      if (Platform.OS === "web") flash("Gagal menyimpan foto.");
    } finally {
      setBusy(false);
    }
  };

  const webZoom = (f: number) => {
    if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("pmd-zoom", { detail: f }));
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={st.backdrop}>
        {uri ? <ZoomPane uri={uri} resetKey={resetKey} onScaleChange={setScaleNow} /> : null}

        {/* bar atas */}
        <View style={st.topBar} pointerEvents="box-none">
          <Text style={st.counter}>{multi ? `${i + 1} / ${uris.length}` : " "}</Text>
          <View style={st.topBtns}>
            <TouchableOpacity style={st.pill} onPress={onSave} disabled={busy} accessibilityLabel="Simpan foto">
              {busy ? <ActivityIndicator color="#fff" size="small" /> : <Text style={st.pillText}>⬇ Simpan</Text>}
            </TouchableOpacity>
            <TouchableOpacity style={st.pill} onPress={onClose} accessibilityLabel="Tutup">
              <Text style={st.pillText}>✕ Tutup</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* panah galeri */}
        {multi && i > 0 ? (
          <TouchableOpacity style={[st.nav, { left: 10 }]} onPress={() => go(-1)}><Text style={st.navText}>‹</Text></TouchableOpacity>
        ) : null}
        {multi && i < uris.length - 1 ? (
          <TouchableOpacity style={[st.nav, { right: 10 }]} onPress={() => go(1)}><Text style={st.navText}>›</Text></TouchableOpacity>
        ) : null}

        {/* bar bawah */}
        <View style={st.bottomBar} pointerEvents="box-none">
          {Platform.OS === "web" ? (
            <View style={st.zoomRow}>
              <TouchableOpacity style={st.round} onPress={() => webZoom(1 / 1.4)}><Text style={st.roundText}>−</Text></TouchableOpacity>
              <Text style={st.zoomPct}>{Math.round(scaleNow * 100)}%</Text>
              <TouchableOpacity style={st.round} onPress={() => webZoom(1.4)}><Text style={st.roundText}>+</Text></TouchableOpacity>
            </View>
          ) : (
            <Text style={st.hint}>Cubit untuk zoom • ketuk 2x untuk perbesar</Text>
          )}
          {toast ? <View style={st.toast}><Text style={st.toastText}>{toast}</Text></View> : null}
        </View>
      </View>
    </Modal>
  );
}

// ---- Pengganti <Image> yang bisa diketuk ------------------------------------
type ZoomImageProps = Omit<ImageProps, "source" | "style"> & {
  source: { uri?: string | null } | number;
  style?: StyleProp<ImageStyle>;
  gallery?: (string | null | undefined)[]; // daftar foto untuk digeser (opsional)
  index?: number;                          // posisi foto ini di gallery
  disabledZoom?: boolean;
};

export function ZoomImage({ source, style, gallery, index = 0, disabledZoom, ...rest }: ZoomImageProps) {
  const [open, setOpen] = useState(false);
  const uri = typeof source === "object" && source ? (source as any).uri : undefined;
  const list = useMemo(() => {
    const g = (gallery ?? []).filter((u): u is string => !!u);
    return g.length ? g : uri ? [uri] : [];
  }, [gallery, uri]);
  const startAt = gallery ? Math.max(0, list.indexOf(uri ?? "")) : 0;

  if (!uri || disabledZoom) return <Image source={source as any} style={style} {...rest} />;
  return (
    <>
      <TouchableOpacity activeOpacity={0.85} onPress={() => setOpen(true)} accessibilityLabel="Lihat foto">
        <Image source={source as any} style={style} {...rest} />
      </TouchableOpacity>
      <ImageViewerModal visible={open} uris={list} index={startAt || index} onClose={() => setOpen(false)} />
    </>
  );
}

export default ZoomImage;

const st = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.94)" },
  pane: { flex: 1, overflow: "hidden" },
  fill: { width: "100%", height: "100%" },
  topBar: {
    position: "absolute", top: 0, left: 0, right: 0,
    paddingTop: Platform.OS === "ios" ? 54 : Platform.OS === "web" ? 16 : 36,
    paddingHorizontal: 14, paddingBottom: 10,
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
  },
  topBtns: { flexDirection: "row", gap: 8 },
  counter: { color: "#fff", fontSize: 14, fontWeight: "700" },
  pill: {
    backgroundColor: "rgba(255,255,255,0.18)", borderRadius: 999,
    paddingHorizontal: 14, paddingVertical: 9, minWidth: 84, alignItems: "center",
  },
  pillText: { color: "#fff", fontSize: 13, fontWeight: "800" },
  nav: {
    position: "absolute", top: "45%", width: 42, height: 42, borderRadius: 21,
    backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center",
  },
  navText: { color: "#fff", fontSize: 26, fontWeight: "700", marginTop: -3 },
  bottomBar: { position: "absolute", bottom: 0, left: 0, right: 0, paddingBottom: Platform.OS === "ios" ? 34 : 22, alignItems: "center", gap: 10 },
  hint: { color: "rgba(255,255,255,0.65)", fontSize: 12 },
  zoomRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  round: { width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" },
  roundText: { color: "#fff", fontSize: 22, fontWeight: "700", marginTop: -2 },
  zoomPct: { color: "#fff", fontSize: 13, fontWeight: "700", minWidth: 48, textAlign: "center" },
  toast: { backgroundColor: "rgba(255,255,255,0.92)", borderRadius: 999, paddingHorizontal: 16, paddingVertical: 8 },
  toastText: { color: "#101828", fontSize: 13, fontWeight: "700" },
});
