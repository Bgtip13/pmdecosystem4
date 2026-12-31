// Beranda web untuk Akunting (fokus piutang) dan HR (fokus kehadiran & tim).
import { StyleSheet, View } from "react-native";
import { useQuery } from "convex/react";
import { useRouter } from "expo-router";
import { api } from "../../../convex/_generated/api";
import { useSekali } from "../../lib/useSekali";
import { DataTable, EmptyState, Kpi, Panel, Pill, WebButton } from "../desktop/ui";
import type { Col } from "../desktop/ui";
import { compactRupiah } from "./ui";
import { pcpTotals, usePcpBulanan } from "./usePcp";
import { usePiutangAll } from "./usePiutang";
import { useRekapBarang, angka } from "./useRekapBarang";
import PiutangCard from "./PiutangCard.web";

function Pintasan({ items }: { items: [string, string, string][] }) {
  const router = useRouter();
  return (
    <View style={s.row}>
      {items.map(([label, icon, to]) => <WebButton key={to} variant="soft" label={label} icon={icon} onPress={() => router.push(to as any)} />)}
    </View>
  );
}

export function AkuntingHome() {
  const { summary } = usePiutangAll();
  const totals = pcpTotals(usePcpBulanan(true).data?.rows);
  const ada = summary?.hasData;
  return (
    <View style={s.stack}>
      <Pintasan items={[["Piutang per pelanggan", "wallet", "/piutang-semua"], ["Riwayat follow-up", "checkDone", "/riwayat?tab=admin"], ["CRM Orderan", "box", "/crm-order"], ["Laporan PCP", "chart", "/laporan-pcp"]]} />
      <View style={s.row}>
        <Kpi icon="cash" tone="amber" label="Total piutang" value={ada ? compactRupiah(summary.total) : "–"} hint="Semua area" />
        <Kpi icon="clipboard" tone="gray" label="Tagihan terbuka" value={ada ? String(summary.tagihan) : "–"} hint={ada ? `${summary.pelanggan} pelanggan` : "Belum ada data"} />
        <Kpi icon="trend" tone="violet" label="Omset bulan ini" value={totals ? compactRupiah(totals.act) : "–"} hint={totals ? `Target ${compactRupiah(totals.tgt)}` : "Sheet PCP"} />
      </View>
      <PiutangCard />
    </View>
  );
}

export function HrHome() {
  const izin = useQuery(api.leaves.listByDay, {}) as any[] | undefined;
  const tim = useSekali(api.visits.monthlyKpi) as any[] | undefined;
  const urut = [...(tim ?? [])].sort((a, b) => a.skor - b.skor);
  const kunjungan = urut.reduce((n, r) => n + r.kunjungan, 0);

  const izinCols: Col<any>[] = [
    { key: "n", label: "Sales", flex: 1.4, render: (r) => r.name },
    { key: "t", label: "Jenis", width: 90, render: (r) => <Pill text={String(r.type)} tone="amber" size="sm" /> },
    { key: "c", label: "Catatan", flex: 1.6, render: (r) => r.note || "–" },
  ];
  const timCols: Col<any>[] = [
    { key: "n", label: "Sales", flex: 1.5, render: (r) => r.salesName },
    { key: "a", label: "Area", width: 100, render: (r) => r.area || "–" },
    { key: "k", label: "Kunjungan", width: 100, render: (r) => String(r.kunjungan) },
    { key: "m", label: "Rata menit", width: 100, render: (r) => String(r.rataMenit) },
    { key: "s", label: "Skor", width: 80, align: "right", render: (r) => <Pill text={String(r.skor)} tone={r.skor >= 70 ? "green" : "amber"} size="sm" /> },
  ];

  return (
    <View style={s.stack}>
      <Pintasan items={[["Input izin", "calendar", "/izin"], ["Riwayat kunjungan", "pin", "/riwayat?tab=kunjungan"], ["Rapor sales", "star", "/spv-penilaian"], ["Piutang", "wallet", "/piutang-semua"]]} />
      <View style={s.row}>
        <Kpi icon="calendar" tone="amber" label="Izin hari ini" value={izin ? String(izin.length) : "…"} hint={tim ? `dari ${tim.length} sales` : ""} />
        <Kpi icon="pin" tone="violet" label="Kunjungan bulan ini" value={tim ? String(kunjungan) : "…"} hint="Seluruh tim" />
        <Kpi icon="users" tone="green" label="Skor 70 ke atas" value={tim ? `${urut.filter((r) => r.skor >= 70).length}/${tim.length}` : "…"} hint="Bulan ini" />
      </View>
      <View style={s.grid}>
        <Panel title="Izin hari ini" basis={360} flush>
          <DataTable cols={izinCols} rows={izin ?? []} keyOf={(r) => r._id} minWidth={340} empty={<EmptyState icon="calendar" title={izin ? "Belum ada izin hari ini" : "Memuat…"} />} />
        </Panel>
        <Panel title="Kinerja tim" sub="Skor terendah di atas" basis={560} flush>
          <DataTable cols={timCols} rows={urut} keyOf={(r) => String(r.salesId)} minWidth={480} empty={<EmptyState icon="users" title={tim ? "Belum ada data bulan ini" : "Memuat…"} />} />
        </Panel>
      </View>
    </View>
  );
}

export function PpicHome() {
  const r = useRekapBarang();
  const cols: Col<any>[] = [
    { key: "b", label: "Barang", flex: 2, render: (b) => b.barang },
    { key: "o", label: "Order", width: 80, align: "right", render: (b) => angka(b.order) },
    { key: "a", label: "Terkirim", width: 80, align: "right", render: (b) => angka(b.order - b.kurang) },
    { key: "k", label: "Kurang", width: 80, align: "right", render: (b) => <Pill text={angka(b.kurang)} tone="amber" size="sm" /> },
    { key: "t", label: "Toko", width: 60, align: "right", render: (b) => String(b.toko) },
    { key: "l", label: "Alasan terbanyak", flex: 1.4, render: (b) => b.alasan },
  ];
  return (
    <View style={s.stack}>
      <Pintasan items={[["CRM Orderan", "box", "/crm-order"], ["Lost Order", "clipboard", "/spk-orderan"], ["Produk per Toko", "box", "/laporan-produk"], ["Laporan PCP", "chart", "/laporan-pcp"]].map(([a, b, c], i) => [a, b, c] as [string, string, string])} />
      <View style={s.row}>
        <Kpi icon="box" tone="violet" label="Qty diorder" value={r ? angka(r.order) : "…"} hint="30 hari terakhir" />
        <Kpi icon="trend" tone="green" label="Terpenuhi" value={r ? `${r.persen}%` : "…"} hint="Dari order yang sudah dicek" />
        <Kpi icon="hourglass" tone="amber" label="Belum tersupply" value={r ? angka(r.kurang) : "…"} hint={r ? `${r.barang.length} jenis barang` : ""} />
      </View>
      <Panel title="Barang paling banyak kurang" sub="Urut dari kekurangan terbesar" flush>
        <DataTable cols={cols} rows={r?.barang.slice(0, 30) ?? []} keyOf={(b) => b.barang} minWidth={720} empty={<EmptyState icon="box" title={r ? "Tidak ada barang kurang" : "Memuat…"} />} />
      </Panel>
    </View>
  );
}

const s = StyleSheet.create({
  stack: { gap: 16 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 16, alignItems: "flex-start" },
});
