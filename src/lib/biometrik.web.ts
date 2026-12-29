// Desktop/browser: Windows Hello, Touch ID, atau sensor laptop lewat WebAuthn.
// Ini kunci LAYAR di perangkat ini; hak akses data tetap ditentukan login di server.
const kunci = (id: string) => `kunci_bio_${id}`;
const acak = () => crypto.getRandomValues(new Uint8Array(32));
const keTeks = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b)));
const keByte = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function cekBiometrik(): Promise<{ bisa: boolean; label: string; alasan?: string }> {
  const label = "Sidik jari / wajah";
  const ada = typeof PublicKeyCredential !== "undefined" && (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable());
  return ada ? { bisa: true, label } : { bisa: false, label, alasan: "Perangkat atau browser ini belum mendukung Windows Hello / Touch ID." };
}
export const bukaPerangkat = async () => false;
export const biometrikAktif = async (id: string) => !!localStorage.getItem(kunci(id));
export async function aktifkanBiometrik(id: string, nama: string) {
  try {
    const c = (await navigator.credentials.create({ publicKey: {
      challenge: acak(), rp: { name: "PMD Ecosystem" },
      user: { id: new TextEncoder().encode(id).slice(0, 64), name: nama, displayName: nama },
      pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required" }, timeout: 60000,
    } })) as PublicKeyCredential | null;
    if (!c) return false;
    localStorage.setItem(kunci(id), keTeks(c.rawId));
    return true;
  } catch { return false; }
}
export async function verifikasiBiometrik(id: string) {
  const s = localStorage.getItem(kunci(id));
  if (!s) return false;
  try {
    return !!(await navigator.credentials.get({ publicKey: {
      challenge: acak(), allowCredentials: [{ type: "public-key", id: keByte(s) }], userVerification: "required", timeout: 60000,
    } }));
  } catch { return false; }
}
export const matikanBiometrik = async (id: string) => localStorage.removeItem(kunci(id));
// sessionStorage hilang saat tab/browser ditutup, tetap ada saat halaman dimuat ulang.
export const sesiTerbuka = () => typeof sessionStorage !== "undefined" && sessionStorage.getItem("pmd_terbuka") === "1";
export const bukaSesi = () => { if (typeof sessionStorage !== "undefined") sessionStorage.setItem("pmd_terbuka", "1"); };
