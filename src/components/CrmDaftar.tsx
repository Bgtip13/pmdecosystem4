// Satu tampilan untuk Cek order, SPK Orderan, Revisi (barang Mix), dan Reminder (barang pending).
import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { ScrollView, TouchableOpacity, View } from "react-native";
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
  const cocok = (i: any) => (!brand || i.brand === brand) && (!kategori || i.kategori === kategori) && (!status || (status === "Belum") === belum(i) > 0)
    && (mode !== "spk" || (belum(i) > 0 && !i.mix && !!i.alasan === sudah)) && (mode !== "revisi" || i.mix) && (mode !== "reminder" || (belum(i) > 0 && !i.mix));
  // Saat mencari nama toko, semua tanggal ikut dicari.
  const orders = data.filter((o) => (!area || o.area === area)
    && (q && mode !== "reminder" ? o.toko.toLowerCase().includes(q) : !tanggal || o.tanggal === tanggal)
    && (mode !== "spk" || o.bisa))
    .map((o) => ({ ...o, tampil: o.items.filter(cocok) })).filter((o) => o.tampil.length);

  const grup = new Map<string, any[]>();
  for (const o of orders) {
    if (mode !== "reminder") grup.set(o.toko, [...(grup.get(o.toko) ?? []), o]);
    else for (const i of o.tampil) if (i.barang.toLowerCase().includes(q) || o.toko.toLowerCase().includes(q))
      grup.set(i.barang, [...(grup.get(i.barang) ?? []), { toko: o.toko, tanggal: o.tanggal, sisa: belum(i), id: `${o._id}${i.n}` }]);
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
    Status: { nilai: status, set: setStatus, opsi: ["Terealisasi", "Belum"] },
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
    return <View key={k} style={{ borderTopWidth: 1, borderTopColor: C.border, paddingTop: 8, gap: 6 }}>
      <Text style={[teks, { fontWeight: "700" }]}>{i.barang}{i.mix ? "  • MIX" : ""}</Text>
      {!!i.raw && <Text style={redup}>Tulisan asli: {i.raw}</Text>}
      <Text style={teks}>Order {i.qty}   •   Supply {i.ada ?? 0}   •   <Text style={{ color: belum(i) ? C.status.danger.fg : C.status.success.fg, fontWeight: "800" }}>Belum {belum(i)}</Text></Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        {bisaIsi && belum(i) > 0 && o.bisa
          ? <TouchableOpacity onPress={() => setMenu(menu === k ? "" : k)} style={{ flex: 1, minHeight: 44, borderWidth: 1, borderColor: C.border, borderRadius: 12, paddingHorizontal: 12, justifyContent: "center" }}>
              <Text style={x.alasan ? teks : redup}>{x.alasan || "Pilih alasan"}  ▾</Text>
            </TouchableOpacity>
          : <Text style={[redup, { flex: 1 }]}>{i.alasan ? `Alasan: ${i.alasan}` : belum(i) > 0 && !o.bisa ? "Alasan bisa diisi setelah data disinkron" : ""}</Text>}
        {isSuper && <>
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
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <TombolTanggal label="Tanggal order" value={tanggal || hariIniWIB()} onPick={setTanggal} />
      {chip("Semua tanggal", !tanggal, () => setTanggal(""))}
    </View>
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {Object.entries(pilihan).filter(([nama]) => mode === "cek" || mode === "revisi" || nama !== "Status").map(([nama, p]) => chip(`${p.nilai || nama} ▾`, !!p.nilai, () => setMenu(menu === nama ? "" : nama)))}
    </View>
    {!!pilihan[menu] && <ScrollView style={{ maxHeight: 180 }} nestedScrollEnabled contentContainerStyle={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
      {["", ...pilihan[menu].opsi].map((o) => chip(o || "Semua", pilihan[menu].nilai === o, () => { pilihan[menu].set(o); setMenu(""); }))}
    </ScrollView>}
    {mode === "spk" && <View style={{ flexDirection: "row", gap: 8 }}>
      {chip("Perlu alasan", !sudah, () => { setSudah(false); setIsi({}); })}
      {chip("Sudah diberi alasan", sudah, () => { setSudah(true); setIsi({}); })}
    </View>}
    {mode !== "reminder" && <Text style={redup}>{grup.size} toko • {orders.reduce((s, o) => s + o.tampil.length, 0)} barang</Text>}
    {isSuper && mode === "cek" && <View style={{ flexDirection: "row" }}>{chip("Hitung ulang realisasi", false, () => hitungUlang().then(() => setPesan("Realisasi sedang dihitung ulang.")).catch((e) => setPesan(e.message)))}</View>}
    {jumlahIsi > 0 && <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
      {chip(sibuk ? "Menyimpan…" : `Simpan semua alasan (${jumlahIsi})`, true, simpan)}
      {chip("Batal", false, () => { setIsi({}); setPesan(""); })}
    </View>}
    {!!pesan && <Text style={teks}>{pesan}</Text>}
    {!grup.size && <Text style={redup}>{mode === "spk" && !sudah ? "Tidak ada barang yang perlu alasan." : tanggal && !q ? "Tidak ada order di tanggal ini. Ketuk \"Semua tanggal\"." : "Tidak ada data untuk filter ini."}</Text>}
    {[...grup.entries()].slice(0, 100).map(([nama, list]) => <View key={nama} style={kartu}>
      <TouchableOpacity accessibilityRole="button" onPress={() => { setBuka(buka === nama ? "" : nama); setBukaOrder(""); }}>
        <Text style={[teks, { fontWeight: "800", fontSize: 14 }]}>{nama}</Text>
        <Text style={redup}>{mode === "reminder" ? `${list.length} order belum tersupply • sisa ${list.reduce((s, r) => s + r.sisa, 0)}` : `${list.length} order`}</Text>
      </TouchableOpacity>
      {buka === nama && (mode === "reminder"
        ? list.map((r) => <Text key={r.id} style={teks}>{r.toko} • {tgl(r.tanggal)} • belum {r.sisa}</Text>)
        : list.map((o) => {
          if (edit === o._id) return <EditOrder key={o._id} order={{ ...o, id: o._id }} selesai={() => { setEdit(""); setIsi({}); }} />;
          const nilai = (f: (i: any) => number) => o.items.reduce((s: number, i: any) => s + f(i) * (i.harga ?? 0), 0);
          return <View key={o._id} style={{ gap: 8, borderTopWidth: 1, borderTopColor: C.border, paddingTop: 8 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <TouchableOpacity style={{ flex: 1 }} onPress={() => setBukaOrder(bukaOrder === o._id ? "" : o._id)}>
                <Text style={[teks, { fontWeight: "700" }]}>Order {tgl(o.tanggal)}  {bukaOrder === o._id ? "▴" : "▾"}</Text>
              </TouchableOpacity>
              {bukaOrder === o._id && jumlahIsi > 0 && chip(`Simpan (${jumlahIsi})`, true, simpan)}
            </View>
            {bukaOrder === o._id && <>
              <Text style={redup}>{o.items.length} barang • Terealisasi {rp(nilai((i) => Math.min(i.qty, i.ada ?? 0)))} • Belum {rp(nilai(belum))}</Text>
              {!!o.pesan && !o.items.some((i: any) => i.raw) && <Text style={redup}>Pesan asli: {o.pesan}</Text>}
              {o.tampil.map((i: any) => barang(o, i))}
            </>}
          </View>;
        }))}
    </View>)}
  </View>;
}
