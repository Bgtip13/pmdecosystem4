import { TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { jadwalLostOrder } from "../../convex/lib/jadwalAR";
import { useColors } from "../lib/themeContext";
import { Text } from "./AppText";

export default function BannerJadwal() {
  const C = useColors();
  const router = useRouter();
  const me = useQuery(api.users.viewer) as any;
  if (me?.role !== "telemarketing" || !jadwalLostOrder(me.area)) return null;
  return (
    <TouchableOpacity accessibilityRole="button" onPress={() => router.push("/spk-orderan" as any)} style={{ margin: 16, marginBottom: 0, padding: 14, borderRadius: 14, backgroundColor: C.primaryTint }}>
      <Text style={{ color: C.ink, fontWeight: "800" }}>Hari ini jadwal Lost Order</Text>
      <Text style={{ color: C.inkMuted, fontSize: 12 }}>AR Follow-Up bebas hari ini. Ketuk untuk mengerjakan Lost Order.</Text>
    </TouchableOpacity>
  );
}
