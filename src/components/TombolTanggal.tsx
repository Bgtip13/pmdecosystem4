// Kolom tanggal CRM: kalender bertema, Minggu libur, tanggal ke depan boleh (maks. 1 tahun).
import { tgl } from "../../convex/lib/tgl";
import { useState } from "react";
import { TouchableOpacity, View } from "react-native";
import { geserHari, hariIniWIB } from "../../convex/lib/orderSupply";
import { useColors } from "../lib/themeContext";
import AppIcon from "./AppIcon";
import { Text } from "./AppText";
import DatePickerModal from "./DatePickerModal";

/** Hari ini, atau Sabtu kalau hari ini Minggu. */
export const hariKerja = () => {
  const t = hariIniWIB();
  return new Date(t + "T00:00:00Z").getUTCDay() === 0 ? geserHari(t, -1) : t;
};

export default function TombolTanggal({ label, value, onPick, teks }: { label: string; value: string; teks?: string; onPick: (t: string) => void }) {
  const C: any = useColors();
  const [buka, setBuka] = useState(false);
  return (
    <View style={{ flex: 1, minWidth: 150 }}>
      <TouchableOpacity accessibilityRole="button" onPress={() => setBuka(true)}
        style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 52, paddingHorizontal: 14, borderWidth: 1, borderRadius: 14, borderColor: C.border, backgroundColor: C.surface }}>
        <AppIcon name="calendar" size={18} color={C.primary} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: C.inkMuted, fontSize: 11 }}>{label}</Text>
          <Text style={{ color: C.ink, fontWeight: "700" }}>{teks ?? tgl(value)}</Text>
        </View>
      </TouchableOpacity>
      <DatePickerModal visible={buka} value={value} minDate="2020-01-01" maxDate={geserHari(hariIniWIB(), 365)} tanpaMinggu
        onClose={() => setBuka(false)} onPick={(d) => { onPick(d); setBuka(false); }} />
    </View>
  );
}
