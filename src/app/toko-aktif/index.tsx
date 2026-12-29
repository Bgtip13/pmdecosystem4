import { View } from "react-native";
import FuDapList from "../../components/FuDapList";
import TabBar from "../../components/TabBar";

export default function FuToko() {
  return <View style={{ flex: 1 }}><FuDapList header /><TabBar active="spk" /></View>;
}
