import { Redirect } from "expo-router";

// Hub modul hanya ada di web (menu/[group].web.tsx). Di HP, arahkan ke Beranda.
export default function MenuGroupNative() {
  return <Redirect href="/beranda" />;
}
