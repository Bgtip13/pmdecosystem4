// Penyimpanan offline di HP: bekal jadwal, antrean kunjungan, dan salinan foto.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Directory, File, Paths } from "expo-file-system";

export type Antrean = {
  clientId: string; userId: string; toko: string;
  scheduleId?: string; visitId?: string;
  checkinAt: number; checkinLat: number; checkinLng: number;
  checkoutAt?: number; checkoutLat?: number; checkoutLng?: number;
  mock: boolean; hasil?: any; galat?: string;
};

const PAKET = "offline_paket", ANTREAN = "offline_antrean";
const pendengar = new Set<() => void>();
export const dengar = (f: () => void) => { pendengar.add(f); return () => { pendengar.delete(f); }; };
const kabari = () => pendengar.forEach((f) => f());
const baca = async (k: string, kosong: any) => { const s = await AsyncStorage.getItem(k); return s ? JSON.parse(s) : kosong; };

export const bacaPaket = () => baca(PAKET, null);
export async function simpanPaket(p: any) { await AsyncStorage.setItem(PAKET, JSON.stringify(p)); kabari(); }
export async function hapusPaket() { await AsyncStorage.removeItem(PAKET); kabari(); }
export const bacaAntrean = (): Promise<Antrean[]> => baca(ANTREAN, []);

// Semua perubahan antrean diserialkan supaya dua penulisan tidak saling menimpa.
let giliran: Promise<unknown> = Promise.resolve();
function ubah(f: (a: Antrean[]) => Antrean[]) {
  const jalan = giliran.then(async () => { await AsyncStorage.setItem(ANTREAN, JSON.stringify(f(await bacaAntrean()))); kabari(); });
  giliran = jalan.catch(() => {});
  return jalan;
}
export const simpanItem = (i: Antrean) => ubah((a) => [...a.filter((x) => x.clientId !== i.clientId), i]);
export async function hapusItem(i: Antrean) {
  await ubah((a) => a.filter((x) => x.clientId !== i.clientId));
  for (const f of [...(i.hasil?.photoStock ?? []), i.hasil?.photoSelfie]) if (f?.startsWith("file:")) { try { new File(f).delete(); } catch {} }
}

/** Salin foto dari cache kamera ke folder permanen aplikasi. */
export async function simpanFoto(p: { uri?: string }): Promise<string> {
  const folder = new Directory(Paths.document, "offline");
  folder.create({ idempotent: true, intermediates: true });
  const tujuan = new File(folder, `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`);
  await new File(p.uri!).copy(tujuan);
  return tujuan.uri;
}

/** Kirim semua kunjungan yang sudah check-out. Gagal = tetap disimpan beserta sebabnya. */
let sibuk = false;
export async function kirimAntrean(userId: string, unggah: (uri: string) => Promise<string>, kirim: (a: any) => Promise<unknown>) {
  if (sibuk) return;
  sibuk = true;
  try {
    for (const item of await bacaAntrean()) {
      if (item.userId !== userId || !item.checkoutAt || !item.hasil) continue;
      const hasil = { ...item.hasil, photoStock: [...(item.hasil.photoStock ?? [])] };
      const salinan: string[] = [];
      try {
        // Foto yang sudah terunggah disimpan sebagai storageId, jadi tidak diunggah dua kali.
        const naik = async (f: string) => { const id = await unggah(f); salinan.push(f); return id; };
        for (let n = 0; n < hasil.photoStock.length; n++)
          if (hasil.photoStock[n].startsWith("file:")) { hasil.photoStock[n] = await naik(hasil.photoStock[n]); await simpanItem({ ...item, hasil }); }
        if (hasil.photoSelfie?.startsWith("file:")) { hasil.photoSelfie = await naik(hasil.photoSelfie); await simpanItem({ ...item, hasil }); }
        const { userId: _u, toko: _t, galat: _g, hasil: _h, ...isi } = item;
        await kirim({ ...isi, hasil });
        await hapusItem(item);
        for (const f of salinan) { try { new File(f).delete(); } catch {} }
      } catch (e: any) {
        await simpanItem({ ...item, hasil, galat: String(e?.message ?? e).slice(0, 200) });
      }
    }
  } finally { sibuk = false; }
}
