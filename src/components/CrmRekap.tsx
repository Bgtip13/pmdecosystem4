import PilihVarian from "./PilihVarian";
import PilihBanyak from "./PilihBanyak";
// Tab Cek toko, Pending, dan Laporan. Hemat I/O: penjualan hanya dibaca untuk toko yang dibuka.
import { tgl } from "../../convex/lib/tgl";
import { useEffect, useState } from "react";
import { TouchableOpacity, View, ScrollView } from "react-native";
import { useConvex, useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { ALASAN, geserHari } from "../../convex/lib/orderSupply";
import { useColors } from "../lib/themeContext";
import { Text, TextInput } from "./AppText";
import AppIcon from "./AppIcon";
import LogoBrand from "./LogoBrand";
import PilihBarang from "./PilihBarang";
import TombolTanggal, { hariKerja } from "./TombolTanggal";
import SearchBar from "./SearchBar";
import { Angka, Ringkas, nominal, rp } from "./CrmOrder";

type Mode = "toko" | "barang" | "alasan" | "reminder";
const jumlah = (a: any[]) => a.reduce((t, i) => t + Math.max(i.kurang, 0), 0);
const nilai = (a: any[]) => {
  const t = a.reduce((s, i) => { s[i.estimasi ? 1 : 0] += Math.max(i.kurang, 0) * (i.harga ?? 0); return s; }, [0, 0]);
  return rp(t[0]) + (t[1] ? ` + estimasi ${rp(t[1])}` : "");
};

export default function CrmRekap({ tab, bisaIsi, isSuper }: { tab: "ringkas" | "cek" | "pending" | "harian" | "laporan"; bisaIsi: boolean; isSuper: boolean }) {
  const C: any = useColors();
  const convex = useConvex();
  const daftar = useQuery(api.orderCrm.daftarToko, tab === "cek" ? {} : "skip");
  const [dari, setDari] = useState(() => (tab === "harian" ? hariKerja() : geserHari(hariKerja(), -6)));
  const [sampai, setSampai] = useState(hariKerja);
  const [orders, setOrders] = useState<any[] | null>(null);
  const [info, setInfo] = useState("");
  const muat = async () => {
    setInfo("Memuat…");
    try { setOrders(await convex.query(api.orderCrm.rekap, { dari, sampai })); setInfo(""); } catch (e: any) { setInfo(e.message); }
  };
  const [cari, setCari] = useState("");
  const [area, setArea] = useState("");
  const [mode, setMode] = useState<Mode>("toko");
  const [dibuka, setDibuka] = useState("");

  const kartu = { borderWidth: 1, borderColor: C.border, backgroundColor: C.surface, borderRadius: 18, padding: 14, gap: 8 };
  const tebal = { color: C.ink, fontWeight: "700" as const };
  const redup = { color: C.inkMuted, fontSize: 12 };
  const pil = (label: string, on: boolean, tekan: () => void) => (
    <TouchableOpacity key={label} onPress={tekan} style={{ borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9, borderColor: on ? C.primary : C.border, backgroundColor: on ? C.primary : C.surface }}>
      <Text style={{ color: on ? C.onPrimary : C.inkSoft, fontWeight: "700", fontSize: 13 }}>{label}</Text>
    </TouchableOpacity>
  );
  const batang = (v: number, maks: number) => <View style={{ height: 5, borderRadius: 3, backgroundColor: C.surfaceTint }}>
    <View style={{ height: 5, borderRadius: 3, width: `${maks ? (v / maks) * 100 : 0}%`, backgroundColor: C.primary }} />
  </View>;
  const baris = { flexDirection: "row" as const, flexWrap: "wrap" as const, gap: 8 };
  const q = cari.trim().toLowerCase();
  // Ringkasan dan Harian langsung dimuat saat tabnya dibuka (sekali baca).
  useEffect(() => { if (tab === "ringkas" || tab === "harian") muat(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const basi = useQuery(api.orderCrm.perluSinkron, {});
  const peringatan = basi ? <View style={{ padding: 10, borderRadius: 12, borderWidth: 1, borderColor: C.status.danger.fg }}>
    <Text style={{ color: C.status.danger.fg, fontSize: 12, fontWeight: "700" }}>Perlu sinkron: penjualan sesudah {basi} belum masuk. Cek dulu sebelum mengisi alasan (supervisor: Sinkronisasi Data → Produk per Toko).</Text>
  </View> : null;
  // Perbarui di layar saja, tanpa membaca ulang seluruh periode.
  const tandai = (id: string, n: number, alasan: string, catatan = "") => setOrders((a) => a && a.map((o) => (o.id !== id ? o : { ...o, items: o.items.map((i: any) => (i.n === n ? { ...i, alasan, catatan: alasan === "Lainnya" ? catatan : "" } : i)) })));
  const diArea: any[] = (orders ?? []).filter((o) => !area || o.area === area);
  const items = diArea.flatMap((o) => o.items.map((i: any) => ({ ...i, order: o, toko: o.toko })));
  const kurang = items.filter((i) => i.kurang > 0);
  const tambahan = items.filter((i: any) => i.tambahan);
  const kelompok = (a: typeof items, kunci: (i: (typeof items)[number]) => string) => {
    const g = new Map<string, typeof items>();
    for (const i of a) g.set(kunci(i), [...(g.get(kunci(i)) ?? []), i]);
    return [...g.entries()];
  };
  const filterArea = <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>{["", "SOLO", "DIY", "SEMARANG"].map((a) => pil(a || "Semua Area", area === a, () => setArea(a)))}</ScrollView>;

  if (tab === "cek") {
    const toko = (daftar ?? []).filter((t) => (!area || t.area === area) && t.toko.toLowerCase().includes(q));
    return <View style={{ gap: 10 }}>
      {peringatan}
      <SearchBar value={cari} onChangeText={setCari} placeholder="Cari toko" />
      {filterArea}
      {!daftar ? <Text style={redup}>Memuat…</Text> : !toko.length && <Text style={redup}>Tidak ada order 31 hari terakhir.</Text>}
      {toko.slice(0, 50).map((t) => <View key={t.tokoKey} style={kartu}>
        <TouchableOpacity onPress={() => setDibuka(dibuka === t.tokoKey ? "" : t.tokoKey)}>
          <Text style={tebal}>{dibuka === t.tokoKey ? "▾" : "▸"} {t.toko}</Text>
          <Text style={redup}>{t.area} · {t.order} order · terakhir {tgl(t.terakhir)}</Text>
        </TouchableOpacity>
        {dibuka === t.tokoKey && <Toko tokoKey={t.tokoKey} bisaIsi={bisaIsi} isSuper={isSuper} />}
      </View>)}
    </View>;
  }

  const periode = <View style={{ gap: 8 }}>
    {peringatan}
    <View style={baris}>
      <TombolTanggal label="Dari" value={dari} onPick={(d) => { setDari(d); if (d > sampai) setSampai(d); setOrders(null); }} />
      <TombolTanggal label="Sampai" value={sampai} onPick={(d) => { setSampai(d); if (d < dari) setDari(d); setOrders(null); }} />
    </View>
    <TouchableOpacity accessibilityRole="button" onPress={muat} style={{ minHeight: 46, borderRadius: 14, backgroundColor: C.primary, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ color: C.onPrimary, fontWeight: "800" }}>Tampilkan</Text>
    </TouchableOpacity>
    {!!info && <Text style={redup}>{info}</Text>}
  </View>;
  if (!orders) return <View style={{ gap: 10 }}>{periode}<Text style={redup}>Pilih periode (maks. 31 hari), lalu ketuk Tampilkan.</Text></View>;

  if (tab === "harian") {
    return <View style={{ gap: 10 }}>
      {periode}
      {filterArea}
      <SearchBar value={cari} onChangeText={setCari} placeholder="Cari toko atau barang" />
      {!diArea.length && <Text style={redup}>Tidak ada order pada periode ini.</Text>}
      {diArea.filter((o) => `${o.toko} ${o.items.map((i: any) => i.barang).join(" ")}`.toLowerCase().includes(q)).map((o) => <View key={o.id} style={kartu}>
        <TouchableOpacity onPress={() => setDibuka(dibuka === o.id ? "" : o.id)}>
          <Text style={tebal}>{dibuka === o.id ? "▾" : "▸"} {o.toko}</Text>
          <Text style={redup}>{tgl(o.tanggal)} · {o.items.length} barang</Text>
        </TouchableOpacity>
        <Ringkas items={o.items} />
        {dibuka === o.id && o.items.map((i: any) => <Rincian key={i.n} i={{ ...i, order: o, toko: o.toko }} bisaIsi={bisaIsi} selesai={tandai} />)}
      </View>)}
    </View>;
  }

  if (tab === "laporan" || tab === "ringkas") {
    const teratas = kelompok(kurang, (i) => i.toko).map(([t, a]) => ({ t, v: a.reduce((s, i) => s + i.kurang * (i.harga ?? 0), 0) })).sort((a, b) => b.v - a.v).slice(0, 10);
    const alasan = kelompok(kurang, (i) => i.alasan || "Belum ada alasan").sort((a, b) => jumlah(b[1]) - jumlah(a[1]));
    return <View style={{ gap: 10 }}>
      {periode}
      {filterArea}
      {!diArea.length
        ? <View style={[kartu, { alignItems: "center", paddingVertical: 28 }]}><Text style={tebal}>Belum ada order</Text><Text style={redup}>Ubah tanggal atau area, lalu ketuk Tampilkan.</Text></View>
        : <View style={kartu}><Text style={redup}>{diArea.length} order dari {new Set(diArea.map((o) => o.toko)).size} toko</Text><Ringkas items={items} /></View>}
      <Text style={{ color: C.ink, fontWeight: "700" }}>Tambahan (di luar order): {tambahan.reduce((t: number, i: any) => t + i.qty, 0)} qty • Rp {Math.round(tambahan.reduce((t: number, i: any) => t + i.qty * (i.harga ?? 0), 0)).toLocaleString("id-ID")}</Text>
      {tab === "ringkas" && teratas.length > 0 && <View style={kartu}>
        <Text style={tebal}>Toko paling banyak belum terpenuhi</Text>
        {teratas.map((x, n) => <View key={x.t} style={{ gap: 4, paddingVertical: 4 }}>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Text style={[redup, { width: 20 }]}>{n + 1}</Text>
            <Text style={{ color: C.ink, flex: 1 }}>{x.t}</Text>
            <Text style={[tebal, { fontVariant: ["tabular-nums"] }]}>{rp(x.v)}</Text>
          </View>
          {batang(x.v, teratas[0].v)}
        </View>)}
      </View>}
      {alasan.length > 0 && <View style={kartu}>
        <Text style={tebal}>Alasan belum terpenuhi</Text>
        {alasan.map(([a, x]) => <View key={a} style={{ gap: 4, paddingVertical: 4 }}>
          <View style={{ flexDirection: "row", gap: 8 }}><Text style={{ color: C.ink, flex: 1 }}>{a}</Text><Text style={tebal}>{jumlah(x)} qty</Text></View>
          {batang(jumlah(x), jumlah(alasan[0][1]))}
          <Text style={redup}>{nilai(x)}</Text>
        </View>)}
      </View>}
    </View>;
  }

  const cocok = kurang.filter((i) => `${i.toko} ${i.barang}`.toLowerCase().includes(q) && (mode !== "reminder" || i.alasan.startsWith("Stok")));
  const grup = kelompok(cocok, (i) => (mode === "barang" || mode === "reminder" ? i.barang : mode === "toko" ? i.toko : i.alasan || "Belum ada alasan")).sort((a, b) => jumlah(b[1]) - jumlah(a[1]));
  const n = nominal(cocok);
  return <View style={{ gap: 10 }}>
    {periode}
    <View style={kartu}><Text style={redup}>Nominal belum terpenuhi</Text><Text style={[tebal, { fontSize: 20 }]}>{nilai(cocok)}</Text><Text style={redup}>{cocok.length} barang · {jumlah(cocok)} qty{n.tanpa ? ` · ${n.tanpa} tanpa harga` : ""}</Text></View>
    <SearchBar value={cari} onChangeText={setCari} placeholder="Cari toko atau barang" />
    <View style={baris}>{(["toko", "barang", "alasan", "reminder"] as Mode[]).map((m) => pil(m === "reminder" ? "Reminder stok" : `Per ${m}`, mode === m, () => { setMode(m); setDibuka(""); }))}</View>
    {filterArea}
    {grup.slice(0, dibuka ? grup.length : 50).map(([nama, a]) => <View key={nama} style={kartu}>
      <TouchableOpacity onPress={() => setDibuka(dibuka === nama ? "" : nama)}>
        <Text style={tebal}>{dibuka === nama ? "▾" : "▸"} {nama}</Text>
        <Text style={redup}>{a.length} barang · sisa {jumlah(a)} · {nilai(a)}</Text>
      </TouchableOpacity>
      {dibuka === nama && a.map((i) => <Rincian key={`${i.order.id}#${i.n}`} i={i} bisaIsi={bisaIsi} selesai={tandai} />)}
    </View>)}
  </View>;
}

function Toko({ tokoKey, bisaIsi, isSuper }: { tokoKey: string; bisaIsi: boolean; isSuper: boolean }) {
  const C: any = useColors();
  const orders = useQuery(api.orderCrm.orderToko, { tokoKey });
  const isi = useMutation(api.orderCrm.isiAlasan);
  const hapus = useMutation(api.orderCrm.hapus);
  const [yakin, setYakin] = useState("");
  const [galat, setGalat] = useState("");
  const [edit, setEdit] = useState("");
  if (!orders) return <Text style={{ color: C.inkMuted }}>Menghitung realisasi…</Text>;
  return <>{orders.map((o) => {
    const belum = o.items.filter((i: any) => i.kurang > 0 && !i.alasan).map((i: any) => i.n);
    if (edit === o.id) return <EditOrder key={o.id} order={o} selesai={() => setEdit("")} />;
    return <View key={o.id} style={{ gap: 8 }}>
      <Text style={{ color: C.ink, fontWeight: "700" }}>Order {tgl(o.tanggal)}{o.lewat ? "" : " · menunggu sinkron"}</Text>
      <Ringkas items={o.items} />
      {bisaIsi && o.lewat && belum.length > 1 && <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        <Text style={{ color: C.inkMuted, fontSize: 12, width: "100%" }}>Isi alasan untuk {belum.length} barang yang belum:</Text>
        {ALASAN.filter((a) => a !== "Lainnya").map((a) => <Text key={a} onPress={() => isi({ id: o.id, ns: belum, alasan: a }).catch((e) => setGalat(e.message))} style={{ fontSize: 12, borderWidth: 1, borderColor: C.primary, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 7, color: C.primary }}>{a}</Text>)}
      </View>}
      {o.items.map((i: any) => <Rincian key={i.n} i={{ ...i, order: o, toko: o.toko }} bisaIsi={bisaIsi} />)}
      {isSuper && <View style={{ flexDirection: "row", gap: 8 }}>
        <TouchableOpacity accessibilityRole="button" onPress={() => { setYakin(""); setEdit(o.id); }} style={{ flex: 1, flexDirection: "row", gap: 6, minHeight: 44, alignItems: "center", justifyContent: "center", borderWidth: 1, borderRadius: 12, borderColor: C.primary }}>
          <AppIcon name="edit" size={16} color={C.primary} />
          <Text style={{ color: C.primary, fontWeight: "700", fontSize: 13 }}>Edit order</Text>
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" onPress={() => (yakin === o.id ? hapus({ id: o.id }).catch((e) => setGalat(e.message)) : setYakin(o.id))} style={{ flex: 1, flexDirection: "row", gap: 6, minHeight: 44, alignItems: "center", justifyContent: "center", borderWidth: 1, borderRadius: 12, borderColor: C.status.danger.fg }}>
          <AppIcon name="trash" size={16} color={C.status.danger.fg} />
          <Text style={{ color: C.status.danger.fg, fontWeight: "700", fontSize: 13 }}>{yakin === o.id ? "Ketuk lagi" : "Hapus order"}</Text>
        </TouchableOpacity>
      </View>}
    </View>;
  })}{!!galat && <Text style={{ color: C.status.danger.fg }}>{galat}</Text>}</>;
}

type Baris = { k: number; barang: string; qty: string; ket?: string; mix?: boolean; asal?: number; raw?: string; ada?: number; namaAsal?: string };

export function EditOrder({ order, selesai, saran = [], terbatas = false }: { order: any; selesai: () => void; saran?: { barang: string; qty: number }[]; terbatas?: boolean }) {
  const C: any = useColors();
  const ubah = useMutation(api.orderCrm.ubah);
  const kamus = useQuery(api.orderCrm.kamus, {});
  const [tanggal, setTanggal] = useState<string>(order.tanggal);
  const [baris, setBaris] = useState<Baris[]>(() => order.items.map((i: any, asal: number) => ({ i, asal })).filter((x: any) => !x.i.tambahan).map(({ i, asal }: any, k: number) => ({ k, asal, raw: i.raw, ada: i.ada ?? 0, namaAsal: i.barang, ket: i.ket as string | undefined, mix: !!i.mix, barang: i.barang, qty: String(i.qty).replace(".", ",") })));
  const [galat, setGalat] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const atur = (k: number, isi: { barang?: string; qty?: string; ket?: string }) => setBaris((a) => a.map((b) => (b.k === k ? { ...b, ...isi } : b)));
  const [varian, setVarian] = useState(false);
  const angka = (q: string) => Number(q.replace(",", ".")) || 0;
  const teksQty = (n: number) => String(Math.round(n * 1000) / 1000).replace(".", ",");
  // Pakai barang tambahan: yang sudah terpenuhi tetap, sisanya pindah ke barang yang benar.
  const pakai = (b: Baris, s: { barang: string; qty: number }) => setBaris((a) => {
    const terpenuhi = b.barang === b.namaAsal ? b.ada ?? 0 : 0;
    const sisa = angka(b.qty) - terpenuhi;
    const pindah = Math.min(sisa, s.qty);
    if (pindah <= 0) return a;
    const tinggal = angka(b.qty) - pindah;
    if (tinggal <= 0) return a.map((x) => (x.k === b.k ? { ...x, barang: s.barang } : x));
    const k = Math.max(...a.map((x) => x.k)) + 1;
    return a.flatMap((x) => (x.k === b.k ? [{ ...x, qty: teksQty(tinggal) }, { k, barang: s.barang, qty: teksQty(pindah), raw: b.raw }] : [x]));
  });
  const simpan = async () => {
    const items = baris.map((b) => ({ barang: b.barang, qty: Number(b.qty.replace(",", ".")), ket: b.ket, asal: b.asal, raw: b.raw }));
    if (!items.length || items.some((i) => !i.barang || !(i.qty > 0))) return setGalat("Lengkapi barang dan qty di setiap baris.");
    setSibuk(true); setGalat("");
    try { await ubah({ id: order.id, tanggal, items }); selesai(); } catch (e: any) { setGalat(e.message); setSibuk(false); }
  };
  const tombol = (label: string, tekan: () => void, utama = false) => (
    <TouchableOpacity accessibilityRole="button" disabled={sibuk} onPress={tekan} style={{ flex: 1, minHeight: 46, borderRadius: 12, borderWidth: 1, borderColor: utama ? C.primary : C.border, backgroundColor: utama ? C.primary : C.surface, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ color: utama ? C.onPrimary : C.inkSoft, fontWeight: "700" }}>{label}</Text>
    </TouchableOpacity>
  );
  return <View style={{ gap: 8, borderTopWidth: 1, borderTopColor: C.border, paddingTop: 10 }}>
    <Text style={{ color: C.ink, fontWeight: "800" }}>Edit order {tgl(order.tanggal)}</Text>
    {!terbatas && <View style={{ flexDirection: "row" }}><TombolTanggal label="Tanggal order" value={tanggal} onPick={setTanggal} /></View>}
    {baris.map((b) => <View key={b.k} style={{ gap: 6, borderBottomWidth: 1, borderBottomColor: C.border, paddingBottom: 8 }}>
      {!!b.raw && <Text style={{ color: C.ink, fontSize: 13, backgroundColor: C.primaryTint, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 5 }}>Tulisan asli: {b.raw}</Text>}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <PilihBarang value={b.barang} raw="" saranAwal={saran.map((x) => x.barang)} kamus={kamus} onPick={(barang) => atur(b.k, { barang })} />
      <TextInput value={b.qty} onChangeText={(qty) => atur(b.k, { qty })} keyboardType="numeric" placeholder="Qty" accessibilityLabel="Qty" style={{ width: 60, minHeight: 48, borderWidth: 1, borderColor: C.border, borderRadius: 12, paddingHorizontal: 10, color: C.ink }} />
      {(!terbatas || b.asal === undefined) && <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Hapus ${b.barang || "baris"}`} onPress={() => setBaris((a) => a.filter((x) => x.k !== b.k))} style={{ width: 40, height: 44, alignItems: "center", justifyContent: "center" }}>
        <AppIcon name="trash" size={20} color={C.status.danger.fg} />
      </TouchableOpacity>}
      </View>
      {b.asal !== undefined && angka(b.qty) > (b.barang === b.namaAsal ? b.ada ?? 0 : 0) && saran.filter((s) => !baris.some((x) => x.barang === s.barang)).map((s) => (
        <TouchableOpacity key={s.barang} accessibilityRole="button" onPress={() => pakai(b, s)} style={{ borderWidth: 1, borderColor: C.primary, borderRadius: 10, padding: 8 }}>
          <Text style={{ color: C.primary, fontSize: 12, fontWeight: "700" }}>Ganti sisa ke: {s.barang} (terjual {s.qty})</Text>
        </TouchableOpacity>
      ))}
    </View>)}
    {baris.filter((b) => b.mix).map((b) => <TextInput key={`ket${b.k}`} value={b.ket ?? ""} onChangeText={(ket) => atur(b.k, { ket })} placeholder={`Keterangan mix: ${b.barang}`} style={{ borderWidth: 1, borderColor: C.border, borderRadius: 12, padding: 10, color: C.ink }} />)}
    <PilihBanyak katalog={kamus?.katalog} onPilih={(x) => setBaris((a) => { const m = Math.max(-1, ...a.map((y) => y.k)); return [...a, ...x.map((barang, n) => ({ k: m + 1 + n, barang, qty: "" }))]; })} />
    <View style={{ flexDirection: "row" }}>{tombol(varian ? "Tutup varian" : "+ Tambah varian", () => setVarian(!varian))}</View>
    {varian && <PilihVarian katalog={kamus?.katalog ?? []} onTutup={() => setVarian(false)} onTambah={(x, qty) => { setBaris((a) => { const m = Math.max(-1, ...a.map((y) => y.k)); return [...a, ...x.map((barang, n) => ({ k: m + 1 + n, barang, qty }))]; }); setVarian(false); }} />}
    <View style={{ flexDirection: "row", gap: 8 }}>{tombol("Urutkan A–Z", () => setBaris((a) => [...a].sort((x, y) => x.barang.localeCompare(y.barang))))}{tombol("+ Tambah barang", () => setBaris((a) => [...a, { k: Math.max(-1, ...a.map((x) => x.k)) + 1, barang: "", qty: "" }]))}</View>
    {!!galat && <Text style={{ color: C.status.danger.fg, fontSize: 12 }}>{galat}</Text>}
    <View style={{ flexDirection: "row", gap: 8 }}>
      {tombol("Batal", selesai)}
      {tombol(sibuk ? "Menyimpan…" : "Simpan perubahan", simpan, true)}
    </View>
  </View>;
}

function Rincian({ i, bisaIsi, selesai }: { i: any; bisaIsi: boolean; selesai?: (id: string, n: number, alasan: string, catatan?: string) => void }) {
  const C: any = useColors();
  const isi = useMutation(api.orderCrm.isiAlasan);
  const [tulis, setTulis] = useState<string | null>(null);
  const [galat, setGalat] = useState("");
  const simpan = (alasan: string, catatan?: string) =>
    isi({ id: i.order.id, ns: [i.n], alasan, catatan }).then(() => { setTulis(null); setGalat(""); selesai?.(i.order.id, i.n, alasan, catatan); }).catch((e) => setGalat(e.message));
  return <View style={{ borderTopWidth: 1, borderTopColor: C.border, paddingTop: 8, gap: 6 }}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><LogoBrand nama={i.barang} size={30} /><Text style={{ color: C.ink, flex: 1 }}>{i.barang}</Text></View>
    <Text style={{ color: C.inkMuted, fontSize: 12 }}>{i.toko} · {tgl(i.order.tanggal)} · {i.kurang <= 0 ? "Terealisasi" : i.ada > 0 ? "Kurang" : "Belum"} · order {i.qty}, terkirim {i.ada}, sisa {Math.max(i.kurang, 0)}{i.harga ? ` · ${rp(i.qty * i.harga)}` : ""}{i.alasan ? ` · ${i.alasan}${i.catatan ? ` (${i.catatan})` : ""}` : ""}</Text>
    {bisaIsi && i.kurang > 0 && i.order.lewat && <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
      {ALASAN.map((a) => <Text key={a} onPress={() => (a === "Lainnya" ? setTulis(i.catatan) : simpan(a))} style={{ fontSize: 12, borderWidth: 1, borderColor: C.border, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 7, color: i.alasan === a ? C.primary : C.inkSoft }}>{a}</Text>)}
    </View>}
    {tulis !== null && <>
      <TextInput value={tulis} onChangeText={setTulis} placeholder="Tulis alasannya" maxLength={300} style={{ borderWidth: 1, borderColor: C.border, borderRadius: 12, padding: 10, color: C.ink }} />
      <Text onPress={() => simpan("Lainnya", tulis)} style={{ color: C.primary, fontWeight: "700" }}>Simpan alasan</Text>
    </>}
    {!!galat && <Text style={{ color: C.status.danger.fg, fontSize: 12 }}>{galat}</Text>}
  </View>;
}
