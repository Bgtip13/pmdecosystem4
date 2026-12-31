import { useState } from "react";
import { TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { jadwalLostOrder } from "../../convex/lib/jadwalAR";
import { useColors } from "../lib/themeContext";
import { Text } from "./AppText";

function NoRespon() {
  const C = useColors();
  const router = useRouter();
  const d = useQuery(api.piutang.noResponTerakhir) as any;
  const [buka, setBuka] = useState(false);
  if (!d) return null;
  return (
    <View style={{ margin: 16, marginBottom: 0, padding: 14, borderRadius: 14, backgroundColor: C.primaryTint }}>
      <TouchableOpacity accessibilityRole="button" onPress={() => setBuka(!buka)}>
        <Text style={{ color: C.ink, fontWeight: "800" }}>{d.items.length} piutang No Respon ({d.day.split("-").reverse().join("-")}) {buka ? "▴" : "▾"}</Text>
        <Text style={{ color: C.inkMuted, fontSize: 12 }}>Tolong ditindaklanjuti.</Text>
      </TouchableOpacity>
      {buka ? d.items.map((x: any) => (
        <TouchableOpacity key={x.id} onPress={() => router.push(`/spk-detail/${x.id}` as any)} style={{ paddingVertical: 8, borderTopWidth: 1, borderColor: C.borderTint, marginTop: 6 }}>
          <Text style={{ color: C.ink, fontWeight: "700" }}>{x.toko} • {x.area}</Text>
          <Text style={{ color: C.inkMuted, fontSize: 12 }}>{x.faktur || "-"} • Rp {Math.round(x.piutang).toLocaleString("id-ID")} ›</Text>
        </TouchableOpacity>
      )) : null}
    </View>
  );
}

export default function BannerJadwal() {
  const C = useColors();
  const router = useRouter();
  const me = useQuery(api.users.viewer) as any;
  if (me?.role === "supervisor") return <NoRespon />;
  if (me?.role !== "telemarketing" || !jadwalLostOrder(me.area)) return null;
  return (
    <TouchableOpacity accessibilityRole="button" onPress={() => router.push("/spk-orderan" as any)} style={{ margin: 16, marginBottom: 0, padding: 14, borderRadius: 14, backgroundColor: C.primaryTint }}>
      <Text style={{ color: C.ink, fontWeight: "800" }}>Hari ini jadwal Lost Order</Text>
      <Text style={{ color: C.inkMuted, fontSize: 12 }}>AR Follow-Up bebas hari ini. Ketuk untuk mengerjakan Lost Order.</Text>
    </TouchableOpacity>
  );
}
