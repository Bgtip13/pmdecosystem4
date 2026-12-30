// Dropdown toko dengan kolom cari. Sebelum mengetik menampilkan toko yang order 31 hari terakhir.
import { useState } from "react";
import { Modal, Pressable, ScrollView, TouchableOpacity, View } from "react-native";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useColors } from "../lib/themeContext";
import AppIcon from "./AppIcon";
import { Text } from "./AppText";
import SearchBar from "./SearchBar";

type Toko = { tokoKey: string; toko: string };

export default function PilihToko({ value, onPick, saran }: { value: Toko | null; onPick: (t: Toko) => void; saran?: string }) {
  const C: any = useColors();
  const [buka, setBuka] = useState(false);
  const [cari, setCari] = useState("");
  const q = cari.trim();
  const dariMaster = useQuery(api.orderCrm.cariToko, buka && q.length >= 2 ? { q } : "skip") as any[] | null | undefined;
  const dariJual = useQuery(api.produk.cariToko, dariMaster === null && q.length >= 2 ? { q } : "skip") as any[] | undefined;
  const hasil = dariMaster === null ? dariJual : dariMaster;
  const terakhir = useQuery(api.orderCrm.daftarToko, buka && q.length < 2 ? {} : "skip") as any[] | undefined;
  const daftar = q.length >= 2 ? hasil : terakhir?.slice(0, 30);
  const tutup = () => setBuka(false);
  return (
    <View>
      <TouchableOpacity accessibilityRole="button" onPress={() => { setCari(value ? "" : saran ?? ""); setBuka(true); }}
        style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 52, paddingHorizontal: 14, borderWidth: 1, borderRadius: 14, borderColor: value ? C.primary : C.border, backgroundColor: C.surface }}>
        <AppIcon name="store" size={18} color={C.primary} />
        <Text style={{ flex: 1, color: value ? C.ink : C.inkMuted, fontWeight: value ? "700" : "400" }}>{value?.toko ?? "Pilih toko"}</Text>
        <Text style={{ color: C.inkMuted }}>▾</Text>
      </TouchableOpacity>
      <Modal visible={buka} transparent animationType="fade" onRequestClose={tutup}>
        <Pressable onPress={tutup} style={{ flex: 1, backgroundColor: "rgba(16,24,40,0.45)", justifyContent: "flex-start", alignItems: "center", padding: 18, paddingTop: 56 }}>
          <Pressable onPress={() => {}} style={{ width: "100%", maxWidth: 480, maxHeight: "55%", backgroundColor: C.card, borderRadius: 20, padding: 14, gap: 10 }}>
            <Text style={{ color: C.ink, fontWeight: "800", fontSize: 16 }}>Pilih toko</Text>
            <SearchBar value={cari} onChangeText={setCari} placeholder="Ketik nama toko" autoFocus />
            <ScrollView keyboardShouldPersistTaps="handled">
              {!daftar ? <Text style={{ color: C.inkMuted, padding: 10 }}>Memuat…</Text>
                : !daftar.length ? <Text style={{ color: C.inkMuted, padding: 10 }}>{q.length >= 2 ? "Toko tidak ditemukan." : "Ketik minimal 2 huruf untuk mencari."}</Text>
                : daftar.map((t) => (
                  <TouchableOpacity key={t.tokoKey} onPress={() => { onPick({ tokoKey: t.tokoKey, toko: t.toko }); tutup(); }}
                    style={{ paddingVertical: 12, paddingHorizontal: 10, borderRadius: 12, backgroundColor: value?.tokoKey === t.tokoKey ? C.surfaceTint : "transparent" }}>
                    <Text style={{ color: C.ink, fontWeight: "700" }}>{t.toko}</Text>
                    <Text style={{ color: C.inkMuted, fontSize: 12 }}>{t.area}</Text>
                  </TouchableOpacity>
                ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}
