// Kunci aplikasi menunggu splash selesai sebelum memunculkan dialog sidik jari / wajah.
let selesai = false;
const pendengar = new Set<() => void>();
export function tandaiSplashSelesai() { selesai = true; pendengar.forEach((f) => f()); }
export function saatSplashSelesai(f: () => void) {
  if (selesai) f(); else pendengar.add(f);
  return () => { pendengar.delete(f); };
}
