import { Linking } from "react-native";
import { WebView } from "react-native-webview";

export default function PetaView({ html }: { html: string }) {
  return (
    <WebView
      originWhitelist={["*"]}
      source={{ html, baseUrl: "https://localhost" }}
      setSupportMultipleWindows={false}
      onShouldStartLoadWithRequest={(r) => {
        if (!r.url.startsWith("https://www.google.com/maps")) return true;
        Linking.openURL(r.url);
        return false;
      }}
    />
  );
}
