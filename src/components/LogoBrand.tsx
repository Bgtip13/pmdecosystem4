import { View } from "react-native";
import { Image } from "expo-image";
import { kunciBrand } from "../lib/brand";
import { LOGO } from "../lib/logoBrandPeta";
import { useColors } from "../lib/themeContext";
import { Text } from "./AppText";

/** Logo brand di kiri nama barang; huruf awal bila logonya belum ada. */
export default function LogoBrand({ nama, size = 36 }: { nama: string; size?: number }) {
  const C: any = useColors();
  const k = kunciBrand(nama, LOGO);
  return (
    <View style={{ width: size, height: size, borderRadius: 10, borderWidth: 1, borderColor: C.border, backgroundColor: k ? "#fff" : C.surfaceTint, alignItems: "center", justifyContent: "center" }}>
      {k ? <Image source={LOGO[k]} style={{ width: size - 8, height: size - 8 }} contentFit="contain" />
        : <Text style={{ color: C.inkMuted, fontWeight: "800" }}>{nama.trim().charAt(0).toUpperCase() || "?"}</Text>}
    </View>
  );
}
