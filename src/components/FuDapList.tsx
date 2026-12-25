import { useState } from "react";
import { FlatList, Text, TextInput, TouchableOpacity, View } from "react-native";
import { useAction, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useColors } from "../lib/themeContext";
import { toFriendlyError } from "../lib/msg";

export default function FuDapList() {
  const C = useColors();
  const data = useQuery(api.fuDap.list, {});
  const sync = useAction(api.fuDap.sync);
  const [sudah, setSudah] = useState(false);
  const [cari, setCari] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState("");
  const rows = data?.rows ?? [];
  const tampil = rows.filter((r) => r.sudah === sudah && r.nama.toLowerCase().includes(cari.trim().toLowerCase()));
  const tekan = async () => {
    setSibuk(true); setPesan("");
    try { setPesan(`${(await sync({})).toko} toko tersinkron.`); }
    catch (e) { setPesan(toFriendlyError(e)); }
    setSibuk(false);
  };
  const tombol = (label: string, aktif: boolean, onPress: () => void) => (
    <TouchableOpacity onPress={onPress} disabled={sibuk} style={{ flex: 1, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: C.primary, backgroundColor: aktif ? C.primary : C.card }}>
      <Text style={{ textAlign: "center", fontWeight: "700", color: aktif ? "#fff" : C.primary }}>{label}</Text>
    </TouchableOpacity>
  );
  return (
    <View style={{ flex: 1, padding: 16, gap: 10, backgroundColor: C.bg }}>
      <Text style={{ color: C.inkMuted }}>
        {data?.syncedAt ? `Bulan ${data.monthKey} • terakhir sinkron ${new Date(data.syncedAt).toLocaleString("id-ID")}` : data ? "Belum pernah disinkron." : "Memuat…"}
      </Text>
      <View style={{ flexDirection: "row", gap: 8 }}>{tombol(sibuk ? "Menyinkron…" : "Sinkron DAP", false, tekan)}</View>
      {!!pesan && <Text style={{ color: C.ink }}>{pesan}</Text>}
      <View style={{ flexDirection: "row", gap: 8 }}>
        {tombol(`Belum order (${rows.filter((r) => !r.sudah).length})`, !sudah, () => setSudah(false))}
        {tombol(`Sudah order (${rows.filter((r) => r.sudah).length})`, sudah, () => setSudah(true))}
      </View>
      <TextInput value={cari} onChangeText={setCari} placeholder="Cari toko" placeholderTextColor={C.inkFaint}
        style={{ borderWidth: 1, borderColor: C.border, borderRadius: 10, padding: 10, color: C.ink, backgroundColor: C.card }} />
      <FlatList data={tampil} keyExtractor={(r, i) => `${r.area}|${r.nama}|${i}`} contentContainerStyle={{ paddingBottom: 100 }}
        renderItem={({ item: r }) => (
          <View style={{ padding: 12, marginBottom: 8, borderRadius: 10, backgroundColor: C.card, borderWidth: 1, borderColor: C.border }}>
            <Text style={{ fontWeight: "700", color: C.ink }}>{r.nama}</Text>
            <Text style={{ color: C.inkMuted }}>{r.area}{r.sudah ? ` • ${r.nilai.toLocaleString("id-ID")}` : ""}{r.target ? ` • target ${r.target.toLocaleString("id-ID")}` : ""}</Text>
          </View>
        )} />
    </View>
  );
}
