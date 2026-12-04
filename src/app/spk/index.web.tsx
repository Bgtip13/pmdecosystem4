import IOSSpinner from "../../components/IOSSpinner";
import { useState } from "react";
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView } from "react-native";
import { useRouter } from "expo-router";
import { useQuery, useAction, useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import DesktopShell from "../../components/desktop/DesktopShell";
import { Kpi, Panel, Chip } from "../../components/desktop/ui";
import { A } from "../../components/desktop/tokens";
import { SpkStatusBadge, normalizeWf } from "../../components/SpkWorkflow";
import AppIcon from "../../components/AppIcon";
import VoidReasonModal from "../../components/VoidReasonModal";
import { theme } from "../../lib/theme";
import { toFriendlyError } from "../../lib/msg";
import { isOwnerLike } from "../../lib/roles";

const { colors: C, radius: R } = theme;
const RED = C.primary;
const GRAY = C.inkMuted;
const GREEN = C.role.owner;
const ORANGE = C.role.telemarketing;
const BLUE = C.status.info.fg;

const AREA_BG: any = { SOLO: C.chip.danger.bg, DIY: C.chip.info.bg, SEMARANG: C.chip.success.bg };
const AREA_TX: any = { SOLO: C.chip.danger.fg, DIY: C.chip.info.fg, SEMARANG: C.chip.success.fg };

const HASIL_P: any = { janji_bayar: "Janji bayar", lunas: "Lunas", cicil: "Cicil", no_respon: "No respon" };
const HASIL_O: any = { order_masuk: "Order masuk", order_tambah: "Order tambah", tidak_order: "Tidak order", no_respon: "No respon" };
const REASON_LABEL: any = {
  stok_cukup: "Stok cukup", baru_order: "Baru order trip lalu", kalah_harga: "Kalah harga",
  harga_dipelajari: "Harga dipelajari", owner_tidak_ada: "Owner tidak ada", piutang: "Ada piutang",
};

const rupiah = (n: any) => (n == null || isNaN(n) ? "-" : "Rp" + Number(n).toLocaleString("id-ID"));
const tanggal = (v: any) => {
  if (!v) return "-";
  const d = new Date(v);
  return isNaN(d.getTime()) ? String(v) : d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
};

type Row = { key: string; kind: "p" | "o"; id: string; t: any };

export default function SpkAdminWeb() {
  const router = useRouter();
  const viewer = useQuery(api.users.viewer) as any;
  const role = viewer?.role;
  const isSuper = role === "supervisor";
  const isTele = role === "telemarketing";
  const isOwner = isOwnerLike(role);
  const bolehLihat = isSuper || isTele || isOwner;

  const [jenis, setJenis] = useState<"all" | "p" | "o">("all");
  const [wfQ, setWfQ] = useState<"ALL" | "OPEN" | "INPG">("ALL");
  const [areaQ, setAreaQ] = useState<"ALL" | "SOLO" | "DIY" | "SEMARANG">("ALL");
  const [q, setQ] = useState("");
  const [pilih, setPilih] = useState(false);
  const [terpilih, setTerpilih] = useState<Set<string>>(new Set());
  const [konfirmasi, setKonfirmasi] = useState(false);
  const [busy, setBusy] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [notice, setNotice] = useState<{ tone: "ok" | "err"; text: string } | null>(null);

  // Area hanya dikirim supervisor (telemarketing sudah dibatasi area-nya di server)
  const areaArg = isSuper && areaQ !== "ALL" ? { area: areaQ } : {};

  const piu = useQuery(api.piutang.listActive, bolehLihat ? (areaArg as any) : "skip") as any;
  const ord = useQuery(api.orderFollowups.listActive, bolehLihat ? (areaArg as any) : "skip") as any;

  const syncPiutang = useAction(api.piutang.manualSync);
  const ensureOrder = useMutation(api.orderFollowups.ensureToday);
  const closePiutang = useMutation(api.piutang.supervisorCloseTask);
  const closeOrder = useMutation(api.orderFollowups.supervisorCloseTask);
  const voidPiutangMany = useMutation(api.piutang.supervisorVoidMany);
  const voidOrderMany = useMutation(api.orderFollowups.supervisorVoidMany);
  // VOID: modal alasan. ids = tugas yang akan di-VOID
  const [voidReq, setVoidReq] = useState<{ kind: "p" | "o"; ids: string[]; label: string; bulk: boolean } | null>(null);
  const [voidBusy, setVoidBusy] = useState(false);

  const back = () => { if (router.canGoBack()) router.back(); else router.replace("/beranda" as any); };

  if (!viewer) {
    return <View style={sty.center}><IOSSpinner size="large" color={RED} /></View>;
  }

  if (!bolehLihat) {
    return (
      <DesktopShell active="spk" title="SPK" subtitle="Menu kerja kamu">
        <Panel icon="clipboard" title="SPK Sales hanya tersedia di aplikasi HP">
          <Text style={sty.muted}>
            Layar SPK Sales (check-in toko, isi SPK, foto) dirancang untuk dipakai di HP saat di lapangan.
            Di web ini yang tersedia adalah antrean SPK Admin untuk supervisor & telemarketing.
          </Text>
          <TouchableOpacity style={sty.btnGhost} onPress={() => router.replace("/beranda" as any)}>
            <Text style={sty.btnGhostText}>Kembali ke Dashboard</Text>
          </TouchableOpacity>
        </Panel>
      </DesktopShell>
    );
  }

  const loading = piu === undefined || ord === undefined;

  // ===== Gabung piutang + orderan jadi satu tabel =====
  const allRows: Row[] = [
    ...((piu ?? []) as any[]).map((t) => ({ key: "p:" + String(t._id), kind: "p" as const, id: String(t._id), t })),
    ...((ord ?? []) as any[]).map((t) => ({ key: "o:" + String(t._id), kind: "o" as const, id: String(t._id), t })),
  ];

  const wfOf = (t: any) => normalizeWf(t?.workflowStatus);

  const countBy = (arr: any[], wf: string) => arr.filter((t) => wfOf(t) === wf).length;
  const kpi = {
    total: allRows.length,
    open: countBy(piu ?? [], "OPEN") + countBy(ord ?? [], "OPEN"),
    inpg: countBy(piu ?? [], "INPG") + countBy(ord ?? [], "INPG"),
    pOpen: countBy(piu ?? [], "OPEN"),
    pInpg: countBy(piu ?? [], "INPG"),
    oOpen: countBy(ord ?? [], "OPEN"),
    oInpg: countBy(ord ?? [], "INPG"),
  };

  const needle = q.trim().toLowerCase();
  const rows = allRows
    .filter((r) => (jenis === "all" ? true : r.kind === jenis))
    .filter((r) => (wfQ === "ALL" ? true : wfOf(r.t) === wfQ))
    .filter((r) => (needle ? String(r.t.storeName ?? "").toLowerCase().includes(needle) : true))
    .sort((a, b) =>
      String(a.t.storeName ?? "").localeCompare(String(b.t.storeName ?? "")) ||
      a.kind.localeCompare(b.kind)
    );

  // Aturan anti-campur: centang hanya aktif kalau sudah pilih Piutang atau Orderan
  const bolehCentang = pilih && jenis !== "all";
  // Dipilih untuk CLSD (hanya INPG) atau VOID (OPEN + INPG)
  const bisaDipilih = (r: Row) => bolehCentang && (wfOf(r.t) === "INPG" || wfOf(r.t) === "OPEN");
  const nTerpilih = Array.from(terpilih).length;

  const toggle = (r: Row) =>
    setTerpilih((prev) => {
      const next = new Set(prev);
      if (next.has(r.key)) next.delete(r.key);
      else next.add(r.key);
      return next;
    });

  const pilihSemuaInpg = () => {
    const next = new Set(terpilih);
    rows.filter(canSelectInline).forEach((r) => next.add(r.key));
    setTerpilih(next);
  };
  function canSelectInline(r: Row) {
    return bolehCentang && (wfOf(r.t) === "INPG" || wfOf(r.t) === "OPEN");
  }
  // Hitungan per aksi dari baris yang dicentang
  const pickedRows = rows.filter((r) => terpilih.has(r.key));
  const nClsd = pickedRows.filter((r) => wfOf(r.t) === "INPG").length;
  const nVoid = pickedRows.length;

  const onSync = async () => {
    setSyncing(true);
    setNotice(null);
    try {
      const r1: any = await syncPiutang();
      const r2: any = await ensureOrder({});
      setNotice({
        tone: "ok",
        text: `Piutang: ${r1?.inserted ?? 0} tugas masuk, ${r1?.deleted ?? 0} lama diganti. Orderan: ${r2?.added ?? 0} baru, ${r2?.skipped ?? 0} dilewati (sumber kunjungan ${r2?.source ?? "-"}).`,
      });
    } catch (e: any) {
      setNotice({ tone: "err", text: toFriendlyError(e) });
    } finally {
      setSyncing(false);
    }
  };

  const tutupSatu = async (r: Row) => {
    setBusy(true);
    setNotice(null);
    try {
      if (r.kind === "p") await closePiutang({ taskId: r.id as any });
      else await closeOrder({ taskId: r.id as any });
      setNotice({ tone: "ok", text: `"${r.t.storeName}" disetujui (CLSD) dan pindah ke Riwayat.` });
    } catch (e: any) {
      setNotice({ tone: "err", text: toFriendlyError(e) });
    } finally {
      setBusy(false);
    }
  };

  const openVoidSatu = (r: Row) =>
    setVoidReq({ kind: r.kind, ids: [r.id], bulk: false, label: `${r.kind === "p" ? "Piutang" : "Orderan"} "${r.t.storeName}"` });

  const openVoidMassal = () => {
    if (jenis === "all") return;
    const ids = pickedRows.filter((r) => r.kind === jenis).map((r) => r.id);
    if (!ids.length) return;
    setVoidReq({ kind: jenis, ids, bulk: true, label: `${ids.length} tugas ${jenis === "p" ? "piutang" : "orderan"}` });
  };

  const doVoid = async (reason: string) => {
    if (!voidReq) return;
    setVoidBusy(true);
    setNotice(null);
    try {
      const r: any = voidReq.kind === "p"
        ? await voidPiutangMany({ taskIds: voidReq.ids as any, reason })
        : await voidOrderMany({ taskIds: voidReq.ids as any, reason });
      setNotice({
        tone: "ok",
        text: `${r?.voided ?? voidReq.ids.length} tugas di-VOID${r?.skippedCount ? `, ${r.skippedCount} dilewati (sudah CLSD)` : ""}. Bisa dikembalikan dari Riwayat.`,
      });
      if (voidReq.bulk) { setTerpilih(new Set()); setPilih(false); }
      setVoidReq(null);
    } catch (e: any) {
      setNotice({ tone: "err", text: toFriendlyError(e) });
    } finally {
      setVoidBusy(false);
    }
  };

  const tutupMassal = async () => {
    // CLSD hanya menyentuh yang menunggu review (INPG); yang Belum dilewati
    const inpgKeys = new Set(rows.filter((r) => wfOf(r.t) === "INPG").map((r) => r.key));
    const keys = Array.from(terpilih)
      .filter((k) => (jenis === "p" ? k.startsWith("p:") : k.startsWith("o:")))
      .filter((k) => inpgKeys.has(k));
    if (keys.length === 0) return;
    setBusy(true);
    setKonfirmasi(false);
    setNotice(null);
    let ok = 0;
    let gagal = 0;
    for (const k of keys) {
      const id = k.slice(2);
      try {
        if (jenis === "p") await closePiutang({ taskId: id as any });
        else await closeOrder({ taskId: id as any });
        ok++;
      } catch {
        gagal++;
      }
    }
    setNotice({
      tone: gagal ? "err" : "ok",
      text: `${ok} tugas disetujui (CLSD)${gagal ? `, ${gagal} dilewati (bukan INPG / sudah CLSD).` : "."}`,
    });
    setTerpilih(new Set());
    setPilih(false);
    setBusy(false);
  };

  return (
    <DesktopShell
      active="spk"
      title="SPK Admin"
      subtitle={`Antrean follow-up piutang & orderan${isTele ? ` • area ${viewer.area ?? "-"}` : areaQ === "ALL" ? " • semua area" : ` • ${areaQ}`}`}
      right={
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <TouchableOpacity style={sty.btnGhostSm} onPress={() => router.push("/riwayat?tab=admin" as any)}>
            <AppIcon name="clock" size={13} color={A.inkSoft} style={{ marginRight: 5 }} />
            <Text style={sty.btnGhostSmText}>Riwayat</Text>
          </TouchableOpacity>
          {isSuper || isTele ? (
            <TouchableOpacity
              style={[sty.syncBtn, syncing && { opacity: 0.6 }]}
              onPress={onSync}
              disabled={syncing}
            >
              <AppIcon name="refresh" size={15} color="#fff" />
              <Text style={sty.syncBtnText}>{syncing ? "Menarik data…" : "Tarik Data Hari Ini"}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      }
    >
      {/* ===== KPI ===== */}
      <View style={sty.kpiRow}>
        <Kpi label="TOTAL TUGAS" value={String(kpi.total)} hint="piutang + orderan" />
        <Kpi label="BELUM DIKERJAKAN" value={String(kpi.open)} color={kpi.open > 0 ? ORANGE : GREEN} hint={`${kpi.pOpen} piutang · ${kpi.oOpen} orderan`} />
        <Kpi label="MENUNGGU REVIEW" value={String(kpi.inpg)} color={kpi.inpg > 0 ? BLUE : GREEN} hint={`${kpi.pInpg} piutang · ${kpi.oInpg} orderan`} />
        <Kpi label="DISETUJUI (CLSD)" value={String(kpi.total - kpi.open - kpi.inpg)} color={GREEN} hint="pindah ke Riwayat" />
      </View>

      {isOwner ? (
        <Text style={sty.hint}>
          Tampilan ini hanya untuk melihat (tanpa aksi) antrean orderan. Antrean piutang dibatasi untuk supervisor & telemarketing.
        </Text>
      ) : null}

      {notice ? (
        <View style={[sty.notice, notice.tone === "ok" ? sty.noticeOk : sty.noticeErr]}>
          <Text style={[sty.noticeText, { color: notice.tone === "ok" ? GREEN : RED }]}>{notice.text}</Text>
        </View>
      ) : null}

      {/* ===== FILTER ===== */}
      <View style={sty.toolbar}>
        <View style={sty.chipRow}>
          {([["all", "Semua"], ["p", "Piutang"], ["o", "Orderan"]] as any[]).map(([k, l]) => {
            const on = jenis === k;
            return (
              <TouchableOpacity key={k} style={[sty.chip, on && sty.chipOn]} onPress={() => { setJenis(k); setTerpilih(new Set()); }}>
                <Text style={[sty.chipText, on && sty.chipTextOn]}>{l}</Text>
              </TouchableOpacity>
            );
          })}
          <View style={sty.sep} />
          {([["ALL", "Semua status"], ["OPEN", `Belum (${kpi.open})`], ["INPG", `Menunggu review (${kpi.inpg})`]] as any[]).map(([k, l]) => {
            const on = wfQ === k;
            return (
              <TouchableOpacity key={k} style={[sty.chip, on && sty.chipOn]} onPress={() => setWfQ(k)}>
                <Text style={[sty.chipText, on && sty.chipTextOn]}>{l}</Text>
              </TouchableOpacity>
            );
          })}
          {isSuper ? (
            <>
              <View style={sty.sep} />
              {(["ALL", "SOLO", "DIY", "SEMARANG"] as any[]).map((a) => {
                const on = areaQ === a;
                return (
                  <TouchableOpacity key={a} style={[sty.chip, on && sty.chipOn]} onPress={() => setAreaQ(a)}>
                    <Text style={[sty.chipText, on && sty.chipTextOn]}>{a === "ALL" ? "Semua area" : a}</Text>
                  </TouchableOpacity>
                );
              })}
            </>
          ) : null}
        </View>

        <TextInput
          style={sty.search}
          placeholder="Cari nama toko…"
          placeholderTextColor="#98A2B3"
          value={q}
          onChangeText={setQ}
          autoCapitalize="none"
          autoCorrect={false}
        />
      </View>

      {/* ===== BAR MODE PILIH ===== */}
      <View style={sty.bulkBar}>
        {jenis === "all" ? (
          <Text style={sty.bulkHint}>Pilih filter <Text style={{ fontWeight: "900" }}>Piutang</Text> atau <Text style={{ fontWeight: "900" }}>Orderan</Text> dulu — supaya tidak tercampur dalam satu kali setujui.</Text>
        ) : konfirmasi ? (
          <>
            <Text style={sty.bulkCount}>Setujui {nClsd} tugas jadi CLSD?</Text>
            <TouchableOpacity style={[sty.btnGreen, busy && { opacity: 0.6 }]} onPress={tutupMassal} disabled={busy}>
              <Text style={sty.btnGreenText}>{busy ? "Memproses…" : "Ya, setujui"}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={sty.btnGhostSm} onPress={() => setKonfirmasi(false)}>
              <Text style={sty.btnGhostSmText}>Batal</Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <Text style={sty.bulkCount}>{nTerpilih} dipilih</Text>
            <TouchableOpacity style={sty.btnGhostSm} onPress={pilihSemuaInpg}>
              <Text style={sty.btnGhostSmText}>Pilih semua</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[sty.btnGreen, (nClsd === 0 || busy) && { opacity: 0.45 }]}
              onPress={() => setKonfirmasi(true)}
              disabled={nClsd === 0 || busy}
            >
              <AppIcon name="check" size={14} color="#fff" />
              <Text style={sty.btnGreenText}>CLSD ({nClsd})</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[sty.btnVoid, (nVoid === 0 || busy) && { opacity: 0.45 }]}
              onPress={openVoidMassal}
              disabled={nVoid === 0 || busy || !isSuper}
            >
              <AppIcon name="close" size={14} color="#fff" />
              <Text style={sty.btnGreenText}>VOID ({nVoid})</Text>
            </TouchableOpacity>
            {pilih ? (
              <TouchableOpacity style={sty.btnGhostSm} onPress={() => { setPilih(false); setTerpilih(new Set()); }}>
                <Text style={sty.btnGhostSmText}>Selesai</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity style={sty.btnOutline} onPress={() => setPilih(true)}>
                <Text style={sty.btnOutlineText}>Pilih</Text>
              </TouchableOpacity>
            )}
          </>
        )}
      </View>

      {/* ===== TABEL ===== */}
      <Panel
        icon="clipboard"
        title={`Daftar tugas (${rows.length})`}
        right={<Text style={sty.panelHint}>{loading ? "memuat…" : `ditampilkan dari ${allRows.length} tugas`}</Text>}
      >
        {loading ? (
          <IOSSpinner size="small" color={RED} />
        ) : rows.length === 0 ? (
          <View style={{ paddingVertical: 18, alignItems: "center" }}>
            <Text style={sty.muted}>Tidak ada tugas yang cocok dengan filter ini.</Text>
            {isSuper || isTele ? (
              <Text style={sty.hint}>Kalau sheet baru saja diubah, tekan "Tarik Data Hari Ini" di kanan atas.</Text>
            ) : null}
          </View>
        ) : (
          <>
            <View style={sty.thead}>
              <View style={{ width: 40 }} />
              <Text style={[sty.th, { width: 92 }]}>Jenis</Text>
              <Text style={[sty.th, { flex: 1.4 }]}>Toko</Text>
              <Text style={[sty.th, { flex: 1.2 }]}>Ringkasan</Text>
              <Text style={[sty.th, { width: 62, textAlign: "center" }]}>Status</Text>
              <Text style={[sty.th, { width: 150 }]}>Petugas / hasil</Text>
              <Text style={[sty.th, { width: 210, textAlign: "right" }]}>Aksi</Text>
            </View>

            {rows.map((r, i) => {
              const t = r.t;
              const wf = wfOf(t);
              const isP = r.kind === "p";
              const checked = terpilih.has(r.key);
              const bisa = bisaDipilih(r);

              const ringkas = isP
                ? `${rupiah(t.piutang ?? t.total)}${t.usia != null ? ` • ${t.usia} hari` : ""}${t.tanggal ? ` • tagihan ${tanggal(t.tanggal)}` : ""}`
                : (t.orderDetail?.ordered ?? t.ordered)
                  ? `Order ${(t.orderDetail?.jumlahProduk ?? (t.orderItems ?? []).length) || 0} produk${t.orderDetail?.totalQty ? ` • ${t.orderDetail.totalQty} pcs` : ""}`
                  : `Tidak order${t.visitReason ? ` • ${REASON_LABEL[t.visitReason] ?? t.visitReason}` : ""}`;

              const sub = isP
                ? null
                : `kunjungan ${t.visitDay || "H-1"} • ${t.salesName || "-"}${t.visitCount > 1 ? ` • ${t.visitCount}x` : ""}`;

              const petugas = isP
                ? (t.doneByName || (wf === "INPG" ? "-" : t.area ? "belum dikerjakan" : "-"))
                : (t.doneByName || (wf === "INPG" ? "-" : "belum dikerjakan"));
              const hasilLabel = wf === "INPG" ? (isP ? HASIL_P[t.hasil] : HASIL_O[t.hasil]) ?? t.hasil ?? "-" : null;

              return (
                <View key={r.key} style={[sty.trow, i === rows.length - 1 && sty.trowLast]}>
                  <View style={{ width: 40 }}>
                    {bolehCentang ? (
                      <TouchableOpacity
                        style={[sty.check, checked && sty.checkOn, !bisa && sty.checkOff]}
                        disabled={!bisa}
                        onPress={() => toggle(r)}
                      >
                        {checked ? <Text style={sty.checkMark}>✓</Text> : null}
                      </TouchableOpacity>
                    ) : null}
                  </View>

                  <View style={{ width: 92 }}>
                    <View style={[sty.typeChip, { backgroundColor: isP ? C.chip.danger.bg : C.chip.info.bg }]}>
                      <Text style={[sty.typeChipText, { color: isP ? C.chip.danger.fg : C.chip.info.fg }]}>
                        {isP ? "PIUTANG" : "ORDERAN"}
                      </Text>
                    </View>
                  </View>

                  <View style={{ flex: 1.4, paddingRight: 10 }}>
                    <Text style={sty.tName} numberOfLines={1}>{t.storeName}</Text>
                    {t.area ? (
                      <View style={{ marginTop: 4 }}>
                        <Chip text={t.area} bg={AREA_BG[t.area] ?? C.chip.neutral.bg} fg={AREA_TX[t.area] ?? C.chip.neutral.fg} />
                      </View>
                    ) : null}
                  </View>

                  <View style={{ flex: 1.2, paddingRight: 10 }}>
                    <Text style={sty.tVal} numberOfLines={2}>{ringkas}</Text>
                    {sub ? <Text style={sty.tSub} numberOfLines={1}>{sub}</Text> : null}
                    {!isP && (t.orderDetail?.ordered ?? t.ordered) ? (
                      <View style={sty.itemBox}>
                        {(t.orderDetail?.items ?? t.orderItems ?? []).length === 0 ? (
                          <Text style={sty.itemLine}>Rincian produk tidak tercatat di kunjungan.</Text>
                        ) : (
                          (t.orderDetail?.items ?? t.orderItems ?? []).map((it: any, k: number) => (
                            <Text key={k} style={sty.itemLine}>
                              {k + 1}. {it.product}{it.qty != null ? `  × ${it.qty}` : ""}
                            </Text>
                          ))
                        )}
                      </View>
                    ) : null}
                  </View>

                  <View style={{ width: 62, alignItems: "center" }}>
                    <SpkStatusBadge status={wf} />
                  </View>

                  <View style={{ width: 150, paddingRight: 8 }}>
                    <Text style={sty.tSub} numberOfLines={1}>{hasilLabel ? `Hasil: ${hasilLabel}` : petugas}</Text>
                    {hasilLabel ? <Text style={sty.tSub} numberOfLines={1}>oleh {petugas}</Text> : null}
                    {t.reviewNote ? <Text style={[sty.tSub, { color: "#5B21B6" }]} numberOfLines={1}>💬 {t.reviewNote}</Text> : null}
                  </View>

                  <View style={[sty.actCell, { width: 210 }]}>
                    <TouchableOpacity
                      style={sty.btnOutline}
                      onPress={() => router.push((isP ? (wf === "INPG" ? `/spk-detail/${t._id}` : `/spk/${t._id}`) : `/spk-detail-order/${t._id}`) as any)}
                    >
                      <Text style={sty.btnOutlineText}>{wf === "INPG" ? "Lihat bukti" : "Kerjakan"}</Text>
                    </TouchableOpacity>
                    {isSuper && wf === "INPG" ? (
                      <TouchableOpacity
                        style={[sty.btnGreen, busy && { opacity: 0.5 }]}
                        onPress={() => tutupSatu(r)}
                        disabled={busy}
                      >
                        <AppIcon name="check" size={13} color="#fff" />
                        <Text style={sty.btnGreenText}>Setujui</Text>
                      </TouchableOpacity>
                    ) : null}
                    {isSuper && (wf === "INPG" || wf === "OPEN") ? (
                      <TouchableOpacity style={[sty.btnVoid, busy && { opacity: 0.5 }]} onPress={() => openVoidSatu(r)} disabled={busy}>
                        <Text style={sty.btnGreenText}>VOID</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </View>
              );
            })}
          </>
        )}
      </Panel>

      <Text style={sty.footNote}>
        Aturan: tugas yang sudah diisi petugas masuk status <Text style={{ fontWeight: "900" }}>INPG</Text> dan menunggu
        persetujuan supervisor. Setelah disetujui jadi <Text style={{ fontWeight: "900" }}>CLSD</Text> dan pindah ke Riwayat.
        Tugas yang belum diisi (<Text style={{ fontWeight: "900" }}>OPEN</Text>) belum bisa disetujui. Supervisor bisa{" "}
        <Text style={{ fontWeight: "900" }}>VOID</Text> tugas Belum maupun INPG (alasan wajib); tugas VOID tidak dihitung di penilaian.
      </Text>

      <VoidReasonModal
        visible={!!voidReq}
        title="VOID tugas?"
        subtitle={voidReq ? `${voidReq.label} akan dibatalkan dan keluar dari antrean.` : undefined}
        busy={voidBusy}
        onClose={() => setVoidReq(null)}
        onConfirm={doVoid}
      />

      <TouchableOpacity style={sty.btnGhost} onPress={back} >
        <Text style={sty.btnGhostText}>Kembali</Text>
      </TouchableOpacity>
    </DesktopShell>
  );
}

const sty = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24, backgroundColor: A.page },
  muted: { fontSize: 13, color: A.muted },
  hint: { fontSize: 12, color: A.muted, marginTop: 8, fontStyle: "italic" },
  panelHint: { fontSize: 12, color: A.muted, fontWeight: "700" },

  kpiRow: { flexDirection: "row", flexWrap: "wrap", gap: 10 },

  syncBtn: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: A.brand, borderRadius: 12,
    paddingHorizontal: 12, paddingVertical: 8, marginLeft: 2,
  },
  syncBtnText: { color: "#fff", fontWeight: "700", fontSize: 13, marginLeft: 5 },

  notice: { borderWidth: 1, borderRadius: 3, padding: 10, marginTop: 12 },
  noticeOk: { backgroundColor: "#F0F8F3", borderColor: "#BFE3CD" },
  noticeErr: { backgroundColor: "#FDF2F2", borderColor: "#F3D6D6" },
  noticeText: { fontSize: 13, fontWeight: "600", lineHeight: 17 },

  toolbar: { flexDirection: "row", alignItems: "flex-start", gap: 10, flexWrap: "wrap" },
  chipRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", flexGrow: 1, flexBasis: 600, gap: 4 },
  chip: {
    borderWidth: 1, borderColor: A.border, backgroundColor: A.surface,
    borderRadius: 3, paddingHorizontal: 8, paddingVertical: 4,
  },
  chipOn: { backgroundColor: A.blue, borderColor: A.blue },
  chipText: { fontSize: 12, fontWeight: "600", color: A.inkSoft },
  chipTextOn: { color: "#fff" },
  sep: { width: 1, height: 20, backgroundColor: A.border, marginHorizontal: 4 },
  search: {
    flexBasis: 190, flexGrow: 1, minWidth: 160,
    backgroundColor: A.surface, borderWidth: 1, borderColor: A.border,
    borderRadius: 3, paddingHorizontal: 10, paddingVertical: 8,
    fontSize: 13, color: A.ink,
  },

  bulkBar: {
    flexDirection: "row", alignItems: "center", gap: 10,
    backgroundColor: A.surfaceAlt, borderWidth: 1, borderColor: A.border,
    borderRadius: 3, paddingHorizontal: 12, paddingVertical: 8, marginTop: 10, flexWrap: "wrap",
  },
  bulkHint: { fontSize: 12.5, color: A.muted, fontStyle: "italic" },
  bulkCount: { fontSize: 13, fontWeight: "800", color: A.ink, marginRight: 4 },

  btnGreen: {
    flexDirection: "row", alignItems: "center", backgroundColor: GREEN,
    borderRadius: 3, paddingHorizontal: 11, paddingVertical: 7,
  },
  btnVoid: {
    flexDirection: "row", alignItems: "center", backgroundColor: "#D92D20",
    borderRadius: 3, paddingHorizontal: 11, paddingVertical: 7,
  },
  itemBox: { marginTop: 6, backgroundColor: A.infoSoft, borderRadius: 8, padding: 8 },
  itemLine: { fontSize: 12, color: A.ink, lineHeight: 18, fontWeight: "600" },
  btnGreenText: { color: "#fff", fontWeight: "700", fontSize: 13, marginLeft: 4 },
  btnGhostSm: { flexDirection: "row", alignItems: "center", backgroundColor: A.surface, borderWidth: 1, borderColor: A.border, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 7 },
  btnGhostSmText: { color: A.inkSoft, fontWeight: "700", fontSize: 13 },
  btnOutline: {
    borderWidth: 1, borderColor: A.blueBorder, backgroundColor: A.surface,
    borderRadius: 3, paddingHorizontal: 10, paddingVertical: 6,
  },
  btnOutlineText: { color: A.blue, fontWeight: "700", fontSize: 13 },

  thead: {
    flexDirection: "row", alignItems: "center",
    paddingHorizontal: 8, paddingVertical: 6,
    backgroundColor: A.headerRow,
    borderTopWidth: 1, borderBottomWidth: 1, borderColor: A.border,
  },
  th: { fontSize: 11, fontWeight: "800", color: A.inkSoft, letterSpacing: 0.3, textTransform: "uppercase" },
  trow: { flexDirection: "row", alignItems: "center", paddingHorizontal: 8, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: A.borderSoft },
  trowLast: { borderBottomWidth: 0 },
  tName: { fontSize: 13, fontWeight: "700", color: A.ink },
  tVal: { fontSize: 13, fontWeight: "600", color: A.inkSoft, fontVariant: ["tabular-nums"] },
  tSub: { fontSize: 12, color: A.muted, marginTop: 2 },

  typeChip: { borderRadius: 2, paddingHorizontal: 6, paddingVertical: 3, alignSelf: "flex-start" },
  typeChipText: { fontSize: 11, fontWeight: "800", letterSpacing: 0.3 },

  check: { width: 16, height: 16, borderRadius: 2, borderWidth: 1.5, borderColor: "#8FA3B8", backgroundColor: "#fff", alignItems: "center", justifyContent: "center" },
  checkOn: { backgroundColor: GREEN, borderColor: GREEN },
  checkOff: { opacity: 0.35 },
  checkMark: { color: "#fff", fontSize: 11.5, fontWeight: "900", lineHeight: 12 },

  actCell: { flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 6 },

  btnGhost: {
    backgroundColor: A.surface, borderWidth: 1, borderColor: A.blueBorder,
    borderRadius: 3, paddingVertical: 9, alignItems: "center", marginTop: 14,
  },
  btnGhostText: { color: A.blue, fontWeight: "700", fontSize: 13 },
  footNote: { fontSize: 12, color: A.muted, lineHeight: 17, marginTop: 12 },
});
