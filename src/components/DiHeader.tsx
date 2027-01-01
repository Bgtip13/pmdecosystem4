// Cari / filter yang di HP disembunyikan di balik ikon header. Di web tetap tampil di halaman.
import { useState, type ReactNode } from "react";
import { Platform } from "react-native";
import { useDaftarAksi } from "./aksiHeader";

export default function DiHeader({ judul, icon = "search", label = "Cari", aktif, bersihkan, children }:
  { judul: string; icon?: string; label?: string; aktif?: boolean; bersihkan?: () => void; children: ReactNode }) {
  const [buka, setBuka] = useState(false);
  const web = Platform.OS === "web";
  const tampil = buka || !!aktif;
  useDaftarAksi(judul, web ? [] : [{ icon, label, aktif: tampil, onPress: () => { if (tampil) bersihkan?.(); setBuka(!tampil); } }]);
  return web || tampil ? <>{children}</> : null;
}
