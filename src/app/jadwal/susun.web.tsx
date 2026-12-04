import IOSSpinner from "../../components/IOSSpinner";
import { useState } from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import { useRouter } from "expo-router";
import DesktopShell from "../../components/desktop/DesktopShell";
import { Panel, Chip, WebButton, SearchField, EmptyState, Pill } from "../../components/desktop/ui";
import DatePickerModal from "../../components/DatePickerModal";
import AppIcon from "../../components/AppIcon";
import { A, FONT } from "../../components/desktop/tokens";
import {
  useSusun, fmtTanggal, fmtShort, addMonths, monthLabel, todayKeyWIB,
} from "../../components/jadwal/useSusun";

// ===== SUSUN JADWAL (WEB) =====
// Kiri: pilih tanggal + cari toko → masuk draf. Kanan: draf + susunan tersimpan.
// Terpisah dari "Toko luar jadwal" (toko dadakan satu-satu).
export default function SusunJadwalWeb() {
  const router = useRouter();
  const S = useSusun();
  const [calOpen, setCalOpen] = useState(false);
  const [moveTarget, setMoveTarget] = useState<{ kind: "draft" | "saved"; id: string; dateKey: string } | null>(null);
  const [notice, setNotice] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);

  const onAdd = (st: any) => {
    const err = S.addToDraft(st);
    setNotice(err ? { tone: "err", text: err } : null);
  };

  const onSave = async () => {
    const r = await S.save();
    setNotice({ tone: r.ok && !r.failed.length ? "ok" : "err", text: r.message });
  };

  const onPickMove = async (d: string) => {
    const t = moveTarget;
    setMoveTarget(null);
    if (!t) return;
    if (t.kind === "draft") S.moveDraft(t.id, d);
    else {
      const r = await S.geser(t.id, d);
      setNotice({ tone: r.ok ? "ok" : "err", text: r.message });
    }
  };

  const doDelete = async (id: string) => {
    const r = await S.hapus(id);
    setConfirmDel(null);
    setNotice({ tone: r.ok ? "ok" : "err", text: r.message });
  };

  if (S.viewer === undefined) {
    return (
      <DesktopShell active="jadwal" title="Susun Jadwal">
        <View style={{ padding: 40, alignItems: "center" }}><IOSSpinner size="large" /></View>
      </DesktopShell>
    );
  }
  if (!S.boleh) {
    return (
      <DesktopShell active="jadwal" title="Susun Jadwal">
        <EmptyState icon="lock" title="Menu ini untuk sales lapangan & supervisor" />
      </DesktopShell>
    );
  }

  const results = S.results ?? [];
  const searching = S.qDeb.length >= 2 && S.results === undefined;

  return (
    <DesktopShell
      active="jadwal"
      title="Susun Jadwal"
      subtitle="Susun rencana kunjungan sendiri — banyak toko, banyak tanggal, simpan sekaligus"
      right={<WebButton label="Kembali ke SPK Jadwal" icon="back" variant="ghost" onPress={() => router.push("/jadwal" as any)} />}
    >
      {notice ? (
        <View style={[s.notice, notice.tone === "ok" ? s.noticeOk : s.noticeErr]}>
          <AppIcon name={notice.tone === "ok" ? "check" : "warn"} size={13} color={notice.tone === "ok" ? A.green : A.red} style={{ marginRight: 7, marginTop: 2 }} />
          <Text style={[s.noticeText, { color: notice.tone === "ok" ? A.green : A.red }]}>{notice.text}</Text>
          <Pressable onPress={() => setNotice(null)}><AppIcon name="close" size={13} color={A.muted} /></Pressable>
        </View>
      ) : null}

      <View style={s.cols}>
        {/* ===== KIRI: cari toko ===== */}
        <View style={s.colL}>
          <Panel title="1 · Tambah toko ke tanggal" sub="Ganti tanggal kapan saja untuk toko berikutnya">
            <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
              <Pressable onPress={() => setCalOpen(true)} style={s.dateBtn}>
                <AppIcon name="calendar" size={14} color={A.ink} style={{ marginRight: 8 }} />
                <View>
                  <Text style={s.dateLabel}>TANGGAL TUJUAN</Text>
                  <Text style={s.dateValue}>{fmtTanggal(S.dk)}</Text>
                </View>
              </Pressable>
              <SearchField value={S.q} onChangeText={S.setQ} placeholder="Cari nama toko (min. 2 huruf)…" width={320} />
            </View>

            <View style={{ marginTop: 14 }}>
              {S.qDeb.length < 2 ? (
                <Text style={s.hint}>Ketik minimal 2 huruf nama toko. Toko yang sudah terjadwal / sudah dikunjungi bulan itu ditandai dan tidak bisa ditambah (1 toko 1 baris per bulan).</Text>
              ) : searching ? (
                <View style={{ padding: 24, alignItems: "center" }}><IOSSpinner size="small" /></View>
              ) : results.length === 0 ? (
                <EmptyState icon="store" title="Tidak ada toko yang cocok" desc="Tokonya belum terdaftar? Daftarkan lewat menu Toko Baru." />
              ) : (
                results.map((st: any) => {
                  const draftRow = S.inDraft(st._id);
                  const blocked = !!st.jadwalBulanIni || st.sudahDikunjungi;
                  return (
                    <View key={st._id} style={[s.item, blocked && { opacity: 0.6 }]}>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={s.itemName} numberOfLines={1}>{st.name}</Text>
                        <View style={s.chips}>
                          <Chip text={st.area} bg={A.surfaceAlt} fg={A.muted} />
                          {st.jadwalBulanIni ? <Chip text={`Sudah di jadwal ${fmtShort(st.jadwalBulanIni.dateKey)}`} bg={A.infoSoft} fg={A.info} /> : null}
                          {st.sudahDikunjungi ? <Chip text="Sudah dikunjungi" bg={A.redSoft} fg={A.red} /> : null}
                          {draftRow ? <Chip text={`Draf ${fmtShort(draftRow.dateKey)}`} bg={A.purpleSoft} fg={A.purple} /> : null}
                        </View>
                        {st.address ? <Text style={s.addr} numberOfLines={1}>{st.address}</Text> : null}
                      </View>
                      {blocked ? (
                        <Text style={s.blocked}>{st.jadwalBulanIni ? "Terjadwal" : "Selesai"}</Text>
                      ) : (
                        <WebButton
                          size="sm"
                          variant={draftRow ? "soft" : "primary"}
                          icon={draftRow ? "calendar" : "plus"}
                          label={draftRow ? "Pindah ke tanggal ini" : "Tambah"}
                          onPress={() => onAdd(st)}
                        />
                      )}
                    </View>
                  );
                })
              )}
            </View>
          </Panel>
        </View>

        {/* ===== KANAN: draf + tersimpan ===== */}
        <View style={s.colR}>
          <Panel
            title="2 · Draf"
            sub={S.draft.length ? `${S.draft.length} toko belum tersimpan` : "Belum ada toko di draf"}
            right={S.draft.length ? <WebButton size="sm" variant="ghost" label="Kosongkan" onPress={S.clearDraft} /> : null}
          >
            {S.draftByDate.length === 0 ? (
              <Text style={s.hint}>Tambahkan toko dari panel kiri.</Text>
            ) : (
              <>
                {S.draftByDate.map(([dk, items]) => (
                  <View key={dk} style={s.group}>
                    <Text style={s.groupTitle}>{fmtTanggal(dk)} · {items.length} toko</Text>
                    {items.map((it) => (
                      <View key={it.storeId} style={s.row}>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={s.rowName} numberOfLines={1}>{it.name}</Text>
                          <Text style={s.rowSub}>{it.area}</Text>
                        </View>
                        <WebButton size="sm" variant="ghost" icon="calendar" onPress={() => setMoveTarget({ kind: "draft", id: it.storeId, dateKey: it.dateKey })} />
                        <WebButton size="sm" variant="ghost" icon="close" onPress={() => S.removeDraft(it.storeId)} />
                      </View>
                    ))}
                  </View>
                ))}
                <View style={{ marginTop: 12 }}>
                  <WebButton
                    label={S.saving ? "Menyimpan…" : `Simpan jadwal (${S.draft.length} toko)`}
                    icon="save"
                    onPress={onSave}
                    disabled={S.saving}
                  />
                </View>
              </>
            )}
          </Panel>

          <View style={{ height: 16 }} />

          <Panel
            title="3 · Susunan tersimpan"
            sub="Bisa diubah tanggalnya atau dihapus sendiri selama masih “Belum”"
            right={
              <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                <WebButton size="sm" variant="ghost" icon="back" onPress={() => S.setMonthKey(addMonths(S.monthKey, -1))} />
                <Text style={s.monthText}>{monthLabel(S.monthKey)}</Text>
                <WebButton size="sm" variant="ghost" icon="chevron" onPress={() => S.setMonthKey(addMonths(S.monthKey, 1))} />
              </View>
            }
          >
            {S.saved === undefined ? (
              <View style={{ padding: 20, alignItems: "center" }}><IOSSpinner size="small" /></View>
            ) : S.savedByDate.length === 0 ? (
              <Text style={s.hint}>Belum ada jadwal susunan di bulan ini.</Text>
            ) : (
              S.savedByDate.map(([dk, rows]) => (
                <View key={dk} style={s.group}>
                  <Text style={s.groupTitle}>{fmtTanggal(dk)} · {rows.length} toko</Text>
                  {rows.map((r: any) => (
                    <View key={r._id} style={s.row}>
                      <Pressable style={{ flex: 1, minWidth: 0 }} onPress={() => router.push(`/jadwal/${r._id}?dk=${r.dateKey}` as any)}>
                        <Text style={s.rowName} numberOfLines={1}>{r.storeName}</Text>
                        <View style={{ flexDirection: "row", gap: 6, alignItems: "center", marginTop: 3 }}>
                          <Text style={s.rowSub}>{r.area}</Text>
                          <Pill
                            size="sm"
                            text={r.status === "DONE" ? "Selesai" : r.status === "ONGOING" ? "Berjalan" : r.lewat ? "Terlewat" : "Belum"}
                            tone={r.status === "DONE" ? "green" : r.status === "ONGOING" ? "amber" : r.lewat ? "red" : "gray"}
                          />
                        </View>
                      </Pressable>
                      {r.editable ? (
                        S.busyId === r._id ? <IOSSpinner size="small" /> : confirmDel === r._id ? (
                          <View style={{ flexDirection: "row", gap: 6 }}>
                            <WebButton size="sm" variant="danger" label="Hapus?" onPress={() => doDelete(r._id)} />
                            <WebButton size="sm" variant="ghost" label="Batal" onPress={() => setConfirmDel(null)} />
                          </View>
                        ) : (
                          <View style={{ flexDirection: "row", gap: 4 }}>
                            <WebButton size="sm" variant="ghost" icon="calendar" onPress={() => setMoveTarget({ kind: "saved", id: r._id, dateKey: r.dateKey })} />
                            <WebButton size="sm" variant="ghost" icon="trash" onPress={() => setConfirmDel(r._id)} />
                          </View>
                        )
                      ) : null}
                    </View>
                  ))}
                </View>
              ))
            )}
          </Panel>
        </View>
      </View>

      <DatePickerModal visible={calOpen} value={S.dk} minDate={todayKeyWIB()} onClose={() => setCalOpen(false)} onPick={(d: string) => { S.setDk(d); setCalOpen(false); }} />
      <DatePickerModal visible={!!moveTarget} value={moveTarget?.dateKey ?? S.dk} minDate={todayKeyWIB()} onClose={() => setMoveTarget(null)} onPick={onPickMove} />
    </DesktopShell>
  );
}

const s = StyleSheet.create({
  cols: { flexDirection: "row", flexWrap: "wrap", gap: 16, alignItems: "flex-start" },
  colL: { flexGrow: 1, flexBasis: 480, minWidth: 320 },
  colR: { flexGrow: 1, flexBasis: 420, minWidth: 320 },
  notice: { flexDirection: "row", alignItems: "flex-start", borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 14 },
  noticeOk: { backgroundColor: A.greenSoft, borderColor: A.greenBorder },
  noticeErr: { backgroundColor: A.redSoft, borderColor: "#F6C7C2" },
  noticeText: { flex: 1, fontSize: 12.5, fontWeight: "600", lineHeight: 19, fontFamily: FONT as any },
  dateBtn: { flexDirection: "row", alignItems: "center", backgroundColor: A.surfaceAlt, borderWidth: 1, borderColor: A.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 },
  dateLabel: { fontSize: 9.5, fontWeight: "800", color: A.muted, letterSpacing: 0.5, fontFamily: FONT as any },
  dateValue: { fontSize: 13.5, fontWeight: "800", color: A.ink, marginTop: 1, fontFamily: FONT as any },
  hint: { fontSize: 12.5, color: A.muted, lineHeight: 19, fontFamily: FONT as any },
  item: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 11, borderTopWidth: 1, borderTopColor: A.borderSoft },
  itemName: { fontSize: 14, fontWeight: "800", color: A.ink, fontFamily: FONT as any },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 5 },
  addr: { fontSize: 11.5, color: A.muted, marginTop: 4, fontFamily: FONT as any },
  blocked: { fontSize: 11.5, fontWeight: "800", color: A.muted, fontFamily: FONT as any },
  group: { borderWidth: 1, borderColor: A.border, borderRadius: 12, marginBottom: 10, overflow: "hidden" },
  groupTitle: { fontSize: 11.5, fontWeight: "900", color: A.ink, backgroundColor: A.headerRow, paddingHorizontal: 12, paddingVertical: 8, fontFamily: FONT as any },
  row: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingVertical: 9, borderTopWidth: 1, borderTopColor: A.borderSoft },
  rowName: { fontSize: 13.5, fontWeight: "800", color: A.ink, fontFamily: FONT as any },
  rowSub: { fontSize: 11, color: A.muted, fontFamily: FONT as any },
  monthText: { fontSize: 12.5, fontWeight: "800", color: A.ink, minWidth: 110, textAlign: "center", fontFamily: FONT as any },
});
