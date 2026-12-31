// Hasil deteksi brand per foto produk. Tidak pernah memblokir check-out.
import { useEffect, useRef } from "react";
import { Platform, TouchableOpacity, View } from "react-native";
import { useAction } from "convex/react";
import { File } from "expo-file-system";
import { api } from "../../convex/_generated/api";
import { useColors } from "../lib/themeContext";
import { Text } from "./AppText";

// Di web foto berupa blob URL, jadi tidak bisa dibaca lewat expo-file-system.
async function base64(uri: string): Promise<string> {
  if (Platform.OS !== "web") return new File(uri).base64();
  const blob = await (await fetch(uri)).blob();
  return new Promise((ok, gagal) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(",")[1]);
    r.onerror = gagal;
    r.readAsDataURL(blob);
  });
}

export default function BrandFoto({ fotos, setFotos }: { fotos: any[]; setFotos: (f: (p: any[]) => any[]) => void }) {
  const C = useColors();
  const analisis = useAction(api.brandAi.analisis);
  const jalan = useRef(new Set<string>());
  const ubah = (uri: string, data: object) => setFotos((p) => p.map((f) => (f.uri === uri ? { ...f, ...data } : f)));

  const cek = async (uri: string) => {
    if (jalan.current.has(uri)) return;
    jalan.current.add(uri);
    try {
      const hasil = await analisis({ foto: await base64(uri) });
      ubah(uri, Array.isArray(hasil) ? { brands: hasil, pendingAi: false, galat: "" } : { pendingAi: true, galat: hasil });
    } catch (e: any) {
      ubah(uri, { pendingAi: true, galat: String(e?.message ?? e).slice(0, 120) });
    } finally {
      jalan.current.delete(uri);
    }
  };

  useEffect(() => {
    fotos.filter((f) => !f.brands && !f.pendingAi).forEach((f) => cek(f.uri));
    // Coba lagi berkala untuk yang tertunda (mis. sinyal kembali).
    const t = setInterval(() => fotos.filter((f) => f.pendingAi).forEach((f) => cek(f.uri)), 60000);
    return () => clearInterval(t);
  }, [fotos]);

  const chip = { borderWidth: 1, borderColor: C.borderTint, backgroundColor: C.primaryTint, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 5 };
  return (
    <View style={{ marginBottom: 12, gap: 8 }}>
      {fotos.map((f, i) => (
        <View key={f.uri} style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
          <Text style={{ color: C.inkMuted, fontSize: 12 }}>Foto {i + 1}:</Text>
          {(f.brands ?? []).map((b: any, n: number) => (
            <TouchableOpacity key={n} style={chip} accessibilityLabel={`Hapus ${b.brand} ${b.produk}`} onPress={() => ubah(f.uri, { brands: f.brands.filter((_: any, x: number) => x !== n) })}>
              <Text style={{ color: C.ink, fontSize: 12 }}>{b.brand} · {b.produk}  ✕</Text>
            </TouchableOpacity>
          ))}
          {!f.brands ? (
            <TouchableOpacity style={chip} onPress={() => cek(f.uri)}>
              <Text style={{ color: C.primary, fontSize: 12, fontWeight: "700" }}>{f.pendingAi ? "Tertunda · Cek Brand" : "Menganalisis…"}</Text>
            </TouchableOpacity>
          ) : null}
          {f.pendingAi && f.galat ? <Text style={{ color: C.inkMuted, fontSize: 11, width: "100%" }}>{f.galat}</Text> : null}
        </View>
      ))}
    </View>
  );
}
