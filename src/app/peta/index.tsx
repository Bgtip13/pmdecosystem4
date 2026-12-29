import GlobalHeader from "../../components/GlobalHeader";
import { Text, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import PetaKunjungan from "../../components/PetaKunjungan";
import { useColors } from "../../lib/themeContext";
import { TOP_PAD } from "../../lib/layout";

export default function Peta() {
  const C = useColors();
  const router = useRouter();
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <GlobalHeader title="Map Kunjungan"
      />
      <PetaKunjungan />
    </View>
  );
}
