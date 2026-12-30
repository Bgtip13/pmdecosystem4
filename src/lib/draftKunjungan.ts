// Draft form kunjungan di HP: tetap ada walau aplikasi ditutup; dihapus setelah check-out.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { File, Paths } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { Platform } from "react-native";

const kunci = (id: string) => `draft-kunjungan:${id}`;

export async function bacaDraft(id: string): Promise<any | null> {
  try { return JSON.parse((await AsyncStorage.getItem(kunci(id))) ?? "null"); } catch { return null; }
}
export const simpanDraft = (id: string, data: object) => AsyncStorage.setItem(kunci(id), JSON.stringify(data)).catch(() => {});
export const hapusDraft = (id: string) => AsyncStorage.removeItem(kunci(id)).catch(() => {});

// Salin foto dari cache ke folder dokumen supaya tidak dibersihkan sistem.
export async function awetkanFoto(uri: string): Promise<string> {
  if (Platform.OS === "web") return uri;
  try {
    const tujuan = new File(Paths.document, `kunjungan-${Date.now()}-${Math.floor(Math.random() * 1e6)}.jpg`);
    await new File(uri).copy(tujuan);
    return tujuan.uri;
  } catch { return uri; }
}

export async function kompres(uri: string, lebar: number, maks: number): Promise<string> {
  const kerja = ImageManipulator.manipulate(uri);
  if (lebar > maks) kerja.resize({ width: maks });
  return (await (await kerja.renderAsync()).saveAsync({ compress: 0.65, format: SaveFormat.JPEG })).uri;
}
