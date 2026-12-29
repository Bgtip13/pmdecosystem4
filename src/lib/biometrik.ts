// HP/APK: sidik jari atau wajah lewat sistem Android/iOS.
import * as SecureStore from "expo-secure-store";

// Dimuat aman: APK lama yang belum punya modul ini tidak ikut crash saat menerima OTA.
let LA: any = null;
try { LA = require("expo-local-authentication"); } catch {}

const kunci = (id: string) => `kunci_bio_${id}`;

export async function cekBiometrik(): Promise<{ bisa: boolean; label: string; alasan?: string }> {
  const label = "Sidik jari / wajah";
  if (!LA) return { bisa: false, label, alasan: "Perlu memasang APK versi terbaru." };
  if (!(await LA.hasHardwareAsync())) return { bisa: false, label, alasan: "HP ini tidak punya sensor biometrik." };
  if (!(await LA.isEnrolledAsync())) return { bisa: false, label, alasan: "Daftarkan sidik jari atau wajah di Pengaturan HP dulu." };
  const jenis: number[] = await LA.supportedAuthenticationTypesAsync();
  const nama = [jenis.includes(1) ? "sidik jari" : "", jenis.includes(2) ? "wajah" : ""].filter(Boolean).join(" / ");
  return { bisa: true, label: nama ? nama[0].toUpperCase() + nama.slice(1) : label };
}
const minta = async () => !!(await LA?.authenticateAsync({ promptMessage: "Buka PMD Ecosystem", cancelLabel: "Batal", biometricsSecurityLevel: "weak" }))?.success;

/** Tanpa sinyal: sidik jari/wajah, atau PIN/pola HP. */
export async function bukaPerangkat() {
  return !!(await LA?.authenticateAsync({ promptMessage: "Buka PMD Ecosystem", cancelLabel: "Batal" }))?.success;
}
export const biometrikAktif = async (id: string) => !!LA && (await SecureStore.getItemAsync(kunci(id))) === "1";
export async function aktifkanBiometrik(id: string, _nama: string) {
  if (!(await minta())) return false;
  await SecureStore.setItemAsync(kunci(id), "1");
  return true;
}
export const verifikasiBiometrik = async (_id: string) => minta();
export const matikanBiometrik = (id: string) => SecureStore.deleteItemAsync(kunci(id));
// Selama proses aplikasi hidup dianggap terbuka; ditutup / end task = terkunci lagi.
let terbuka = false;
export const sesiTerbuka = () => terbuka;
export const bukaSesi = () => { terbuka = true; };
