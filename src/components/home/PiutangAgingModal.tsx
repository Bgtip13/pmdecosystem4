import { tgl } from "../../../convex/lib/tgl";
import { useState } from "react";
import { Modal, ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import { Text } from "../AppText";
import { useRouter } from "expo-router";
import IOSSpinner from "../IOSSpinner";
import ErrorBoundary from "../ErrorBoundary";
import { rupiah } from "./ui";
import { HASIL_FU, WF_FU, fmtFuTime, fmtTagihanTgl, usePiutangAging, useStoreFollowups } from "./usePiutang";
import { useColors, useStyles } from "../../lib/themeContext";
import type { Colors } from "../../lib/colors";

type Props = { bucket: string | null; label: string; onClose: () => void };

// Popup 1 = daftar toko pada kategori umur (beserta rincian tagihan). Ketuk toko → Popup 2 = riwayat follow-up toko itu.
// Dibungkus ErrorBoundary supaya query yang gagal tidak membuat layar putih.
export default function PiutangAgingModal(props: Props) {
  const st = useStyles(createSt);
  return (
    <ErrorBoundary
      fallback={(msg) => (
        <Modal visible={!!props.bucket} animationType="slide" transparent onRequestClose={props.onClose}>
          <View style={st.backdrop}>
            <View style={st.sheet}>
              <View style={st.head}>
                <View style={{ flex: 1 }}>
                  <Text style={st.title}>{props.label}</Text>
                  <Text style={st.sub}>Gagal memuat: {msg}</Text>
                </View>
                <TouchableOpacity onPress={props.onClose}><Text style={st.close}>Tutup</Text></TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      )}
    >
      <Inner {...props} />
    </ErrorBoundary>
  );
}

function Inner({ bucket, label, onClose }: Props) {
  const st = useStyles(createSt);
  const C = useColors();
  const rows = usePiutangAging(bucket);
  const [store, setStore] = useState<any | null>(null);
  const close = () => { setStore(null); onClose(); };

  return (
    <>
      <Modal visible={!!bucket && !store} animationType="slide" transparent onRequestClose={close}>
        <View style={st.backdrop}>
          <View style={st.sheet}>
            <View style={st.head}>
              <View style={{ flex: 1 }}>
                <Text style={st.title}>{label}</Text>
                <Text style={st.sub}>{rows ? `${rows.length} toko • ketuk toko untuk riwayat follow-up` : "Memuat…"}</Text>
              </View>
              <TouchableOpacity onPress={close} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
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
                  <TouchableOpacity key={r.key} style={st.item} onPress={() => setStore(r)} activeOpacity={0.7}>
                    <View style={st.itemHead}>
                      <View style={{ flex: 1 }}>
                        <Text style={st.name} numberOfLines={2}>{r.storeName}</Text>
                        <Text style={st.meta}>{r.area} • {r.tagihan.length} tagihan • terlama {r.usiaMax} hari</Text>
                      </View>
                      <Text style={st.amount}>{rupiah(r.piutang)}</Text>
                      <Text style={st.chev}>›</Text>
                    </View>
                    <View style={st.rincian}>
                      {r.tagihan.map((t: any) => (
                        <View key={t.key} style={st.rRow}>
                          <Text style={st.rMeta}>{fmtTagihanTgl(t.tanggal) || "tanpa tanggal"} • {t.usia} hari</Text>
                          <Text style={st.rAmt}>{rupiah(t.piutang)}</Text>
                        </View>
                      ))}
                    </View>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      <FollowupModal store={store} onBack={() => setStore(null)} onCloseAll={close} />
    </>
  );
}

function FollowupModal({ store, onBack, onCloseAll }: { store: any | null; onBack: () => void; onCloseAll: () => void }) {
  const C = useColors();
  const st = useStyles(createSt);
  const router = useRouter();
  const fus = useStoreFollowups(store);
  const cocok = (fus ?? []).filter((f: any) => f.cocok);
  const lain = (fus ?? []).filter((f: any) => !f.cocok);

  const hasilColor = (h: string) =>
    h === "lunas" ? C.status.success.fg : h === "janji_bayar" ? C.status.warning?.fg ?? C.ink : h === "cicil" ? C.blueStrong : C.inkMuted;

  const openFu = (taskId: string) => {
    onCloseAll();
    router.push(`/spk-detail/${taskId}` as any);
  };

  const renderFu = (f: any) => (
    <TouchableOpacity key={f.taskId} style={st.fu} onPress={() => openFu(f.taskId)} activeOpacity={0.7}>
      <View style={{ flex: 1 }}>
        <Text style={[st.fuHasil, { color: hasilColor(f.hasil) }]}>
          {HASIL_FU[f.hasil] ?? f.hasil}{f.workflowStatus ? ` • ${WF_FU[f.workflowStatus] ?? f.workflowStatus}` : ""}
        </Text>
        <Text style={st.fuMeta} numberOfLines={1}>
          {fmtFuTime(f.doneAt)}{f.doneByName ? ` • ${f.doneByName}` : ""}{f.promiseDate ? ` • janji ${tgl(f.promiseDate)}` : ""}
        </Text>
        {f.notes ? <Text style={st.fuMeta} numberOfLines={2}>{f.notes}</Text> : null}
        {!f.cocok ? <Text style={st.fuMeta}>Tagihan {fmtTagihanTgl(f.tanggal) || "–"} • {rupiah(f.piutang)}</Text> : null}
      </View>
      <Text style={st.chev}>›</Text>
    </TouchableOpacity>
  );

  return (
    <ErrorBoundary
      fallback={(msg) => (
        <Modal visible={!!store} animationType="slide" transparent onRequestClose={onBack}>
          <View style={st.backdrop}>
            <View style={st.sheet}>
              <View style={st.head}>
                <View style={{ flex: 1 }}><Text style={st.title}>{store?.storeName}</Text><Text style={st.sub}>Gagal memuat: {msg}</Text></View>
                <TouchableOpacity onPress={onBack}><Text style={st.close}>Kembali</Text></TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      )}
    >
      <Modal visible={!!store} animationType="slide" transparent onRequestClose={onBack}>
        <View style={st.backdrop}>
          <View style={st.sheet}>
            <View style={st.head}>
              <TouchableOpacity onPress={onBack} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <Text style={st.close}>‹ Kembali</Text>
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <Text style={st.title} numberOfLines={2}>{store?.storeName}</Text>
                <Text style={st.sub}>Riwayat follow-up • {store?.area} • {rupiah(store?.piutang)}</Text>
              </View>
            </View>

            {fus === undefined ? (
              <View style={st.pad}><IOSSpinner size="large" color={C.primary} /></View>
            ) : fus.length === 0 ? (
              <Text style={st.empty}>Toko ini belum pernah di-follow up telemarketing.</Text>
            ) : (
              <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
                {cocok.length > 0 ? (
                  <View style={{ gap: 8 }}>
                    <Text style={st.sec}>Untuk tagihan di kategori ini</Text>
                    {cocok.map(renderFu)}
                  </View>
                ) : null}
                {lain.length > 0 ? (
                  <View style={{ gap: 8 }}>
                    <Text style={st.sec}>Follow-up tagihan lain toko ini</Text>
                    {lain.map(renderFu)}
                  </View>
                ) : null}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </ErrorBoundary>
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
    rincian: { gap: 4, borderTopWidth: 1, borderTopColor: C.divider, paddingTop: 8 },
    rRow: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
    rMeta: { fontSize: 11.5, color: C.inkMuted },
    rAmt: { fontSize: 11.5, fontWeight: "700", color: C.ink },
    sec: { fontSize: 11, fontWeight: "800", color: C.inkMuted, letterSpacing: 0.4, textTransform: "uppercase" },
    fu: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 10, backgroundColor: C.divider },
    fuHasil: { fontSize: 12.5, fontWeight: "700" },
    fuMeta: { fontSize: 11.5, color: C.inkMuted, marginTop: 1 },
    chev: { fontSize: 20, color: C.inkFaint },
  });
