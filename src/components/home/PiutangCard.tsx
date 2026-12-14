import { useState } from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { Text } from "../AppText";
import { useRouter } from "expo-router";
import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { Card, CardLabel, Skeleton, compactRupiah, rupiah } from "./ui";
import PiutangDonut from "./PiutangDonut";
import PiutangAgingModal from "./PiutangAgingModal";
import { canSyncPiutang, fmtSynced, usePiutangAll } from "./usePiutang";
import { useColors, useStyles } from "../../lib/themeContext";
import type { Colors } from "../../lib/colors";

// Kartu "Piutang semua area" di Beranda HP. Menyembunyikan diri untuk peran yang tidak berhak.
export default function PiutangCard() {
  const C = useColors();
  const st = useStyles(createSt);
  const router = useRouter();
  const viewer = useQuery(api.users.viewer) as any;
  const { summary, syncing, error, sync } = usePiutangAll();
  const [picked, setPicked] = useState<{ key: string; label: string } | null>(null);

  if (summary === null) return null;
  const canSync = canSyncPiutang(viewer?.role);
  const areaColor: Record<string, string> = { SOLO: C.areaSolo, DIY: C.blueStrong, SEMARANG: C.status.success.fg, TAB: C.violet };
  const open = () => router.push("/piutang-semua" as any);

  return (
    <Card>
      <View style={st.rowBetween}>
        <CardLabel>PIUTANG SEMUA AREA</CardLabel>
        {canSync ? (
          <TouchableOpacity onPress={sync} disabled={syncing} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Text style={st.action}>{syncing ? "Menyinkron…" : "Sinkronkan"}</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {summary === undefined ? (
        <Skeleton lines={3} />
      ) : !summary.hasData ? (
        <Text style={st.empty}>
          Belum ada data piutang.{canSync ? " Tekan Sinkronkan untuk menarik dari sheet." : " Minta supervisor menyinkronkan."}
        </Text>
      ) : (
        <>
          <Text style={st.total}>{rupiah(summary.total)}</Text>
          <Text style={st.sub}>
            {summary.pelanggan} pelanggan • {summary.tagihan} tagihan • sinkron {fmtSynced(summary.syncedAt)}
          </Text>

          <View style={st.donutWrap}>
            <PiutangDonut
              size={150}
              stroke={22}
              track={C.divider}
              slices={summary.areas.map((a: any) => ({ key: a.area, value: a.piutang, color: areaColor[a.area] ?? C.primary }))}
            >
              <Text style={st.donutCenter}>100%</Text>
              <Text style={st.donutSub}>semua area</Text>
            </PiutangDonut>
          </View>

          <View style={{ marginTop: 4 }}>
            {summary.areas.map((a: any) => {
              const pct = summary.total > 0 ? (a.piutang / summary.total) * 100 : 0;
              return (
                <View key={a.area} style={st.legendRow}>
                  <View style={[st.dot, { backgroundColor: areaColor[a.area] ?? C.primary }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={st.areaName}>{a.area} <Text style={st.areaMeta}>• {pct.toFixed(1).replace(".", ",")}%</Text></Text>
                    <Text style={st.areaMeta}>{a.pelanggan} pelanggan • {a.tagihan} tagihan</Text>
                  </View>
                  <Text style={st.areaVal}>{compactRupiah(a.piutang)}</Text>
                </View>
              );
            })}
          </View>

          <View style={st.agingGrid}>
            {summary.aging.map((g: any, i: number) => (
              <TouchableOpacity key={g.key} style={st.agingCell} activeOpacity={0.7} onPress={() => setPicked({ key: g.key, label: g.label })}>
                <Text style={[st.agingVal, i >= 2 && g.piutang > 0 ? { color: i >= 4 ? C.status.danger.fg : C.status.warning?.fg ?? C.ink } : null]}>
                  {compactRupiah(g.piutang)}
                </Text>
                <Text style={st.agingLabel} numberOfLines={2}>{g.label}</Text>
                <Text style={st.agingMeta}>{g.tagihan} tagihan • lihat toko ›</Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity style={st.cta} onPress={open} activeOpacity={0.88}>
            <Text style={st.ctaText}>Lihat semua piutang ›</Text>
          </TouchableOpacity>
        </>
      )}
      {error ? <Text style={st.err}>{error}</Text> : null}
      <PiutangAgingModal bucket={picked?.key ?? null} label={picked?.label ?? ""} onClose={() => setPicked(null)} />
    </Card>
  );
}

const createSt = (C: Colors) =>
  StyleSheet.create({
    rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    action: { color: C.primary, fontSize: 13, fontWeight: "700" },
    total: { fontSize: 26, fontWeight: "800", color: C.ink, marginTop: 6, letterSpacing: -0.5 },
    sub: { fontSize: 12, color: C.inkMuted, marginTop: 3 },
    empty: { fontSize: 13, color: C.inkMuted, marginTop: 8, lineHeight: 19 },
    donutWrap: { alignItems: "center", marginTop: 14, marginBottom: 8 },
    donutCenter: { fontSize: 22, fontWeight: "800", color: C.ink, letterSpacing: -0.5 },
    donutSub: { fontSize: 11, color: C.inkMuted },
    legendRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 7, borderTopWidth: 1, borderTopColor: C.divider },
    dot: { width: 11, height: 11, borderRadius: 6 },
    areaName: { fontSize: 13, fontWeight: "700", color: C.ink },
    areaVal: { fontSize: 13, fontWeight: "800", color: C.ink },
    areaMeta: { fontSize: 11.5, fontWeight: "500", color: C.inkMuted },
    agingGrid: { flexDirection: "row", flexWrap: "wrap", marginTop: 10, gap: 8 },
    agingCell: {
      width: "31.5%", flexGrow: 1, borderWidth: 1, borderColor: C.divider, borderRadius: 12,
      paddingVertical: 9, paddingHorizontal: 8,
    },
    agingVal: { fontSize: 13.5, fontWeight: "800", color: C.ink },
    agingLabel: { fontSize: 10.5, color: C.inkMuted, marginTop: 2, minHeight: 26 },
    agingMeta: { fontSize: 10, color: C.inkFaint, marginTop: 1 },
    cta: {
      marginTop: 12, backgroundColor: C.primary, borderRadius: 12, paddingVertical: 11, alignItems: "center",
    },
    ctaText: { color: C.onPrimary, fontSize: 14, fontWeight: "700" },
    err: { marginTop: 8, fontSize: 12, color: C.status.danger.fg },
  });
