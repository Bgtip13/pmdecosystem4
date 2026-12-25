import { View } from "react-native";
import FuDapList from "../../components/FuDapList";
import { TOP_PAD } from "../../lib/layout";

export default function FuToko() {
  return <View style={{ flex: 1, paddingTop: TOP_PAD }}><FuDapList /></View>;
}
