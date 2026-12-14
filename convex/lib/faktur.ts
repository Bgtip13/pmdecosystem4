// Kolom FAKTUR (nomor faktur/nota) di tab PIUTANG & ALL_PIUTANG.
// Nama header dikenali tanpa membedakan huruf besar/kecil.
export const HEADER_FAKTUR = [
  "faktur", "no faktur", "no. faktur", "no.faktur", "nofaktur", "nomor faktur",
  "nota", "no nota", "no. nota", "nomor nota", "invoice", "no invoice", "nomor invoice",
];

// Nilai faktur untuk disimpan/ditampilkan: dirapikan spasinya, isi apa adanya.
export const cleanFaktur = (raw: unknown): string | undefined => {
  const t = String(raw ?? "").replace(/\s+/g, " ").trim();
  return t ? t : undefined;
};

// Kunci pembanding: huruf besar, tanpa spasi — "inv/001 " == "INV/001".
export const fakturKey = (raw: unknown): string =>
  String(raw ?? "").toUpperCase().replace(/\s+/g, "");
