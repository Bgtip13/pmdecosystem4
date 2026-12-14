import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { EmptyState, Panel, Pill, Skeleton, WebButton } from "../desktop/ui";
import { A } from "../desktop/tokens";
import PiutangDonut from "./PiutangDonut";
import PiutangAgingDialog from "./PiutangAgingDialog.web";
import { canSyncPiutang, fmtSynced, usePiutangAll } from "./usePiutang";

const rp = (n?: number | null) =>
  n == null || isNaN(Number(n)) ? "–" : "Rp" + Math.round(Number(n)).toLocaleString("id-ID");
function compactRp(n?: number | null) {
  if (n == null || isNaN(Number(n))) return "–";
  const v = Number(n);
  if (Math.abs(v) >= 1e9) return `Rp${(v / 1e9).toLocaleString("id-ID", { maximumFractionDigits: 2 })} M`;
  if (Math.abs(v) >= 1e6) return `Rp${(v / 1e6).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt`;
  return rp(v);
}

const AREA_COLOR: Record<string, string> = { SOLO: A.red, DIY: A.info, SEMARANG: A.green, TAB: A.violet };

// Kartu "Piutang semua area" di Beranda web. Menyembunyikan diri untuk peran yang tidak berhak.
export default function PiutangCard() {
  const router = useRouter();
  const viewer = useQuery(api.users.viewer) as any;
  const { summary, syncing, error, sync } = usePiutangAll();
  const [picked, setPicked] = useState<{ key: string; label: string } | null>(null);

  if (summary === null) return null;
  const canSync = canSyncPiutang(viewer?.role);

  return (
    <Panel
      title="Piutang semua area"
      sub={summary?.hasData ? `Sinkron ${fmtSynced(summary.syncedAt)}${summary.source ? ` • ${summary.source}` : ""}` : "Gabungan SOLO, DIY, SEMARANG, dan TAB"}
      right={
        <View style={s.actions}>
          {canSync ? <WebButton label={syncing ? "Menyinkron…" : "Sinkronkan"} icon="refresh" variant="soft" size="sm" disabled={syncing} onPress={sync} /> : null}
          <WebButton label="Lihat semua" variant="primary" size="sm" onPress={() => router.push("/piutang-semua" as any)} />
        </View>
      }
    >
      {summary === undefined ? (
        <Skeleton h={90} />
      ) : !summary.hasData ? (
        <EmptyState
          icon="wallet"
          title="Belum ada data piutang"
          desc={canSync ? "Tekan Sinkronkan untuk menarik data dari sheet." : "Minta supervisor menyinkronkan data piutang."}
        />
      ) : (
        <View style={s.grid}>
          <View style={s.colMain}>
            <Text style={s.label}>Total piutang</Text>
            <Text style={s.total}>{rp(summary.total)}</Text>
            <Text style={s.sub}>{summary.pelanggan} pelanggan • {summary.tagihan} tagihan</Text>
            <View style={s.agingGrid}>
              {summary.aging.map((g: any, i: number) => (
                <Pressable key={g.key} style={({ hovered }: any) => [s.agingCell, s.agingClick, hovered && s.agingHover]} onPress={() => setPicked({ key: g.key, label: g.label })} accessibilityLabel={`Lihat toko kategori ${g.label}`}>
                  <Text style={[s.agingVal, i >= 2 && g.piutang > 0 ? { color: i >= 4 ? A.red : A.orange } : null]} numberOfLines={1}>{compactRp(g.piutang)}</Text>
                  <Text style={s.agingLabel}>{g.label}</Text>
                  <Text style={s.agingMeta}>{g.tagihan} tagihan • lihat toko ›</Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={s.colAreas}>
            <PiutangDonut
              size={170}
              stroke={26}
              track={A.borderSoft}
              slices={summary.areas.map((a: any) => ({ key: a.area, value: a.piutang, color: AREA_COLOR[a.area] ?? A.brand }))}
            >
              <Text style={s.donutCenter}>100%</Text>
              <Text style={s.donutSub}>semua area</Text>
            </PiutangDonut>
            <View style={s.legend}>
              {summary.areas.map((a: any) => {
                const pct = summary.total > 0 ? (a.piutang / summary.total) * 100 : 0;
                return (
                  <View key={a.area} style={s.areaRow}>
                    <View style={[s.dot, { backgroundColor: AREA_COLOR[a.area] ?? A.brand }]} />
                    <Text style={s.areaName}>{a.area}</Text>
                    <Pill text={`${a.pelanggan} pelanggan`} tone="gray" size="sm" />
                    <Text style={s.areaPct}>{pct.toFixed(1).replace(".", ",")}%</Text>
                    <Text style={s.areaVal}>{compactRp(a.piutang)}</Text>
                  </View>
                );
              })}
            </View>
          </View>
        </View>
      )}
      {error ? <Text style={s.err}>{error}</Text> : null}
      <PiutangAgingDialog bucket={picked?.key ?? null} label={picked?.label ?? ""} onClose={() => setPicked(null)} />
    </Panel>
  );
}

const s = StyleSheet.create({
  actions: { flexDirection: "row", gap: 8, alignItems: "center" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 24 },
  colMain: { flexBasis: 320, flexGrow: 1, minWidth: 260 },
  colAreas: { flexBasis: 320, flexGrow: 1, minWidth: 260, gap: 16, alignItems: "center", justifyContent: "center" },
  legend: { alignSelf: "stretch", gap: 10 },
  dot: { width: 11, height: 11, borderRadius: 6 },
  donutCenter: { fontSize: 26, fontWeight: "800", color: A.ink, letterSpacing: -0.8 },
  donutSub: { fontSize: 11.5, color: A.muted },
  areaPct: { fontSize: 12.5, color: A.muted, fontWeight: "600", minWidth: 44, textAlign: "right" },
  label: { fontSize: 12.5, color: A.muted, fontWeight: "600" },
  total: { fontSize: 30, fontWeight: "800", color: A.ink, letterSpacing: -0.8, marginTop: 4 },
  sub: { fontSize: 12.5, color: A.muted, marginTop: 3 },
  agingGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 14 },
  agingCell: { flexBasis: 130, flexGrow: 1, borderWidth: 1, borderColor: A.border, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 10 },
  agingClick: { cursor: "pointer" } as any,
  agingHover: { backgroundColor: A.surfaceAlt, borderColor: A.mutedSoft },
  agingVal: { fontSize: 14, fontWeight: "800", color: A.ink },
  agingLabel: { fontSize: 11, color: A.muted, marginTop: 2 },
  agingMeta: { fontSize: 10.5, color: A.mutedSoft, marginTop: 1 },
  areaRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  areaName: { flex: 1, fontSize: 13.5, fontWeight: "700", color: A.ink },
  areaVal: { fontSize: 13.5, fontWeight: "800", color: A.ink },
  err: { marginTop: 10, fontSize: 12.5, color: A.red },
});
