import { useEffect, useState } from "react";
import { TouchableOpacity, View } from "react-native";
import { perbarui, waktuData } from "../../lib/useSekali";
import { useColors } from "../../lib/themeContext";
import { Text } from "../AppText";

export default function BarPerbarui() {
  const C = useColors();
  const [, set] = useState(0);
  useEffect(() => { const t = setInterval(() => set((n) => n + 1), 3000); return () => clearInterval(t); }, []);
  const at = waktuData();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
      <Text style={{ color: C.inkMuted, fontSize: 12 }}>
        {at ? `Data per ${new Date(at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}` : "Memuat data…"}
      </Text>
      <TouchableOpacity accessibilityRole="button" onPress={perbarui} style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: C.primaryTint }}>
        <Text style={{ color: C.primary, fontSize: 12, fontWeight: "800" }}>Perbarui</Text>
      </TouchableOpacity>
    </View>
  );
}
