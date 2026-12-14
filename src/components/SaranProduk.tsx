import { useState } from "react";
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useColors, useStyles } from "../lib/themeContext";
import type { Colors } from "../lib/colors";

// Saran produk untuk ditawarkan sales saat kunjungan.
// Hanya PANDUAN: tidak ada isian, tidak disimpan. Isi = produk yang diambil toko pada 3 bulan sebelum
// bulan berjalan tetapi BELUM diambil bulan ini (sumber sama dengan menu Produk per toko).
// Alur: chip brand → popup pilihan kategori → rincian produk.
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const fmtQty = (n: number) => Math.round(n).toLocaleString("id-ID");

export default function SaranProduk({ storeId }: { storeId: any }) {
  const C = useColors();
  const s = useStyles(createS);
  const data = useQuery(api.produk.saranProduk, storeId ? { storeId } : "skip") as any;
  const [brand, setBrand] = useState<any | null>(null);
  const [kategori, setKategori] = useState<any | null>(null);

  const close = () => { setBrand(null); setKategori(null); };
  const back = () => { if (kategori) setKategori(null); else close(); };

  const bln = (k: string) => `${BULAN[Number(k.slice(5)) - 1]} ${k.slice(2, 4)}`;
  const periode = data?.bulanLalu?.length
    ? `${bln(data.bulanLalu[data.bulanLalu.length - 1])} – ${bln(data.bulanLalu[0])}`
    : "";
  const bulanIni = data?.bulanIni ? BULAN[Number(data.bulanIni.slice(5)) - 1] : "ini";

  return (
    <View>
      <Text style={s.sub}>
        Produk yang diambil toko pada 3 bulan terakhir{periode ? ` (${periode})` : ""} tetapi belum diambil bulan {bulanIni}. Hanya panduan — tidak perlu diisi.
      </Text>

      {data === undefined ? (
        <Text style={s.muted}>Memuat saran produk…</Text>
      ) : !data || !data.pernahAmbil ? (
        <Text style={s.muted}>Belum ada data pengambilan produk toko ini dalam 3 bulan terakhir.</Text>
      ) : data.brands.length === 0 ? (
        <Text style={s.muted}>Semua produk yang pernah diambil dalam 3 bulan terakhir sudah diambil bulan {bulanIni}. 👍</Text>
      ) : (
        <View style={s.chips}>
          {data.brands.map((b: any) => (
            <TouchableOpacity key={b.brand} style={s.brandChip} activeOpacity={0.8} onPress={() => { setBrand(b); setKategori(null); }}>
              <Text style={s.brandName} numberOfLines={1}>{b.brand}</Text>
              <Text style={s.brandMeta}>{b.kategori.reduce((n: number, k: any) => n + k.items.length, 0)} produk</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      <Modal visible={!!brand} transparent animationType="fade" onRequestClose={back}>
        <TouchableOpacity style={s.backdrop} activeOpacity={1} onPress={close}>
          <TouchableOpacity style={s.sheet} activeOpacity={1} onPress={() => {}}>
            <View style={s.sheetHead}>
              <TouchableOpacity onPress={back} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <Text style={s.backBtn}>‹</Text>
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <Text style={s.sheetTitle} numberOfLines={1}>{kategori ? kategori.kategori : brand?.brand}</Text>
                <Text style={s.sheetSub} numberOfLines={1}>
                  {kategori ? `${brand?.brand} • belum diambil bulan ${bulanIni}` : "Pilih kategori"}
                </Text>
              </View>
              <TouchableOpacity onPress={close} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <Text style={s.closeBtn}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 420 }} contentContainerStyle={{ paddingBottom: 6 }}>
              {!kategori
                ? brand?.kategori.map((k: any) => (
                    <TouchableOpacity key={k.kategori} style={s.row} activeOpacity={0.7} onPress={() => setKategori(k)}>
                      <View style={{ flex: 1 }}>
                        <Text style={s.rowTitle}>{k.kategori}</Text>
                        <Text style={s.rowMeta}>{k.items.length} produk belum diambil bulan {bulanIni}</Text>
                      </View>
                      <Text style={s.chev}>›</Text>
                    </TouchableOpacity>
                  ))
                : kategori.items.map((it: any) => (
                    <View key={it.barang} style={s.row}>
                      <Text style={[s.rowTitle, { flex: 1 }]}>{it.barang}</Text>
                      <View style={{ alignItems: "flex-end" }}>
                        <Text style={s.qty}>{fmtQty(it.qty)} pcs</Text>
                        <Text style={s.rowMeta}>terakhir {bln(it.terakhir)}</Text>
                      </View>
                    </View>
                  ))}
            </ScrollView>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const createS = (C: Colors) => StyleSheet.create({
  sub: { fontSize: 12, color: C.inkMuted, lineHeight: 17, marginBottom: 10 },
  muted: { fontSize: 13, color: C.inkMuted, fontStyle: "italic" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  brandChip: {
    borderWidth: 1, borderColor: C.status.neutral.border, backgroundColor: C.surfaceAlt2,
    borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, maxWidth: "100%",
  },
  brandName: { fontSize: 13.5, fontWeight: "800", color: C.ink0 },
  brandMeta: { fontSize: 11, color: C.inkMuted, marginTop: 1 },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  sheet: { backgroundColor: C.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16, paddingBottom: 28 },
  sheetHead: { flexDirection: "row", alignItems: "center", gap: 10, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: C.divider },
  backBtn: { fontSize: 30, color: C.primary, fontWeight: "700", marginTop: -4, width: 20 },
  closeBtn: { fontSize: 18, color: C.inkMuted, fontWeight: "700" },
  sheetTitle: { fontSize: 16, fontWeight: "800", color: C.ink0 },
  sheetSub: { fontSize: 12, color: C.inkMuted, marginTop: 1 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.divider },
  rowTitle: { fontSize: 14, fontWeight: "700", color: C.ink0 },
  rowMeta: { fontSize: 11.5, color: C.inkMuted, marginTop: 2 },
  qty: { fontSize: 13, fontWeight: "800", color: C.ink0 },
  chev: { fontSize: 22, color: C.inkFaint },
});
