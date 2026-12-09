import { Modal, ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import { Text } from "../AppText";
import { useRouter } from "expo-router";
import IOSSpinner from "../IOSSpinner";
import { rupiah } from "./ui";
import { HASIL_FU, WF_FU, fmtFuTime, usePiutangAging } from "./usePiutang";
import { useColors, useStyles } from "../../lib/themeContext";
import type { Colors } from "../../lib/colors";

// Daftar toko pada satu kategori umur piutang (HP). Baris follow-up = shortcut ke riwayat
// follow-up tagihan itu (cocok berdasarkan nama toko + nominal piutang).
export default function PiutangAgingModal({ bucket, label, onClose }: { bucket: string | null; label: string; onClose: () => void }) {
  const C = useColors();
  const st = useStyles(createSt);
  const router = useRouter();
  const rows = usePiutangAging(bucket);
  const sudah = (rows ?? []).filter((r) => r.followups.length > 0).length;

  const hasilColor = (h: string) =>
    h === "lunas" ? C.status.success.fg : h === "janji_bayar" ? C.status.warning?.fg ?? C.ink : h === "cicil" ? C.blueStrong : C.inkMuted;

  const openFu = (taskId: string) => {
    onClose();
    router.push(`/spk-detail/${taskId}` as any);
  };

  return (
    <Modal visible={!!bucket} animationType="slide" transparent onRequestClose={onClose}>
      <View style={st.backdrop}>
        <View style={st.sheet}>
          <View style={st.head}>
            <View style={{ flex: 1 }}>
              <Text style={st.title}>{label}</Text>
              <Text style={st.sub}>{rows ? `${rows.length} tagihan • ${sudah} sudah ada follow-up` : "Memuat…"}</Text>
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Text style={st.close}>Tutup</Text>
            </TouchableOpacity>
          </View>

          {rows === undefined ? (
            <View style={st.pad}><IOSSpinner size="large" color={C.primary} /></View>
          ) : rows.length === 0 ? (
            <Text style={st.empty}>Belum ada tagihan pada kategori umur ini.</Text>
          ) : (
            <ScrollView contentContainerStyle={{ padding: 16, gap: 10 }}>
              {rows.map((r: any) => (
                <View key={r.key} style={st.item}>
                  <View style={st.itemHead}>
                    <View style={{ flex: 1 }}>
                      <Text style={st.name} numberOfLines={2}>{r.storeName}</Text>
                      <Text style={st.meta}>{r.area} • {r.usia ? `${r.usia} hari` : "usia –"}</Text>
                    </View>
                    <Text style={st.amount}>{rupiah(r.piutang)}</Text>
                  </View>
                  {r.followups.length === 0 ? (
                    <Text style={st.none}>Belum ada riwayat follow-up untuk tagihan ini.</Text>
                  ) : (
                    r.followups.map((f: any) => (
                      <TouchableOpacity key={f.taskId} style={st.fu} onPress={() => openFu(f.taskId)} activeOpacity={0.7}>
                        <View style={{ flex: 1 }}>
                          <Text style={[st.fuHasil, { color: hasilColor(f.hasil) }]}>
                            {HASIL_FU[f.hasil] ?? f.hasil}{f.workflowStatus ? ` • ${WF_FU[f.workflowStatus] ?? f.workflowStatus}` : ""}
                          </Text>
                          <Text style={st.fuMeta} numberOfLines={1}>
                            {fmtFuTime(f.doneAt)}{f.doneByName ? ` • ${f.doneByName}` : ""}{f.promiseDate ? ` • janji ${f.promiseDate}` : ""}
                          </Text>
                          {f.notes ? <Text style={st.fuMeta} numberOfLines={1}>{f.notes}</Text> : null}
                        </View>
                        <Text style={st.chev}>›</Text>
                      </TouchableOpacity>
                    ))
                  )}
                </View>
              ))}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

const createSt = (C: Colors) =>
  StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
    sheet: { maxHeight: "88%", backgroundColor: C.bg ?? "#fff", borderTopLeftRadius: 20, borderTopRightRadius: 20, overflow: "hidden" } as any,
    head: { flexDirection: "row", alignItems: "center", gap: 12, padding: 16, borderBottomWidth: 1, borderBottomColor: C.divider },
    title: { fontSize: 16, fontWeight: "800", color: C.ink },
    sub: { fontSize: 12, color: C.inkMuted, marginTop: 2 },
    close: { color: C.primary, fontSize: 14, fontWeight: "700" },
    pad: { padding: 40, alignItems: "center" },
    empty: { padding: 24, fontSize: 13, color: C.inkMuted },
    item: { borderWidth: 1, borderColor: C.divider, borderRadius: 14, padding: 12, gap: 8 },
    itemHead: { flexDirection: "row", alignItems: "center", gap: 10 },
    name: { fontSize: 14, fontWeight: "700", color: C.ink },
    meta: { fontSize: 11.5, color: C.inkMuted, marginTop: 2 },
    amount: { fontSize: 14, fontWeight: "800", color: C.ink },
    none: { fontSize: 12, color: C.inkFaint },
    fu: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 10, backgroundColor: C.divider },
    fuHasil: { fontSize: 12.5, fontWeight: "700" },
    fuMeta: { fontSize: 11.5, color: C.inkMuted, marginTop: 1 },
    chev: { fontSize: 20, color: C.inkFaint },
  });
