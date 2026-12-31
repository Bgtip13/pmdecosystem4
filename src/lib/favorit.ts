// Menu favorit di navbar: menu yang paling sering dibuka di HP ini.
import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useGlobalSearchParams, usePathname } from "expo-router";

let terakhir = ""; // cegah hitung ganda: navbar terpasang di banyak layar

export function useFavorit(userId: string | undefined, items: any[], bawaan: any) {
  const path = usePathname();
  const params = useGlobalSearchParams() as Record<string, any>;
  const [hitung, setHitung] = useState<Record<string, number>>({});
  const syarat = (to: string) => (to.split("?")[1] ?? "").split("&").filter(Boolean).map((x) => x.split("="));
  const kini = items
    .filter((it) => it.to.split("?")[0] === path && syarat(it.to).every(([k, v]) => params[k] === decodeURIComponent(v ?? "")))
    .sort((a, b) => syarat(b.to).length - syarat(a.to).length)[0];

  useEffect(() => {
    if (!userId) return;
    const kunci = `favorit:${userId}`;
    (async () => {
      let data: Record<string, number> = {};
      try { data = JSON.parse((await AsyncStorage.getItem(kunci)) ?? "{}"); } catch {}
      const tanda = `${userId}|${kini?.to ?? path}`;
      if (tanda !== terakhir) {
        terakhir = tanda;
        if (kini) { data[kini.to] = (data[kini.to] ?? 0) + 1; await AsyncStorage.setItem(kunci, JSON.stringify(data)).catch(() => {}); }
      }
      setHitung(data);
    })();
  }, [userId, path, kini?.to]);

  const favorit = items.reduce((a: any, it) => ((hitung[it.to] ?? 0) > (a ? hitung[a.to] ?? 0 : 0) ? it : a), null) ?? bawaan;
  return { favorit, sedang: !!favorit && kini?.to === favorit.to };
}
