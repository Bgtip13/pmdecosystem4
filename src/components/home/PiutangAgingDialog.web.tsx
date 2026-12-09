import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Dialog, EmptyState, Pill } from "../desktop/ui";
import IOSSpinner from "../IOSSpinner";
import AppIcon from "../AppIcon";
import { A } from "../desktop/tokens";
import { HASIL_FU, WF_FU, fmtFuTime, usePiutangAging } from "./usePiutang";

const rp = (n?: number | null) =>
  n == null || isNaN(Number(n)) ? "–" : "Rp" + Math.round(Number(n)).toLocaleString("id-ID");
const AREA_TONE: Record<string, "red" | "blue" | "green" | "violet"> = { SOLO: "red", DIY: "blue", SEMARANG: "green", TAB: "violet" };
const HASIL_TONE: Record<string, "orange" | "green" | "blue" | "gray"> = { janji_bayar: "orange", lunas: "green", cicil: "blue", no_respon: "gray" };

// Popup daftar toko pada satu kategori umur piutang. Setiap baris follow-up adalah shortcut
// ke riwayat follow-up tagihan itu (cocok berdasarkan nama toko + nominal piutang).
export default function PiutangAgingDialog({ bucket, label, onClose }: { bucket: string | null; label: string; onClose: () => void }) {
  const router = useRouter();
  const rows = usePiutangAging(bucket);
  const sudah = (rows ?? []).filter((r) => r.followups.length > 0).length;

  const openFu = (taskId: string) => {
    onClose();
    router.push(`/spk-detail/${taskId}` as any);
  };

  return (
    <Dialog
      visible={!!bucket}
      onClose={onClose}
      title={label}
      subtitle={rows ? `${rows.length} tagihan • ${sudah} sudah ada follow-up` : "Memuat…"}
      icon="wallet"
      tone="red"
      width={720}
    >
      {rows === undefined ? (
        <View style={s.pad}><IOSSpinner size="large" color={A.ink} /></View>
      ) : rows.length === 0 ? (
        <EmptyState icon="wallet" title="Tidak ada tagihan" desc="Belum ada tagihan pada kategori umur ini." />
      ) : (
        <View style={{ gap: 10 }}>
          {rows.map((r: any) => (
            <View key={r.key} style={s.item}>
              <View style={s.head}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={s.name} numberOfLines={1}>{r.storeName}</Text>
                  <Text style={s.meta}>{r.usia ? `${r.usia} hari` : "usia –"}{r.tanggal ? ` • tagihan ${r.tanggal}` : ""}</Text>
                </View>
                <Pill text={r.area} tone={AREA_TONE[r.area] ?? "gray"} size="sm" />
                <Text style={s.amount}>{rp(r.piutang)}</Text>
              </View>

              {r.followups.length === 0 ? (
                <Text style={s.none}>Belum ada riwayat follow-up untuk tagihan ini.</Text>
              ) : (
                <View style={s.fuList}>
                  {r.followups.map((f: any) => (
                    <Pressable key={f.taskId} onPress={() => openFu(f.taskId)} style={({ hovered }: any) => [s.fu, hovered && s.fuHover]}>
                      <Pill text={HASIL_FU[f.hasil] ?? f.hasil} tone={HASIL_TONE[f.hasil] ?? "gray"} size="sm" />
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={s.fuText} numberOfLines={1}>
                          {fmtFuTime(f.doneAt)}{f.doneByName ? ` • ${f.doneByName}` : ""}
                          {f.promiseDate ? ` • janji ${f.promiseDate}` : ""}
                        </Text>
                        {f.notes ? <Text style={s.fuNote} numberOfLines={1}>{f.notes}</Text> : null}
                      </View>
                      {f.workflowStatus ? <Text style={s.fuWf}>{WF_FU[f.workflowStatus] ?? f.workflowStatus}</Text> : null}
                      <AppIcon name="chevron" size={14} color={A.mutedSoft} />
                    </Pressable>
                  ))}
                </View>
              )}
            </View>
          ))}
        </View>
      )}
    </Dialog>
  );
}

const s = StyleSheet.create({
  pad: { padding: 40, alignItems: "center" },
  item: { borderWidth: 1, borderColor: A.border, borderRadius: 12, padding: 12, gap: 8, backgroundColor: A.surface },
  head: { flexDirection: "row", alignItems: "center", gap: 10 },
  name: { fontSize: 13.5, fontWeight: "700", color: A.ink },
  meta: { fontSize: 11.5, color: A.muted, marginTop: 2 },
  amount: { fontSize: 13.5, fontWeight: "800", color: A.ink, minWidth: 96, textAlign: "right" },
  none: { fontSize: 12, color: A.mutedSoft },
  fuList: { gap: 6 },
  fu: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 10, backgroundColor: A.surfaceAlt, cursor: "pointer" } as any,
  fuHover: { backgroundColor: A.brandSoft },
  fuText: { fontSize: 12, color: A.inkSoft, fontWeight: "600" },
  fuNote: { fontSize: 11.5, color: A.muted, marginTop: 1 },
  fuWf: { fontSize: 11, color: A.muted },
});
