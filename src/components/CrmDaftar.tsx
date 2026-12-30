import PilihToko from "./PilihToko";
import Pilih from "./Pilih";
// Satu tampilan untuk Cek order, Lost Order, Revisi (barang Mix), dan Reminder (barang pending).
import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { ScrollView, TouchableOpacity, View, Platform, useWindowDimensions } from "react-native";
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

export default function CrmDaftar({ mode, bisaIsi, isSuper }: { mode: Mode; bisaIsi: boolean; isSuper: boolean }) {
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
    <TouchableOpacity key={label} accessibilityRole="button" onPress={tekan} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: on ? C.primary : C.border, backgroundColor: on ? C.primary : C.surface }}>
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
      setIsi({}); setPesan(`${kirim.length} alasan tersimpan.`);
    } catch (e: any) { setPesan(e.message); }
    setSibuk(false);
  };

  const barang = (o: any, i: any) => {
    const k = `${o._id}#${i.n}`;
    const x = isi[k] ?? { alasan: i.alasan ?? "", catatan: i.catatan ?? "" };
    const atur = (baru: Partial<typeof x>) => { setPesan(""); setIsi({ ...isi, [k]: { ...x, ...baru } }); };
    return <View key={k} style={[{ borderTopWidth: 1, borderTopColor: C.border, paddingTop: 8, gap: 6 }, lebar && { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 12 }]}>
      {bisaIsi && o.bisa && !o.batal && belum(i) > 0 && <TouchableOpacity accessibilityRole="checkbox" onPress={() => setTandai((a) => (a.includes(k) ? a.filter((x) => x !== k) : [...a, k]))}><Text style={redup}>{tandai.includes(k) ? "☑ Ditandai" : "☐ Tandai"}</Text></TouchableOpacity>}
      <Text style={[teks, { fontWeight: "700" }, lebar && { flexGrow: 1, flexBasis: 220 }]}>{i.barang}{i.mix ? "  • MIX" : ""}{i.tambahan ? <Text style={{ color: C.primary }}>  (Tambahan)</Text> : null}</Text>
      {!!i.ket && <Text style={redup}>Keterangan: {i.ket}</Text>}
      {!!i.raw && <Text style={redup}>Tulisan asli: {i.raw}</Text>}
      {lebar ? ([["Order", i.qty, C.ink], ["Supply", i.ada ?? 0, C.ink], ["Belum", belum(i), belum(i) ? C.status.danger.fg : C.status.success.fg]] as const).map(([l, n, warna]) => (
        <View key={l} style={{ width: 64 }}><Text style={redup}>{l}</Text><Text style={{ color: warna, fontWeight: "800" }}>{n}</Text></View>
      )) : <Text style={teks}>Order {i.qty}   •   Supply {i.ada ?? 0}   •   <Text style={{ color: belum(i) ? C.status.danger.fg : C.status.success.fg, fontWeight: "800" }}>Belum {belum(i)}</Text></Text>}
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

  return <View style={{ gap: 10 }}>
    <SearchBar value={cari} onChangeText={setCari} placeholder={mode === "reminder" ? "Cari produk atau toko" : "Cari petshop (semua tanggal)"} />
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
      <TombolTanggal label="Tanggal order" value={tanggal || hariIniWIB()} onPick={setTanggal} />
      {chip("Semua tanggal", !tanggal, () => setTanggal(""))}
    </View>
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {Object.entries(pilihan).filter(([nama]) => mode === "cek" || mode === "revisi" || nama !== "Status").map(([nama, p]) => (
        <Pilih key={nama} label={nama} value={p.nilai} onChange={p.set} options={[["", "Semua"], ...p.opsi.map((o) => [o, o] as [string, string])]} />
      ))}
    </View>
    {mode === "reminder" && <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {chip("Per produk", !perToko, () => { setPerToko(false); setBuka(""); })}
      {chip("Per toko", perToko, () => { setPerToko(true); setBuka(""); })}
    </View>}
    {mode === "spk" && <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {chip("Perlu alasan", !sudah, () => { setSudah(false); setIsi({}); })}
      {chip("Sudah diberi alasan", sudah, () => { setSudah(true); setIsi({}); })}
    </View>}
    {mode !== "reminder" && <Text style={redup}>{grup.size} toko • {orders.reduce((s, o) => s + o.tampil.length, 0)} barang</Text>}
    {isSuper && mode === "cek" && <View style={{ flexDirection: "row" }}>{chip("Hitung ulang realisasi", false, () => hitungUlang().then(() => setPesan("Realisasi sedang dihitung ulang.")).catch((e) => setPesan(e.message)))}</View>}
    {jumlahIsi > 0 && <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
      {chip(sibuk ? "Menyimpan…" : `Simpan semua alasan (${jumlahIsi})`, true, simpan)}
      {chip("Batal", false, () => { setIsi({}); setPesan(""); })}
    </View>}
    <View style={{ flexDirection: "row" }}>{chip("Urutkan A–Z", az, () => setAz(!az))}</View>
    {!!pesan && <Text style={teks}>{pesan}</Text>}
    {!grup.size && <Text style={redup}>{mode === "spk" && !sudah ? "Tidak ada barang yang perlu alasan." : tanggal && !q ? "Tidak ada order di tanggal ini. Ketuk \"Semua tanggal\"." : "Tidak ada data untuk filter ini."}</Text>}
    {(() => {
      const semua = [...grup.entries()].slice(0, 100);
      const aktif = semua.find(([n]) => n === buka) ?? (lebar ? semua[0] : undefined);
      const kepala = (nama: string, list: any[]) => (
      <TouchableOpacity accessibilityRole="button" onPress={() => { setBuka(buka === nama ? "" : nama); setBukaOrder(""); }}>
        <Text style={[teks, { fontWeight: "800", fontSize: 14 }]}>{nama}</Text>
        <Text style={redup}>{mode === "reminder" ? `${list.length} order belum tersupply • sisa ${list.reduce((s, r) => s + r.sisa, 0)}` : `${list.length} order`}</Text>
      </TouchableOpacity>
      );
      const rincian = (nama: string, list: any[]) => (<>
      {(mode === "reminder"
        ? list.map((r) => <Text key={r.id} style={teks}>{r.nama} • {tgl(r.tanggal)} • belum {r.sisa}{r.alasan ? ` • ${r.alasan}` : ""}</Text>)
        : list.map((o) => {
          if (edit === o._id) return <EditOrder key={o._id} order={{ ...o, id: o._id }} selesai={() => { setEdit(""); setIsi({}); }} />;
          const nilai = (f: (i: any) => number) => o.items.reduce((s: number, i: any) => s + f(i) * (i.harga ?? 0), 0);
          return <View key={o._id} style={{ gap: 8, borderTopWidth: 1, borderTopColor: C.border, paddingTop: 8 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <TouchableOpacity style={{ flex: 1 }} onPress={() => setBukaOrder(bukaOrder === o._id ? "" : o._id)}>
                <Text style={[teks, { fontWeight: "700" }]}>Order {tgl(o.tanggal)}{o.batal ? " • DIBATALKAN" : ""}  {bukaOrder === o._id ? "▴" : "▾"}</Text>
              </TouchableOpacity>
              {bukaOrder === o._id && jumlahIsi > 0 && chip(`Simpan (${jumlahIsi})`, true, simpan)}
            </View>
            {bukaOrder === o._id && <>
              <Text style={redup}>{o.items.length} barang • Terealisasi {rp(nilai((i) => Math.min(i.qty, i.ada ?? 0)))} • Belum {rp(nilai(belum))}</Text>
              {!!o.pesan && !o.items.some((i: any) => i.raw) && <Text style={redup}>Pesan asli: {o.pesan}</Text>}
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
            </>}
          </View>;
        }))}
      </>);
      if (!lebar) return semua.map(([nama, list]) => <View key={nama} style={kartu}>{kepala(nama, list)}{aktif?.[0] === nama && rincian(nama, list)}</View>);
      if (!aktif) return null;
      return <View style={{ flexDirection: "row", gap: 16, alignItems: "flex-start" }}>
        <ScrollView style={{ width: 300, flexGrow: 0, flexShrink: 0, maxHeight: 640 }} contentContainerStyle={{ gap: 8 }}>
          {semua.map(([nama, list]) => <View key={nama} style={[kartu, aktif[0] === nama && { borderColor: C.primary, borderWidth: 2 }]}>{kepala(nama, list)}</View>)}
        </ScrollView>
        <View style={[kartu, { flex: 1, minWidth: 0 }]}>
          <Text style={[teks, { fontWeight: "800", fontSize: 16 }]}>{aktif[0]}</Text>
          {rincian(aktif[0], aktif[1])}
        </View>
      </View>;
    })()}
  </View>;
}
