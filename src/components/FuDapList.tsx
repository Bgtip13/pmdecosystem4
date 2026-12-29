import { useState } from "react";
import { FlatList, Text, TouchableOpacity, View } from "react-native";
import { useQuery } from "convex/react";
import { useRouter } from "expo-router";
import { api } from "../../convex/_generated/api";
import { useColors } from "../lib/themeContext";
import { TOP_PAD } from "../lib/layout";
import { isOwnerLike } from "../lib/roles";
import SearchBar from "./SearchBar";

// header = tampilan HP; di web judul sudah disediakan DesktopShell.
export default function FuDapList({ header = false }: { header?: boolean }) {
  const C = useColors();
  const router = useRouter();
  const me: any = useQuery(api.users.viewer);
  const data = useQuery(api.fuDap.list, {});
  const [status, setStatus] = useState<"all" | "belum" | "sudah">("belum");
  const [area, setArea] = useState("ALL");
  const [cari, setCari] = useState("");
  const semuaArea = !!me && (me.role === "supervisor" || isOwnerLike(me.role));
  const needle = cari.trim().toLowerCase();
  const dasar = (data?.rows ?? []).filter((r) => (area === "ALL" || r.area === area) && r.nama.toLowerCase().includes(needle));
  const nSudah = dasar.filter((r) => r.sudah).length;
  const tampil = status === "all" ? dasar : dasar.filter((r) => r.sudah === (status === "sudah"));
  const chip = (key: string, label: string, on: boolean, press: () => void) => (
    <TouchableOpacity key={key} onPress={press} style={{ borderWidth: 1, borderColor: on ? C.primary : C.border, backgroundColor: on ? C.primary : C.surface, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 9, marginRight: 8, marginBottom: 8 }}>
      <Text style={{ fontSize: 13, fontWeight: "700", color: on ? C.onPrimary : C.inkSoft }}>{label}</Text>
    </TouchableOpacity>
  );
  const baris = { flexDirection: "row" as const, flexWrap: "wrap" as const };
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      {header && (
        <View style={{ backgroundColor: C.surfaceTint, paddingTop: TOP_PAD, paddingHorizontal: 20, paddingBottom: 16, borderBottomLeftRadius: 24, borderBottomRightRadius: 24, elevation: 3 }}>
          <Text style={{ color: C.primary, fontSize: 12, fontWeight: "800", letterSpacing: 1 }}>PMD ECOSYSTEM</Text>
          <TouchableOpacity onPress={() => (router.canGoBack() ? router.back() : router.replace("/beranda" as any))} style={{ paddingVertical: 8 }}>
            <Text style={{ color: C.primary, fontSize: 15, fontWeight: "700" }}>‹ Menu</Text>
          </TouchableOpacity>
          <Text style={{ fontSize: 21, fontWeight: "800", color: C.ink }}>FU Toko</Text>
          <Text style={{ fontSize: 13, color: C.inkMuted }}>Order bulan berjalan (DAP)</Text>
        </View>
      )}
      <FlatList
        data={tampil}
        keyExtractor={(r, i) => `${r.area}|${r.nama}|${i}`}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, paddingBottom: 110 }}
        ListHeaderComponent={
          <View>
            {semuaArea && <View style={baris}>{["ALL", "SOLO", "DIY", "SEMARANG"].map((a) => chip(a, a === "ALL" ? "Semua Area" : a, area === a, () => setArea(a)))}</View>}
            <SearchBar value={cari} onChangeText={setCari} placeholder="Cari toko" style={{ marginBottom: 10 }} />
            <View style={baris}>
              {chip("belum", `Belum order (${dasar.length - nSudah})`, status === "belum", () => setStatus("belum"))}
              {chip("sudah", `Sudah order (${nSudah})`, status === "sudah", () => setStatus("sudah"))}
              {chip("all", `Semua (${dasar.length})`, status === "all", () => setStatus("all"))}
            </View>
            <Text style={{ color: C.inkMuted, fontSize: 12, marginTop: 6, marginBottom: 10 }}>
              {(data?.syncedAt ? `Bulan ${data.monthKey} • terakhir sinkron ${new Date(data.syncedAt).toLocaleString("id-ID")}` : data ? "Belum pernah disinkron." : "Memuat…")}
            </Text>
          </View>
        }
        ListEmptyComponent={data ? <Text style={{ color: C.inkMuted, textAlign: "center", marginTop: 30 }}>Tidak ada toko. Ubah filter atau kata kunci.</Text> : undefined}
        renderItem={({ item: r }) => (
          <View style={{ padding: 14, marginBottom: 8, borderRadius: 14, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border }}>
            <Text style={{ fontWeight: "700", color: C.ink }}>{r.nama}</Text>
            <Text style={{ color: C.inkMuted, fontSize: 12, marginTop: 2 }}>
              {r.area} • {r.sudah ? `aktual Rp ${r.nilai.toLocaleString("id-ID")}` : "belum order"}{r.target >= 1000 ? ` • target Rp ${r.target.toLocaleString("id-ID")}` : " • target nominal belum ada"}
            </Text>
          </View>
        )}
      />
    </View>
  );
}
