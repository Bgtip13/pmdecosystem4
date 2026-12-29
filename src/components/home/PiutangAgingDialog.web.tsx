import { tgl } from "../../../convex/lib/tgl";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Dialog, EmptyState, Pill, WebButton } from "../desktop/ui";
import IOSSpinner from "../IOSSpinner";
import AppIcon from "../AppIcon";
import ErrorBoundary from "../ErrorBoundary";
import { A } from "../desktop/tokens";
import { HASIL_FU, WF_FU, fmtFuTime, fmtTagihanTgl, usePiutangAging, useStoreFollowups } from "./usePiutang";

const rp = (n?: number | null) =>
  n == null || isNaN(Number(n)) ? "–" : "Rp" + Math.round(Number(n)).toLocaleString("id-ID");
const AREA_TONE: Record<string, "red" | "blue" | "green" | "violet"> = { SOLO: "red", DIY: "blue", SEMARANG: "green", TAB: "violet" };
const HASIL_TONE: Record<string, "amber" | "green" | "blue" | "gray"> = { janji_bayar: "amber", lunas: "green", cicil: "blue", no_respon: "gray" };

type Props = { bucket: string | null; label: string; onClose: () => void };

// Popup 1 = daftar toko pada kategori umur (beserta rincian tagihan). Klik toko → Popup 2 = riwayat follow-up toko itu.
// Dibungkus ErrorBoundary: bila query gagal, tampil pesan di popup — halaman Beranda tidak ikut menjadi putih.
export default function PiutangAgingDialog(props: Props) {
  return (
    <ErrorBoundary
      fallback={(msg) => (
        <Dialog visible={!!props.bucket} onClose={props.onClose} title={props.label} icon="wallet" tone="red" width={520}>
          <EmptyState icon="info" title="Gagal memuat daftar toko" desc={msg} />
        </Dialog>
      )}
    >
      <Inner {...props} />
    </ErrorBoundary>
  );
}

function Inner({ bucket, label, onClose }: Props) {
  const rows = usePiutangAging(bucket);
  const [store, setStore] = useState<any | null>(null);

  const close = () => { setStore(null); onClose(); };

  return (
    <>
      <Dialog
        visible={!!bucket}
        onClose={close}
        title={label}
        subtitle={rows ? `${rows.length} toko • ketuk toko untuk melihat riwayat follow-up` : "Memuat…"}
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
              <Pressable key={r.key} onPress={() => setStore(r)} style={({ hovered }: any) => [s.item, hovered && s.itemHover]} accessibilityLabel={`Lihat follow-up ${r.storeName}`}>
                <View style={s.head}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={s.name} numberOfLines={1}>{r.storeName}</Text>
                    <Text style={s.meta}>{r.tagihan.length} tagihan • terlama {r.usiaMax} hari</Text>
                  </View>
                  <Pill text={r.area} tone={AREA_TONE[r.area] ?? "gray"} size="sm" />
                  <Text style={s.amount}>{rp(r.piutang)}</Text>
                  <AppIcon name="chevron" size={14} color={A.mutedSoft} />
                </View>
                <View style={s.rincian}>
                  {r.tagihan.map((t: any) => (
                    <View key={t.key} style={s.rRow}>
                      <Text style={[s.rCell, { flex: 1.2 }]} numberOfLines={1}>{fmtTagihanTgl(t.tanggal) || "tanpa tanggal"}</Text>
                      <Text style={[s.rCell, { width: 60 }]}>{t.usia} hari</Text>
                      <Text style={[s.rCell, { flex: 1, textAlign: "right" }]} numberOfLines={1}>Total {rp(t.total)}</Text>
                      <Text style={[s.rCell, { flex: 1, textAlign: "right" }]} numberOfLines={1}>Cicil {rp(t.cicil)}</Text>
                      <Text style={[s.rCell, s.rStrong, { flex: 1, textAlign: "right" }]} numberOfLines={1}>{rp(t.piutang)}</Text>
                    </View>
                  ))}
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </Dialog>

      <FollowupDialog store={store} onBack={() => setStore(null)} onCloseAll={close} />
    </>
  );
}

function FollowupDialog({ store, onBack, onCloseAll }: { store: any | null; onBack: () => void; onCloseAll: () => void }) {
  const router = useRouter();
  const fus = useStoreFollowups(store);
  const cocok = (fus ?? []).filter((f: any) => f.cocok);
  const lain = (fus ?? []).filter((f: any) => !f.cocok);

  const openFu = (taskId: string) => {
    onCloseAll();
    router.push(`/spk-detail/${taskId}` as any);
  };

  const renderFu = (f: any) => (
    <Pressable key={f.taskId} onPress={() => openFu(f.taskId)} style={({ hovered }: any) => [s.fu, hovered && s.fuHover]}>
      <Pill text={HASIL_FU[f.hasil] ?? f.hasil} tone={HASIL_TONE[f.hasil] ?? "gray"} size="sm" />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={s.fuText} numberOfLines={1}>
          {fmtFuTime(f.doneAt)}{f.doneByName ? ` • ${f.doneByName}` : ""}{f.promiseDate ? ` • janji ${tgl(f.promiseDate)}` : ""}
        </Text>
        {f.notes ? <Text style={s.fuNote} numberOfLines={2}>{f.notes}</Text> : null}
        {!f.cocok ? <Text style={s.fuNote}>Tagihan {fmtTagihanTgl(f.tanggal) || "–"} • {rp(f.piutang)}</Text> : null}
      </View>
      {f.workflowStatus ? <Text style={s.fuWf}>{WF_FU[f.workflowStatus] ?? f.workflowStatus}</Text> : null}
      <AppIcon name="chevron" size={14} color={A.mutedSoft} />
    </Pressable>
  );

  return (
    <ErrorBoundary
      fallback={(msg) => (
        <Dialog visible={!!store} onClose={onBack} title={store?.storeName ?? ""} icon="wallet" tone="red" width={560}>
          <EmptyState icon="info" title="Gagal memuat riwayat follow-up" desc={msg} />
        </Dialog>
      )}
    >
      <Dialog
        visible={!!store}
        onClose={onBack}
        title={store?.storeName ?? ""}
        subtitle={store ? `Riwayat follow-up • ${store.area} • ${store.tagihan.length} tagihan • ${rp(store.piutang)}` : undefined}
        icon="wallet"
        tone="red"
        width={620}
        footer={<WebButton label="Kembali ke daftar toko" variant="soft" size="sm" onPress={onBack} />}
      >
        {fus === undefined ? (
          <View style={s.pad}><IOSSpinner size="large" color={A.ink} /></View>
        ) : fus.length === 0 ? (
          <EmptyState icon="info" title="Belum ada riwayat follow-up" desc="Toko ini belum pernah di-follow up telemarketing." />
        ) : (
          <View style={{ gap: 14 }}>
            {cocok.length > 0 ? (
              <View style={{ gap: 6 }}>
                <Text style={s.sec}>Untuk tagihan di kategori ini</Text>
                {cocok.map(renderFu)}
              </View>
            ) : null}
            {lain.length > 0 ? (
              <View style={{ gap: 6 }}>
                <Text style={s.sec}>Follow-up tagihan lain toko ini</Text>
                {lain.map(renderFu)}
              </View>
            ) : null}
          </View>
        )}
      </Dialog>
    </ErrorBoundary>
  );
}

const s = StyleSheet.create({
  pad: { padding: 40, alignItems: "center" },
  item: { borderWidth: 1, borderColor: A.border, borderRadius: 12, padding: 12, gap: 8, backgroundColor: A.surface, cursor: "pointer" } as any,
  itemHover: { backgroundColor: A.surfaceAlt, borderColor: A.mutedSoft },
  head: { flexDirection: "row", alignItems: "center", gap: 10 },
  name: { fontSize: 13.5, fontWeight: "700", color: A.ink },
  meta: { fontSize: 11.5, color: A.muted, marginTop: 2 },
  amount: { fontSize: 13.5, fontWeight: "800", color: A.ink, minWidth: 96, textAlign: "right" },
  rincian: { gap: 4, borderTopWidth: 1, borderTopColor: A.borderSoft, paddingTop: 8 },
  rRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  rCell: { fontSize: 11.5, color: A.muted },
  rStrong: { color: A.ink, fontWeight: "700" },
  sec: { fontSize: 11, fontWeight: "800", color: A.muted, letterSpacing: 0.4, textTransform: "uppercase" },
  fu: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 10, backgroundColor: A.surfaceAlt, cursor: "pointer" } as any,
  fuHover: { backgroundColor: A.brandSoft },
  fuText: { fontSize: 12, color: A.inkSoft, fontWeight: "600" },
  fuNote: { fontSize: 11.5, color: A.muted, marginTop: 1 },
  fuWf: { fontSize: 11, color: A.muted },
});
