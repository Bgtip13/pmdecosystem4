import { Image, type StyleProp, type ImageStyle } from "react-native";

/** Logo PMD Ecosystem untuk splash, loading, dan halaman masuk (assets/splash-logo.png). */
export default function BrandMark({
  size = 132,
  style,
}: {
  size?: number;
  style?: StyleProp<ImageStyle>;
}) {
  return (
    <Image
      source={require("../../assets/splash-logo.png")}
      style={[{ width: size, height: size }, style]}
      resizeMode="contain"
      fadeDuration={0}
      accessibilityIgnoresInvertColors
    />
  );
}
