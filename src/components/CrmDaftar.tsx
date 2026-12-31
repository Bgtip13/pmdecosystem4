import PilihToko from "./PilihToko";
import Pilih from "./Pilih";
// Satu tampilan untuk Cek order, Lost Order, Revisi (barang Mix), dan Reminder (barang pending).
import { useMutation, useQuery } from "convex/react";
import { useEffect, useRef, useState } from "react";
import { BackHandler, TouchableOpacity, View, Platform, useWindowDimensions } from "react-native";
import { api } from "../../convex/_generated/api";
import { ALASAN, hariIniWIB } from "../../convex/lib/orderSupply";
import { useColors } from "../lib/themeContext";
import AppIcon from "./AppIcon";
import { Text, TextInput } from "./AppText";
import { EditOrder } from "./CrmRekap";
import SearchBar from "./SearchBar";
import TombolTanggal from "./TombolTanggal";

type Mode = "cek" | "spk" | "revisi" | "reminder";
const tgl = (t: string) => t.split("-").reverse().join("-");
const rp = (n: number) => "Rp " + Math.round(n).toLocaleString("id-ID");
const belum = (i: any) => Math.max(0, i.qty - (i.ada ?? 0));

export default function CrmDaftar({ mode, bisaIsi, isSuper, gulirKe }: { mode: Mode; bisaIsi: boolean; isSuper: boolean; gulirKe?: (node: any) => void }) {
  const C: any = useColors();
  const data = useQuery(api.orderCrm.daftar, {}) as any[] | undefined;
  const simpanAlasan = useMutation(api.orderCrm.simpanAlasan);
  const hapusBarang = useMutation(api.orderCrm.hapusBarang);
  const hitungUlang = useMutation(api.orderCrm.hitungUlang);
  const aturOrder = useMutation(api.orderCrm.aturOrder);
  const { width } = useWindowDimensions();
  const lebar = Platform.OS === "web" && width >= 1100;
  const [az, setAz] = useState(false);
  const [tandai, setTandai] = useState<string[]>([]);
  const [atur, setAtur] = useState("");
  const [catatan, setCatatan] = useState("");
  const [perToko, setPerToko] = useState(false);
  const [sudah, setSudah] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [cari, setCari] = useState("");
  const [tanggal, setTanggal] = useState(mode === "cek" ? hariIniWIB() : "");
  const [area, setArea] = useState("");
  const [brand, setBrand] = useState("");
  const [kategori, setKategori] = useState("");
  const [status, setStatus] = useState("");
  const [menu, setMenu] = useState("");
  const [buka, setBuka] = useState("");
  const [bukaOrder, setBukaOrder] = useState("");
  const [saring, setSaring] = useState(false);
  // Alur bertahap: daftar toko → pilih order → rincian barang.
  const atas = useRef<any>(null);
  const awal = useRef(true);
  useEffect(() => {
    if (awal.current) { awal.current = false; return; }
    if (Platform.OS === "web") atas.current?.scrollIntoView?.({ block: "start" });
    else gulirKe?.(atas.current);
  }, [buka, bukaOrder]);
  useEffect(() => {
    if (Platform.OS === "web" || !buka) return;
    const s = BackHandler.addEventListener("hardwareBackPress", () => { if (bukaOrder) setBukaOrder(""); else setBuka(""); return true; });
    return () => s.remove();
  }, [buka, bukaOrder]);
  const [edit, setEdit] = useState("");
  const [yakin, setYakin] = useState("");
  const [isi, setIsi] = useState<Record<string, { alasan: string; catatan: string }>>({});
  const [pesan, setPesan] = useState("");
  if (!data) return <Text style={{ color: C.inkMuted }}>Memuat…</Text>;

  const q = cari.trim().toLowerCase();
  const cocok = (i: any) => (!brand || i.brand === brand) && (!kategori || i.kategori === kategori) && (!status || (status === "Terealisasi" ? belum(i) === 0 : belum(i) > 0 && (status !== "Belum tanpa alasan" || !i.alasan)))
    && (mode !== "spk" || (belum(i) > 0 && !i.mix && !!i.alasan === sudah)) && (mode !== "revisi" || i.mix) && (mode !== "reminder" || (belum(i) > 0 && !i.mix));
  // Saat mencari nama toko, semua tanggal ikut dicari.
  const orders = data.filter((o) => (!area || o.area === area)
    && (q && mode !== "reminder" ? o.toko.toLowerCase().includes(q) : !tanggal || o.tanggal === tanggal)
    && (mode !== "spk" || o.bisa))
    .filter((o) => mode === "cek" || !o.batal)
    .map((o) => ({ ...o, tampil: o.items.filter(cocok).sort((x: any, y: any) => (az ? x.barang.localeCompare(y.barang) : x.n - y.n)) })).filter((o) => o.tampil.length);

  const grup = new Map<string, any[]>();
  for (const o of orders) {
    if (mode !== "reminder") grup.set(o.toko, [...(grup.get(o.toko) ?? []), o]);
    else for (const i of o.tampil) if (i.barang.toLowerCase().includes(q) || o.toko.toLowerCase().includes(q))
      { const kunci = perToko ? o.toko : i.barang; grup.set(kunci, [...(grup.get(kunci) ?? []), { nama: perToko ? i.barang : o.toko, alasan: i.alasan, tanggal: o.tanggal, sisa: belum(i), id: `${o._id}${i.n}` }]); }
  }

  const kartu = { backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 16, padding: 12, gap: 8 } as const;
  const teks = { color: C.ink, fontSize: 13 } as const;
  const redup = { color: C.inkMuted, fontSize: 12 } as const;
  const chip = (label: string, on: boolean, tekan: () => void) => (
    <TouchableOpacity key={label} accessibilityRole="button" onPress={tekan} style={{ alignSelf: "flex-start", paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: on ? C.primary : C.border, backgroundColor: on ? C.primary : C.surface }}>
      <Text style={{ fontSize: 12, fontWeight: "700", color: on ? C.onPrimary : C.inkSoft }}>{label}</Text>
    </TouchableOpacity>
  );
  const pilihan: Record<string, { nilai: string; set: (x: string) => void; opsi: string[] }> = {
    Area: { nilai: area, set: setArea, opsi: ["SOLO", "DIY", "SEMARANG"] },
    Brand: { nilai: brand, set: setBrand, opsi: [...new Set<string>(data.flatMap((o) => o.items.map((i: any) => i.brand)))].sort() },
    Kategori: { nilai: kategori, set: setKategori, opsi: [...new Set<string>(data.flatMap((o) => o.items.map((i: any) => i.kategori)))].sort() },
    Status: { nilai: status, set: setStatus, opsi: ["Terealisasi", "Belum", "Belum tanpa alasan"] },
  };
  const jumlahIsi = Object.keys(isi).length;
  const daftarSaring = Object.entries(pilihan).filter(([nama]) => mode === "cek" || mode === "revisi" || nama !== "Status");
  const aktifSaring = daftarSaring.filter(([, p]) => p.nilai).length;
  const segmen = (opsi: [string, boolean, () => void][]) => (
    <View style={{ flexDirection: "row", gap: 4, padding: 4, borderRadius: 14, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface }}>
      {opsi.map(([label, on, tekan]) => (
        <TouchableOpacity key={label} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={tekan} style={{ flex: 1, minHeight: 38, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: on ? C.primary : "transparent" }}>
          <Text style={{ fontSize: 12.5, fontWeight: "800", color: on ? C.onPrimary : C.inkMuted }}>{label}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
  const simpan = async () => {
    if (sibuk) return;
    const kirim = Object.entries(isi).map(([k, x]) => {
      const [id, n] = k.split("#");
      const barang = data.find((o) => o._id === id)?.items[Number(n)]?.barang ?? "";
      return { id: id as any, n: Number(n), barang, ...x };
    });
    const kosong = kirim.find((x) => x.alasan === "Lainnya" && !x.catatan.trim());
    if (kosong) return setPesan(`Tulis keterangan "Lainnya" untuk ${kosong.barang}.`);
    setSibuk(true);
    try {
      await simpanAlasan({ isi: kirim });
      setIsi({}); setPesan(`✓ ${kirim.length} alasan tersimpan.`); setBuka(""); setBukaOrder("");
    } catch (e: any) { setPesan(e.message); }
    setSibuk(false);
  };

  const barang = (o: any, i: any) => {
    const k = `${o._id}#${i.n}`;
    const x = isi[k] ?? { alasan: i.alasan ?? "", catatan: i.catatan ?? "" };
    const atur = (baru: Partial<typeof x>) => { setPesan(""); setIsi({ ...isi, [k]: { ...x, ...baru } }); };
    return <View key={k} style={[{ borderWidth: 1, borderColor: C.border, borderRadius: 14, padding: 12, gap: 8 }, lebar && { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 12 }]}>
      {bisaIsi && o.bisa && !o.batal && belum(i) > 0 && <TouchableOpacity accessibilityRole="checkbox" onPress={() => setTandai((a) => (a.includes(k) ? a.filter((x) => x !== k) : [...a, k]))}><Text style={redup}>{tandai.includes(k) ? "☑ Ditandai" : "☐ Tandai"}</Text></TouchableOpacity>}
      <Text style={[teks, { fontWeight: "700" }, lebar && { flexGrow: 1, flexBasis: 220 }]}>{i.barang}{i.mix ? "  • MIX" : ""}{i.tambahan ? <Text style={{ color: C.primary }}>  (Tambahan)</Text> : null}</Text>
      {!!i.ket && <Text style={redup}>Keterangan: {i.ket}</Text>}
      {!!i.raw && <Text style={[teks, { backgroundColor: C.primaryTint, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 5 }]}>Tulisan asli: {i.raw}</Text>}
      {lebar ? ([["Order", i.qty, C.ink], ["Supply", i.ada ?? 0, C.ink], ["Belum", belum(i), belum(i) ? C.status.danger.fg : C.status.success.fg]] as const).map(([l, n, warna]) => (
        <View key={l} style={{ width: 64 }}><Text style={redup}>{l}</Text><Text style={{ color: warna, fontWeight: "800" }}>{n}</Text></View>
      )) : <View style={{ flexDirection: "row", gap: 6 }}>
        {([["Order", i.qty, C.ink], ["Supply", i.ada ?? 0, C.ink], ["Belum", belum(i), belum(i) ? C.status.danger.fg : C.status.success.fg]] as const).map(([l, n, warna]) => (
          <View key={l} style={{ flex: 1, alignItems: "center", paddingVertical: 6, borderRadius: 10, backgroundColor: C.bg }}>
            <Text style={redup}>{l}</Text><Text style={{ color: warna, fontWeight: "800", fontSize: 16 }}>{n}</Text>
          </View>
        ))}
      </View>}
      <View style={[{ flexDirection: "row", alignItems: "center", gap: 6 }, lebar && { flexGrow: 1, flexBasis: 260 }]}>
        {bisaIsi && belum(i) > 0 && o.bisa
          ? <TouchableOpacity onPress={() => setMenu(menu === k ? "" : k)} style={{ flex: 1, minHeight: 44, borderWidth: 1, borderColor: C.border, borderRadius: 12, paddingHorizontal: 12, justifyContent: "center" }}>
              <Text style={x.alasan ? teks : redup}>{x.alasan || "Pilih alasan"}  ▾</Text>
            </TouchableOpacity>
          : <Text style={[redup, { flex: 1 }]}>{i.alasan ? `Alasan: ${i.alasan}` : belum(i) > 0 && !o.bisa ? "Alasan bisa diisi setelah data disinkron" : ""}</Text>}
        {isSuper && !i.tambahan && <>
          <TouchableOpacity accessibilityLabel="Edit order" onPress={() => setEdit(o._id)} style={{ padding: 10 }}><AppIcon name="edit" size={18} color={C.primary} /></TouchableOpacity>
          <TouchableOpacity accessibilityLabel="Hapus barang" onPress={() => (yakin === k ? hapusBarang({ id: o._id, n: i.n }).then(() => { setIsi({}); setYakin(""); }).catch((e) => setPesan(e.message)) : setYakin(k))} style={{ padding: 10 }}><AppIcon name="trash" size={18} color={C.status.danger.fg} /></TouchableOpacity>
        </>}
      </View>
      {yakin === k && <Text style={{ color: C.status.danger.fg, fontSize: 12 }}>Ketuk tong sampah sekali lagi untuk menghapus.</Text>}
      {menu === k && <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>{ALASAN.map((a) => chip(a, x.alasan === a, () => { atur({ alasan: a }); setMenu(""); }))}</View>}
      {x.alasan === "Lainnya" && bisaIsi && o.bisa && belum(i) > 0 && <TextInput value={x.catatan} onChangeText={(catatan) => atur({ catatan })} placeholder="Tulis alasannya" style={[teks, { borderWidth: 1, borderColor: C.border, borderRadius: 12, padding: 10 }]} />}
    </View>;
  };

  const semua = [...grup.entries()].slice(0, 100);
  const aktif = semua.find(([n]) => n === buka);
  const list: any[] = aktif?.[1] ?? [];
  const order = mode === "reminder" ? null : list.find((o) => o._id === bukaOrder) ?? (list.length === 1 ? list[0] : null);
  const tab = !aktif ? 0 : mode !== "reminder" && order ? 2 : 1;
  const keDaftar = () => { setBuka(""); setBukaOrder(""); setEdit(""); };
      const rincian = (nama: string, list: any[]) => (<>
      {(mode === "reminder"
        ? list.map((r) => <Text key={r.id} style={teks}>{r.nama} • {tgl(r.tanggal)} • belum {r.sisa}{r.alasan ? ` • ${r.alasan}` : ""}</Text>)
        : list.map((o) => {
          // Barang tambahan toko ini di tanggal yang sama → saran pengganti.
          const saran: { barang: string; qty: number }[] = (data as any[]).filter((x) => x.tokoKey === o.tokoKey && x.tanggal === o.tanggal).flatMap((x) => x.items.filter((i: any) => i.tambahan).map((i: any) => ({ barang: i.barang, qty: i.qty })));
          const bisaEdit = (mode === "spk" ? bisaIsi : isSuper) && !o.batal;
          if (edit === o._id) return <EditOrder key={o._id} order={{ ...o, id: o._id }} saran={saran} terbatas={mode === "spk"} selesai={() => { setEdit(""); setIsi({}); }} />;
          const nilai = (f: (i: any) => number) => o.items.reduce((s: number, i: any) => s + f(i) * (i.harga ?? 0), 0);
          return <View key={o._id} style={{ gap: 8, borderTopWidth: 1, borderTopColor: C.border, paddingTop: 8 }}>
            <Text style={[teks, { fontWeight: "800" }]}>Order {tgl(o.tanggal)}{o.batal ? " • DIBATALKAN" : ""}</Text>
            <>
              <Text style={redup}>{o.items.length} barang • Terealisasi {rp(nilai((i) => Math.min(i.qty, i.ada ?? 0)))} • Belum {rp(nilai(belum))}</Text>
              {!!o.pesan && !o.items.some((i: any) => i.raw) && <Text style={redup}>Pesan asli: {o.pesan}</Text>}
              {bisaEdit && saran.length > 0 && o.items.some((i: any) => !i.tambahan && belum(i) > 0) && <Text style={{ color: C.primary, fontSize: 12, fontWeight: "700" }}>Barang tambahan terjual: {saran.map((x) => `${x.barang} (${x.qty})`).join(", ")}. Salah varian atau nama? Ketuk Edit barang.</Text>}
              {mode === "spk" && bisaEdit && chip("Edit barang", false, () => setEdit(o._id))}
              {(o.riwayat ?? []).slice(-3).map((r: any) => <Text key={r.at} style={redup}>Diubah {r.oleh}, {new Date(r.at).toLocaleString("id-ID")}: {r.ubah}</Text>)}
              {isSuper && <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
                {chip("Catatan / ganti toko", atur === o._id, () => { setAtur(atur === o._id ? "" : o._id); setCatatan(o.catatan ?? ""); })}
                {chip(o.batal ? "Aktifkan lagi" : yakin === o._id ? "Ketuk lagi untuk batalkan" : "Batalkan order", !!o.batal, () => {
                  if (!o.batal && yakin !== o._id) return setYakin(o._id);
                  aturOrder({ id: o._id, batal: !o.batal }).then(() => setYakin("")).catch((e) => setPesan(e.message));
                })}
              </View>}
              {atur === o._id && <View style={{ gap: 8 }}>
                <TextInput value={catatan} onChangeText={setCatatan} placeholder="Catatan order" style={[teks, { borderWidth: 1, borderColor: C.border, borderRadius: 12, padding: 10 }]} />
                <View style={{ flexDirection: "row" }}>{chip("Simpan catatan", true, () => aturOrder({ id: o._id, catatan }).then(() => setAtur("")).catch((e) => setPesan(e.message)))}</View>
                <Text style={redup}>Pindahkan ke toko lain:</Text>
                <PilihToko value={null} saran="" onPick={(t: any) => aturOrder({ id: o._id, toko: { tokoKey: t.tokoKey, toko: t.toko } }).then(() => { setAtur(""); setPesan(`Dipindah ke ${t.toko}.`); }).catch((e) => setPesan(e.message))} />
              </View>}
              {!!o.catatan && <Text style={redup}>Catatan: {o.catatan}</Text>}
              {tandai.some((k) => k.startsWith(o._id)) && <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                <Text style={redup}>Satu alasan untuk {tandai.filter((k) => k.startsWith(o._id)).length} barang:</Text>
                {ALASAN.map((a) => chip(a, false, () => { setIsi({ ...isi, ...Object.fromEntries(tandai.filter((k) => k.startsWith(o._id)).map((k) => [k, { alasan: a, catatan: isi[k]?.catatan ?? "" }])) }); setTandai([]); }))}
              </View>}
              {bisaIsi && o.bisa && !o.batal && o.tampil.some((i: any) => belum(i) > 0) && <View style={{ flexDirection: "row" }}>{chip("Tandai semua yang belum", false, () => setTandai(o.tampil.filter((i: any) => belum(i) > 0).map((i: any) => `${o._id}#${i.n}`)))}</View>}
              {o.tampil.map((i: any) => barang(o, i))}
            </>
          </View>;
        }))}
      </>);

  const baris = (key: string, judul: string, ket: string, tekan: () => void) => (
    <TouchableOpacity key={key} accessibilityRole="button" onPress={tekan} style={[kartu, { flexDirection: "row", alignItems: "center", gap: 10 }]}>
      <View style={{ flex: 1 }}>
        <Text style={[teks, { fontWeight: "800", fontSize: 14 }]}>{judul}</Text>
        <Text style={redup}>{ket}</Text>
      </View>
      <AppIcon name="chevron" size={18} color={C.inkMuted} />
    </TouchableOpacity>
  );
  const langkah = mode === "reminder" ? [perToko ? "Toko" : "Produk", "Rincian"] : ["Toko", "Order", "Barang"];

  return <View ref={atas} collapsable={false} style={{ gap: 10 }}>
    <View style={{ flexDirection: "row", borderBottomWidth: 1, borderColor: C.border }}>
      {langkah.map((nama, n) => (
        <TouchableOpacity key={nama} accessibilityRole="tab" accessibilityState={{ selected: n === tab }} disabled={n >= tab || (n === 1 && list.length < 2)}
          onPress={() => (n === 0 ? keDaftar() : setBukaOrder(""))} style={{ flex: 1, alignItems: "center", paddingVertical: 10, borderBottomWidth: 3, borderColor: n === tab ? C.primary : "transparent" }}>
          <Text style={{ fontWeight: "800", fontSize: 13, color: n === tab ? C.primary : n < tab ? C.ink : C.inkFaint }}>{n + 1}. {nama}</Text>
        </TouchableOpacity>
      ))}
    </View>
    {!aktif ? <>
    <SearchBar value={cari} onChangeText={setCari} placeholder={mode === "reminder" ? "Cari produk atau toko" : "Cari petshop (semua tanggal)"} />
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <TombolTanggal label="Tanggal order" value={tanggal || hariIniWIB()} onPick={setTanggal} />
      {chip("Semua", !tanggal, () => setTanggal(""))}
    </View>
    {mode === "reminder" && segmen([["Per produk", !perToko, () => { setPerToko(false); setBuka(""); }], ["Per toko", perToko, () => { setPerToko(true); setBuka(""); }]])}
    {mode === "spk" && segmen([["Perlu alasan", !sudah, () => { setSudah(false); setIsi({}); }], ["Sudah diberi alasan", sudah, () => { setSudah(true); setIsi({}); }]])}
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
      {chip(`Filter${aktifSaring ? ` (${aktifSaring})` : ""} ${saring ? "▴" : "▾"}`, aktifSaring > 0, () => setSaring(!saring))}
      {chip("A–Z", az, () => setAz(!az))}
      {isSuper && mode === "cek" && chip("Hitung ulang", false, () => hitungUlang().then(() => setPesan("Realisasi sedang dihitung ulang.")).catch((e) => setPesan(e.message)))}
    </View>
    {saring && <View style={[kartu, { flexDirection: "row", flexWrap: "wrap", gap: 8 }]}>
      {daftarSaring.map(([nama, p]) => (
        <Pilih key={nama} label={nama} value={p.nilai} onChange={p.set} options={[["", "Semua"], ...p.opsi.map((o) => [o, o] as [string, string])]} />
      ))}
      {aktifSaring > 0 && chip("Reset filter", false, () => daftarSaring.forEach(([, p]) => p.set("")))}
    </View>}
    {mode !== "reminder" && <Text style={redup}>{grup.size} toko • {orders.reduce((s, o) => s + o.tampil.length, 0)} barang</Text>}
    {jumlahIsi > 0 && <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
      {chip(sibuk ? "Menyimpan…" : `Simpan semua alasan (${jumlahIsi})`, true, simpan)}
      {chip("Batal", false, () => { setIsi({}); setPesan(""); })}
    </View>}
    {!!pesan && <Text style={teks}>{pesan}</Text>}
    {!grup.size && <Text style={redup}>{mode === "spk" && !sudah ? "Tidak ada barang yang perlu alasan." : tanggal && !q ? "Tidak ada order di tanggal ini. Ketuk \"Semua tanggal\"." : "Tidak ada data untuk filter ini."}</Text>}
    {semua.map(([nama, l]) => baris(nama, nama, mode === "reminder" ? `${l.length} order belum tersupply • sisa ${l.reduce((s, r) => s + r.sisa, 0)}` : `${l.length} order • ${l.reduce((s: number, o: any) => s + o.tampil.length, 0)} barang`, () => { setBuka(nama); setBukaOrder(""); setPesan(""); }))}
    </> : <>
      {chip(tab === 2 && list.length > 1 ? "‹ Pilih order lain" : "‹ Kembali ke daftar", false, () => (tab === 2 && list.length > 1 ? setBukaOrder("") : keDaftar()))}
      <Text style={[teks, { fontWeight: "800", fontSize: 17 }]}>{aktif[0]}</Text>
      {!!pesan && <Text style={teks}>{pesan}</Text>}
      {mode === "reminder" ? <View style={[kartu, { gap: 8 }]}>{rincian(aktif[0], list)}</View>
        : order ? <View style={kartu}>{rincian(aktif[0], [order])}</View>
        : list.map((o, n) => baris(o._id, `Order ${tgl(o.tanggal)}${list.filter((x) => x.tanggal === o.tanggal).length > 1 ? ` • #${n + 1}` : ""}${o.batal ? " • DIBATALKAN" : ""}`, `${o.tampil.length} barang • belum ${o.tampil.filter((i: any) => belum(i) > 0).length}`, () => setBukaOrder(o._id)))}
      {jumlahIsi > 0 && <TouchableOpacity accessibilityRole="button" onPress={simpan} style={{ minHeight: 50, borderRadius: 14, backgroundColor: C.primary, alignItems: "center", justifyContent: "center" }}>
        <Text style={{ color: C.onPrimary, fontWeight: "800" }}>{sibuk ? "Menyimpan…" : `Simpan alasan (${jumlahIsi})`}</Text>
      </TouchableOpacity>}
    </>}
  </View>;
}
