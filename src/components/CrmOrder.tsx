import { useIngat } from "../lib/useIngat";
import { useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import PilihBanyak from "./PilihBanyak";
import { useRef } from "react";
import { hariIniWIB } from "../../convex/lib/orderSupply";
import { parseMessage } from "../../convex/lib/orderEngine";
import { sarankan } from "../../convex/lib/saranBarang";
import { useState } from "react";
import { ScrollView, StyleSheet, TouchableOpacity, View, Platform, useWindowDimensions } from "react-native";
import { useConvex, useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { Text, TextInput } from "./AppText";
import CrmDaftar from "./CrmDaftar";
import CrmRekap from "./CrmRekap";
import LogoBrand from "./LogoBrand";
import AppIcon from "./AppIcon";
import PilihBarang from "./PilihBarang";
import PilihToko from "./PilihToko";
import PilihVarian from "./PilihVarian";
import TombolTanggal, { hariKerja } from "./TombolTanggal";
import { useColors } from "../lib/themeContext";

type Baris = { raw: string; barang: string; qty: string; mix?: boolean; ket?: string };
export const rp = (n: number) => `Rp${Math.round(n).toLocaleString("id-ID")}`;
// Nominal: terpenuhi & belum pakai harga toko; barang tanpa riwayat masuk estimasi terpisah.
export function nominal(items: any[]) {
  const t = { ada: 0, belum: 0, estimasi: 0, qty: 0, terkirim: 0, penuh: 0, tanpa: 0 };
  for (const i of items) {
    const terkirim = Math.min(i.ada, i.qty), sisa = Math.max(i.kurang, 0);
    t.qty += i.qty; t.terkirim += terkirim; if (!sisa) t.penuh++;
    if (i.harga == null) t.tanpa++;
    else if (i.estimasi) t.estimasi += i.qty * i.harga;
    else { t.ada += terkirim * i.harga; t.belum += sisa * i.harga; }
  }
  return t;
}

export function Ringkas({ items }: { items: any[] }) {
  const C: any = useColors();
  const t = nominal(items);
  const persen = t.qty ? (t.terkirim / t.qty) * 100 : 0;
  return <View style={{ gap: 10 }}>
    <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 8 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: C.inkMuted, fontSize: 12 }}>Total order</Text>
        <Text numberOfLines={Platform.OS === "web" ? undefined : 1} adjustsFontSizeToFit style={{ color: C.ink, fontSize: 22, fontWeight: "800" }}>{rp(t.ada + t.belum)}</Text>
      </View>
      <Text style={{ color: C.status.success.fg, fontSize: 18, fontWeight: "800" }}>{persen.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%</Text>
    </View>
    <View style={{ height: 8, borderRadius: 4, backgroundColor: C.border, overflow: "hidden" }}><View style={{ height: 8, width: `${persen}%`, backgroundColor: C.status.success.fg }} /></View>
    <Text style={{ color: C.inkMuted, fontSize: 12 }}>{t.penuh} dari {items.length} produk terpenuhi</Text>
    <Angka isi={[["Terpenuhi", rp(t.ada), C.status.success.fg], ["Belum terpenuhi", rp(t.belum), C.status.danger.fg]]} />
    {t.estimasi > 0 && <Text style={{ color: C.inkMuted, fontSize: 12 }}>Di luar total: estimasi {rp(t.estimasi)} (toko belum pernah beli barangnya).</Text>}
    {t.tanpa > 0 && <Text style={{ color: C.inkMuted, fontSize: 12 }}>{t.tanpa} barang belum punya harga.</Text>}
  </View>;
}

export function Angka({ isi }: { isi: string[][] }) {
  const C: any = useColors();
  return <View style={{ flexDirection: "row", gap: 8 }}>{isi.map(([label, nilai, warna]) => (
    <View key={label} style={{ flex: 1, padding: 10, borderRadius: 12, backgroundColor: C.surfaceTint }}>
      <Text style={{ color: C.inkMuted, fontSize: 11 }}>{label}</Text>
      <Text numberOfLines={Platform.OS === "web" ? undefined : 1} adjustsFontSizeToFit style={{ color: warna ?? C.ink, fontWeight: "800", fontSize: 14 }}>{nilai}</Text>
    </View>
  ))}</View>;
}

// Tanggal pilihan terakhir dipakai lagi untuk input berikutnya (sampai ganti hari / aplikasi ditutup).
let terakhir: { dipilih: string; pada: string } | null = null;
const tanggalAwal = () => (terakhir?.pada === hariIniWIB() ? terakhir.dipilih : hariKerja());

export default function CrmOrder({ gulirKe }: { gulirKe?: (node: any) => void }) {
  const C: any = useColors();
  const convex = useConvex();
  const simpan = useMutation(api.orderCrm.simpan);
  const viewer = useQuery(api.users.viewer) as any;
  const isSuper = viewer?.role === "supervisor";
  const bisaIsi = isSuper || viewer?.role === "telemarketing";
  const [pilihTab, setTab] = useIngat<"ringkas" | "cek" | "pending" | "reminder" | "revisi" | "laporan" | "input">("crm.tab", "cek");
  const tab = pilihTab === "input" && !isSuper ? "cek" : pilihTab;
  const [pesan, setPesan] = useState("");
  const [tanggal, setTanggal] = useState(tanggalAwal);
  const [saranToko, setSaranToko] = useState("");
  const [varian, setVarian] = useState<number | null>(null);
  const [toko, setToko] = useState<{ tokoKey: string; toko: string } | null>(null);
  const [baris, setBaris] = useState<Baris[]>([]);
  const [info, setInfo] = useState("");
  const { width } = useWindowDimensions();
  const lebar = Platform.OS === "web" && width >= 1100;
  const kolom = lebar ? { flex: 1, minWidth: 0, gap: 8 } : { gap: 8 };
  const [kurang, setKurang] = useState<number | "toko" | null>(null);
  const titik = useRef<Record<string, any>>({});
  const arahkan = (k: number | "toko", pesanKurang: string) => { setKurang(k); setInfo(pesanKurang); gulirKe?.(titik.current[k]); };
  const [dobel, setDobel] = useState(false);
  const [sibuk, setSibuk] = useState(false);

  const kamus = useQuery(api.orderCrm.kamus, tab === "input" && baris.length ? {} : "skip");
  const daftarHarga = useQuery(api.orderCrm.harga, tab === "input" && toko && baris.length ? { tokoKey: toko.tokoKey, tanggal, barang: baris.map((b) => (kamus?.katalog.includes(b.barang) ? b.barang : "")) } : "skip");
  const subtotal = (n: number) => (daftarHarga?.[n]?.harga ?? 0) * (Number(baris[n]?.qty.replace(",", ".")) || 0);
  const teks = { color: C.ink };
  const redup = { color: C.inkMuted, fontSize: 12 };
  const kotak = [s.kotak, { borderColor: C.border, backgroundColor: C.surface }];
  const isian = [s.isian, { borderColor: C.border, color: C.ink }];
  const tombol = (label: string, onPress: () => void, aktif = true) => (
    <TouchableOpacity accessibilityRole="button" onPress={onPress} style={[s.tombol, { borderColor: aktif ? C.primary : C.border, backgroundColor: aktif ? C.primary : C.surface }]}>
      <Text style={{ color: aktif ? C.onPrimary : C.inkSoft, fontWeight: "700", fontSize: 13 }}>{label}</Text>
    </TouchableOpacity>
  );
  const jalan = async (fn: () => Promise<void>) => {
    setSibuk(true); setInfo("");
    try { await fn(); } catch (e: any) { setInfo(e.message); }
    setSibuk(false);
  };
  const rapikan = () => jalan(async () => {
    // Pencocokan dikerjakan di HP: server membatasi satu query maksimal 1 detik.
    const k = await convex.query(api.orderCrm.kamus, {});
    const r = parseMessage(pesan).filter((l) => !l.raw.trim().startsWith("#"))
      .map((l) => ({ raw: l.raw, qty: l.qty, barang: sarankan(l.name, k.katalog, k.belajar).barang }));
    setBaris(r.map((l: any) => ({ raw: l.raw, barang: l.barang ?? "", qty: l.qty ? String(l.qty) : "" })));
    setDobel(false);
    const nama = pesan.match(/^\s*order\s+([^:\n]+)/i)?.[1]?.trim();
    if (nama && !toko) setSaranToko(nama);
  });
  const kirim = (paksa: boolean) => jalan(async () => {
    const items = baris.map((b) => ({ barang: b.mix ? b.barang || b.raw || "Barang mix" : b.barang, qty: Number(b.qty.replace(",", ".")), raw: b.raw, mix: !!b.mix, ket: b.mix ? b.ket?.trim() : undefined }));
    const n = items.findIndex((i) => !i.barang || !(i.qty > 0));
    if (!toko) return arahkan("toko", "Pilih toko dulu.");
    if (!items.length) return setInfo("Belum ada barang.");
    if (n >= 0) return arahkan(n, `Baris ${n + 1}: ${!items[n].barang ? "pilih nama barang" : "isi qty"}.`);
    setKurang(null);
    const r = await simpan({ ...toko, tanggal, pesan, paksa, items });
    setDobel(r.duplikat);
    if (r.duplikat) return setInfo("Barang yang sama sudah diorder toko ini pada tanggal itu.");
    setPesan(""); setBaris([]); setToko(null); setSaranToko(""); setInfo("Order tersimpan.");
  });
  const ubah = (n: number, isi: Partial<Baris>) => { setDobel(false); setBaris((a) => a.map((b, i) => (i === n ? { ...b, ...isi } : b))); };
  const kosong = (): Baris => ({ raw: "", barang: "", qty: "" });
  const tambahBaris = () => setBaris((a) => [...a, kosong()]);
  const sisipBaris = (n: number) => setBaris((a) => [...a.slice(0, n + 1), kosong(), ...a.slice(n + 1)]);
  // Semua varian: baris asal yang masih kosong digantikan, selain itu disisipkan di bawahnya.
  const tambahVarian = (n: number, barang: string[], qty: string) => {
    setBaris((a) => [...a.slice(0, a[n].barang ? n + 1 : n), ...barang.map((x) => ({ raw: a[n].raw, barang: x, qty })), ...a.slice(n + 1)]);
    setVarian(null);
  };
  // Draf input tersimpan otomatis di perangkat.
  const [dimuat, setDimuat] = useState(false);
  useEffect(() => {
    AsyncStorage.getItem("crm-draf").then((t) => { const d = t ? JSON.parse(t) : null; if (d) { setPesan(d.pesan ?? ""); setBaris(d.baris ?? []); setToko(d.toko ?? null); } }).catch(() => {}).finally(() => setDimuat(true));
  }, []);
  useEffect(() => { if (dimuat) AsyncStorage.setItem("crm-draf", JSON.stringify({ pesan, baris, toko })).catch(() => {}); }, [dimuat, pesan, baris, toko]);
  const hapusBaris = (n: number) => { setBaris((a) => a.filter((_, i) => i !== n)); setVarian(null); };
  return (
    <View style={[s.wrap, lebar && { maxWidth: 1200 }]}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, borderRadius: 16, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface }} contentContainerStyle={{ flexGrow: 1, gap: 4, padding: 4 }}>
        {([["ringkas", "Ringkasan"], ["cek", "Cek order"], ["reminder", "Pending"], ...(isSuper ? [["revisi", "Revisi"], ["laporan", "Laporan"], ["input", "Input"]] : [])] as const).map(([k, label]) => (
          <TouchableOpacity key={k} accessibilityRole="tab" accessibilityState={{ selected: tab === k }} onPress={() => setTab(k as any)}
            style={{ flexGrow: 1, paddingHorizontal: 16, minHeight: 42, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: tab === k ? C.primary : "transparent" }}>
            <Text style={{ fontSize: 12.5, fontWeight: "800", color: tab === k ? C.onPrimary : C.inkMuted }}>{label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
      {!!info && <Text style={teks}>{info}</Text>}

      {tab === "input" && <View style={[kotak, lebar && { flexDirection: "row", alignItems: "flex-start", gap: 20 }]}>
        <View style={kolom}>
        <View style={[s.wa, { borderColor: C.border }]}>
          <View style={[s.waKepala, { backgroundColor: C.surfaceTint }]}>
            <AppIcon name="whatsapp" size={20} color="#25D366" />
            <View style={{ flex: 1 }}>
              <Text style={[teks, { fontWeight: "800" }]}>Pesan WhatsApp</Text>
              <Text style={redup}>Satu barang per baris, sertakan jumlahnya</Text>
            </View>
            {!!pesan && <TouchableOpacity accessibilityRole="button" accessibilityLabel="Kosongkan pesan" hitSlop={8} onPress={() => setPesan("")} style={s.ikon}>
              <AppIcon name="trash" size={20} color={C.inkMuted} />
            </TouchableOpacity>}
          </View>
          <TextInput multiline value={pesan} onChangeText={setPesan} placeholder={"Tempel chat di sini, contoh:\nOrder Nama Toko:\nBolt ikan 10 pcs\nPasir Top 10L lemon 1 zak"} placeholderTextColor={C.inkFaint} style={[s.pesan, teks, { backgroundColor: C.surface }]} />
        </View>
        {tombol(sibuk ? "Memproses…" : "Rapikan otomatis", () => { if (!sibuk && pesan.trim()) rapikan(); }, !!pesan.trim())}
        <View collapsable={false} ref={(v) => { titik.current.toko = v; }} style={kurang === "toko" && !toko ? { borderWidth: 2, borderRadius: 14, borderColor: C.status.danger.fg } : undefined} />
        <PilihToko value={toko} onPick={(t) => { setDobel(false); setToko(t); }} saran={saranToko} />
        <View style={s.row}><TombolTanggal label="Tanggal order" value={tanggal} onPick={(d) => { setDobel(false); setTanggal(d); terakhir = { dipilih: d, pada: hariIniWIB() }; }} /></View>
        </View>
        <View style={kolom}>
        {lebar && !baris.length && <Text style={redup}>Tempel pesan di kiri lalu klik Rapikan otomatis. Barisnya muncul di sini.</Text>}
        {baris.map((b, n) => <View key={n} collapsable={false} ref={(v) => { titik.current[n] = v; }} style={[s.baris, { borderColor: C.border }, kurang === n && (!b.barang && !b.mix || !b.qty) && { borderWidth: 2, borderColor: C.status.danger.fg, borderRadius: 12, padding: 8 }]}>
          <View style={[s.row, { flexWrap: "nowrap", justifyContent: "space-between" }]}>
            <Text style={[teks, { flex: 1, fontWeight: "700" }]}>{n + 1}. {b.raw || "Baris tambahan"}</Text>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Hapus baris ${n + 1}`} onPress={() => hapusBaris(n)} style={s.ikon}>
              <AppIcon name="trash" size={20} color={C.status.danger.fg} />
            </TouchableOpacity>
          </View>
          {b.mix && <TextInput value={b.ket ?? ""} onChangeText={(ket) => ubah(n, { ket })} placeholder="Keterangan mix, contoh: Pasir Junior 25L" style={isian} />}
          <View style={[s.row, { flexWrap: "nowrap" }]}>
            <LogoBrand nama={b.barang || b.raw} />
            <PilihBarang value={b.barang} raw={b.raw} kamus={kamus} onPick={(barang) => ubah(n, { barang })} />
            <TextInput value={b.qty} onChangeText={(qty) => ubah(n, { qty })} keyboardType="numeric" placeholder="Qty" style={[isian, { width: 68 }]} />
          </View>
          {!!daftarHarga?.[n]?.harga && <Text style={teks}>Harga {rp(daftarHarga[n].harga!)}{daftarHarga[n].estimasi ? " (estimasi)" : ""}, nominal {rp(subtotal(n))}</Text>}
          {!!b.barang && !!kamus && !kamus.katalog.includes(b.barang) && <Text style={{ color: C.status.danger.fg, fontSize: 12 }}>Belum cocok dengan katalog, realisasinya tidak akan terbaca.</Text>}
          <View style={s.row}>
            {tombol("+ Baris di bawah", () => sisipBaris(n), false)}
            {tombol(b.mix ? "✓ Mix" : "Mix", () => ubah(n, { mix: !b.mix }), !!b.mix)}
            {tombol("+ Semua varian", () => setVarian(varian === n ? null : n), varian === n)}
          </View>
          {varian === n && <PilihVarian katalog={kamus?.katalog ?? []} onTambah={(x, q) => tambahVarian(n, x, q)} onTutup={() => setVarian(null)} />}
        </View>)}
        {tombol("+ Tambah baris", tambahBaris, false)}
        <PilihBanyak katalog={kamus?.katalog} onPilih={(x) => { setDobel(false); setBaris((a) => [...a, ...x.map((barang) => ({ raw: "", barang, qty: "" }))]); }} />
        {baris.length > 1 && tombol("Urutkan A–Z", () => { setVarian(null); setKurang(null); setBaris((a) => [...a].sort((x, y) => (x.barang || x.raw).localeCompare(y.barang || y.raw))); }, false)}
        {(!!pesan || baris.length > 0) && tombol("Hapus draf", () => { setPesan(""); setBaris([]); setToko(null); setSaranToko(""); setInfo(""); }, false)}
        {baris.length > 0 && <>
          {!toko && <Text style={redup}>Pilih toko untuk melihat harga.</Text>}
          {!!daftarHarga && <Text style={[teks, s.judul]}>Total order {rp(baris.reduce((t, _, n) => t + subtotal(n), 0))}</Text>}
          {tombol(dobel ? "Tetap simpan" : "Simpan order", () => { if (!sibuk) kirim(dobel); })}
        </>}
        </View>
      </View>}

      {(tab === "cek" || tab === "reminder" || tab === "revisi") ? <CrmDaftar key={tab} mode={tab} bisaIsi={bisaIsi} isSuper={isSuper} gulirKe={gulirKe} />
        : tab !== "input" && <CrmRekap key={tab} tab={tab} bisaIsi={bisaIsi} isSuper={isSuper} />}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: 12, width: "100%", maxWidth: 760, alignSelf: "center" },
  row: { flexDirection: "row", gap: 8, flexWrap: "wrap", alignItems: "center" },
  kotak: { borderWidth: 1, borderRadius: 18, padding: 14, gap: 10 },
  baris: { borderTopWidth: 1, paddingTop: 8, gap: 6 },
  isian: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, minHeight: 48 },
  wa: { borderWidth: 1, borderRadius: 16, overflow: "hidden" },
  waKepala: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 10 },
  pesan: { minHeight: 160, padding: 14, fontSize: 15, lineHeight: 22, textAlignVertical: "top" },
  ikon: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  tombol: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, minHeight: 44, justifyContent: "center", alignItems: "center" },
  judul: { fontWeight: "700", fontSize: 16 },
});
