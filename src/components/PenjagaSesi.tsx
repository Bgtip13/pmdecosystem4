// Begitu sesi berakhir (logout dari mana pun) → kembali ke login, tanpa layar putih.
import { Component, useEffect, useRef, type ReactNode } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import { useConvexAuth } from "convex/react";
import { useColors } from "../lib/themeContext";

class Tangkap extends Component<{ children: ReactNode; masuk: boolean; C: any; keLogin: () => void }, { galat: boolean }> {
  state = { galat: false };
  static getDerivedStateFromError() { return { galat: true }; }
  componentDidCatch(e: unknown) { console.warn("PenjagaSesi:", e); this.pulihkan(); }
  componentDidUpdate(lama: { masuk: boolean }) { if (this.state.galat && lama.masuk !== this.props.masuk) this.pulihkan(); }
  // Galat karena sesi habis: langsung ke login dan muat ulang layar.
  pulihkan() {
    if (!this.props.masuk) setTimeout(() => { this.props.keLogin(); this.setState({ galat: false }); }, 50);
  }
  render() {
    const { C } = this.props;
    if (!this.state.galat) return this.props.children;
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 14, padding: 24, backgroundColor: C.bg }}>
        <Text style={{ color: C.ink, textAlign: "center" }}>Halaman gagal dimuat.</Text>
        <TouchableOpacity accessibilityRole="button" onPress={() => { this.props.keLogin(); this.setState({ galat: false }); }} style={{ backgroundColor: C.primary, borderRadius: 14, paddingHorizontal: 24, paddingVertical: 13 }}>
          <Text style={{ color: C.onPrimary, fontWeight: "800" }}>Kembali</Text>
        </TouchableOpacity>
      </View>
    );
  }
}

export default function PenjagaSesi({ children }: { children: ReactNode }) {
  const C = useColors();
  const router = useRouter();
  const { isAuthenticated, isLoading } = useConvexAuth();
  const pernah = useRef(false);
  const keLogin = () => {
    try { if (router.canDismiss()) router.dismissAll(); } catch {}
    router.replace("/" as any);
  };
  useEffect(() => {
    if (isLoading) return;
    if (isAuthenticated) pernah.current = true;
    else if (pernah.current) { pernah.current = false; keLogin(); }
  }, [isAuthenticated, isLoading]);
  return <Tangkap masuk={isAuthenticated} C={C} keLogin={keLogin}>{children}</Tangkap>;
}
