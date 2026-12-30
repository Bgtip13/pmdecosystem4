import { View } from "react-native";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useColors } from "../lib/themeContext";
import { ZoomImage } from "./ImageViewer";
import { Text } from "./AppText";

export default function InfoTambahan({ visitId }: { visitId: any }) {
  const C = useColors();
  const d = useQuery(api.brandAi.infoTambahan, { visitId }) as any;
  if (!d || (!d.alasan && !d.bukti && !d.brands.length)) return null;
  return (
    <View style={{ padding: 14, gap: 8, borderRadius: 14, backgroundColor: C.surface, marginVertical: 10 }}>
      {d.alasan ? <Text style={{ color: C.ink }}>Alasan tidak bayar: {d.alasan}</Text> : null}
      {d.brands.length ? <Text style={{ color: C.ink }}>Brand terdeteksi: {d.brands.map((b: any) => `${b.brand} ${b.produk}`).join(", ")}</Text> : null}
      {d.bukti ? <ZoomImage source={{ uri: d.bukti }} style={{ width: 96, height: 96, borderRadius: 10 }} /> : null}
    </View>
  );
}
