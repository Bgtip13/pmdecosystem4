// Cari brand di dalam nama barang; nama terpanjang menang ("cat choize" sebelum "cat").
export function kunciBrand(nama: string, ada: Record<string, unknown>): string | null {
  const kata = nama.toLowerCase().split(/\s+/).map((k) => k.replace(/[^a-z0-9]/g, "")).filter(Boolean);
  for (let i = 0; i < kata.length; i++)
    for (let n = 3; n >= 1; n--) {
      const k = kata.slice(i, i + n).join("");
      if (Object.prototype.hasOwnProperty.call(ada, k)) return k;
    }
  return null;
}
