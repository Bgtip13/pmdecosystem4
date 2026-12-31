// Beranda HP untuk Akunting (fokus piutang) dan HR (fokus kehadiran & tim).
import { useQuery } from "convex/react";
import { useRouter } from "expo-router";
import { api } from "../../../convex/_generated/api";
import { useSekali } from "../../lib/useSekali";
import { useColors } from "../../lib/themeContext";
import { Card, Empty, QuickActions, SectionHeader, Skeleton, SummaryRow, compactRupiah, pctText } from "./ui";
import { pcpTotals, usePcpBulanan } from "./usePcp";
import PiutangCard from "./PiutangCard";
import { useRekapBarang, angka } from "./useRekapBarang";
import BarPerbarui from "./BarPerbarui";

export function AkuntingHome() {
  const C = useColors();
  const router = useRouter();
  const totals = pcpTotals(usePcpBulanan(true).data?.rows);
  const go = (to: string) => () => router.push(to as any);
  return (
    <>
      <BarPerbarui />
      <PiutangCard />
      <QuickActions items={[
        { icon: "bill", label: "Piutang", color: C.primary, bg: C.chip.danger.bg, to: "/piutang-semua" },
        { icon: "checkDone", label: "Riwayat FU", color: C.chip.success.fg, bg: C.chip.success.bg, to: "/spk?sec=done" },
        { icon: "cart", label: "Orderan", color: C.chip.info.fg, bg: C.chip.info.bg, to: "/crm-order" },
        { icon: "chart", label: "PCP", color: C.chip.purple.fg, bg: C.chip.purple.bg, to: "/laporan-pcp" },
      ]} />
      <SectionHeader title="Penjualan bulan ini" />
      <Card>
        <SummaryRow icon="trend" label="Omset" sub={totals ? `Target ${compactRupiah(totals.tgt)} • ${pctText(totals.pct)}` : "Menunggu Sheet PCP"} value={totals ? compactRupiah(totals.act) : "–"} onPress={go("/laporan-pcp")} />
      </Card>
    </>
  );
}

export function HrHome() {
  const C = useColors();
  const router = useRouter();
  const izin = useQuery(api.leaves.listByDay, {}) as any[] | undefined;
  const tim = useSekali(api.visits.monthlyKpi) as any[] | undefined;
  const urut = [...(tim ?? [])].sort((a, b) => a.skor - b.skor);
  const go = (to: string) => () => router.push(to as any);
  return (
    <>
      <BarPerbarui />
      <SectionHeader title={`Izin hari ini${izin ? ` (${izin.length})` : ""}`} actionLabel="Input izin" onAction={go("/izin")} />
      <Card>
        {!izin ? <Skeleton lines={2} /> : izin.length === 0 ? <Empty text="Belum ada izin tercatat hari ini." /> : izin.map((r) => (
          <SummaryRow key={r._id} icon="calendar" label={r.name} sub={`${r.area ?? "–"}${r.note ? ` • ${r.note}` : ""}`} value={String(r.type)} onPress={go("/izin")} />
        ))}
      </Card>
      <QuickActions items={[
        { icon: "calendar", label: "Izin", color: C.chip.warning.fg, bg: C.chip.warning.bg, to: "/izin" },
        { icon: "pin", label: "Kunjungan", color: C.chip.purple.fg, bg: C.chip.purple.bg, to: "/spk?sec=riwayat" },
        { icon: "star", label: "Rapor", color: C.chip.success.fg, bg: C.chip.success.bg, to: "/spv-penilaian" },
        { icon: "bill", label: "Piutang", color: C.primary, bg: C.chip.danger.bg, to: "/piutang-semua" },
      ]} />
      <SectionHeader title="Tim sales, skor terendah dulu" />
      <Card>
        {!tim ? <Skeleton lines={3} /> : urut.length === 0 ? <Empty text="Belum ada data kunjungan bulan ini." /> : urut.map((r) => (
          <SummaryRow key={String(r.salesId)} icon="user" label={r.salesName} sub={`${r.area ?? "–"} • ${r.kunjungan} kunjungan`} value={String(r.skor)} tone={r.skor >= 70 ? C.status.success.fg : C.status.warning.fg} onPress={go("/spv-penilaian")} />
        ))}
      </Card>
    </>
  );
}

export function PpicHome() {
  const C = useColors();
  const router = useRouter();
  const r = useRekapBarang();
  return (
    <>
      <BarPerbarui />
      <SectionHeader title="Pasokan 30 hari terakhir" />
      <Card>
        {!r ? <Skeleton lines={3} /> : (
          <>
            <SummaryRow icon="cart" label="Diorder" value={angka(r.order)} />
            <SummaryRow icon="check" label="Terpenuhi" value={`${r.persen}%`} />
            <SummaryRow icon="lost" label="Belum tersupply" value={angka(r.kurang)} tone={C.status.warning.fg} onPress={() => router.push("/spk-orderan" as any)} />
          </>
        )}
      </Card>
      <QuickActions items={[
        { icon: "cart", label: "Orderan", color: C.cyan, bg: C.cyanSoft, to: "/crm-order" },
        { icon: "lost", label: "Lost Order", color: C.cyan, bg: C.cyanSoft, to: "/spk-orderan" },
        { icon: "box", label: "Produk", color: C.chip.info.fg, bg: C.chip.info.bg, to: "/laporan-produk" },
        { icon: "chart", label: "PCP", color: C.chip.purple.fg, bg: C.chip.purple.bg, to: "/laporan-pcp" },
      ]} />
      <SectionHeader title="Barang paling banyak kurang" />
      <Card>
        {!r ? <Skeleton lines={4} /> : r.barang.length === 0 ? <Empty text="Tidak ada barang kurang pada periode ini." /> : r.barang.slice(0, 15).map((b) => (
          <SummaryRow key={b.barang} icon="box" label={b.barang} sub={`${b.toko} toko • ${b.alasan}`} value={angka(b.kurang)} />
        ))}
      </Card>
    </>
  );
}
