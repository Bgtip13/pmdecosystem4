import { useState } from "react";
import { View, Text, TextInput, TouchableOpacity, ScrollView, Platform } from "react-native";
import { useColors } from "../../lib/themeContext";
import { A, FONT } from "../desktop/tokens";
import AppIcon from "../AppIcon";
import {
  ON_TRACK_MIN, kontribusi, fmtPoin, pctText, fmtDay, fmtDateTime, daftarBulan, monthShort, monthLabel,
} from "../../lib/rapor";

const IS_WEB = Platform.OS === "web";

// Warna mengikuti platform: web memakai token desktop, HP memakai tema aplikasi.
export function useRaporPalette() {
  const C: any = useColors();
  if (IS_WEB) {
    return {
      ink: A.ink, soft: A.inkSoft, muted: A.muted, faint: A.mutedSoft,
      surface: A.surface, alt: A.surfaceAlt, border: A.border, track: A.borderSoft,
      good: A.green, goodSoft: A.greenSoft, warn: A.orange, warnSoft: A.orangeSoft,
      bad: A.red, badSoft: A.redSoft, info: A.info, infoSoft: A.infoSoft, accent: A.brand,
      onAccent: "#fff", font: FONT as any,
      seg: [A.info, A.green, A.amber, A.violet, A.teal, A.rose, A.sky],
    };
  }
  return {
    ink: C.ink, soft: C.inkSoft, muted: C.inkMuted, faint: C.inkFaint,
    surface: C.surface, alt: C.surfaceTint, border: C.border, track: C.hairline2,
    good: C.status.success.fg, goodSoft: C.status.success.bg, warn: C.status.warning.fg, warnSoft: C.status.warning.bg,
    bad: C.primary, badSoft: C.chip.danger.bg, info: C.status.info.fg, infoSoft: C.status.info.bg, accent: C.primary,
    onAccent: C.onPrimary, font: undefined as any,
    seg: [C.status.info.fg, C.status.success.fg, C.amber ?? "#F5A524", C.role?.supervisor ?? "#8B7CF6", "#14B8A6", "#F2557B", "#38A3F5"],
  };
}
type P = ReturnType<typeof useRaporPalette>;
export const warnaPct = (P: P, p: any) => (p == null ? P.faint : p >= ON_TRACK_MIN ? P.good : p >= 40 ? P.warn : P.bad);

const T = (P: P, extra: any) => ({ fontFamily: P.font, ...extra });

// ===== Pemilih periode: chip bulan (bisa digeser) =====
export function PeriodeBar({ mk, now, onChange }: { mk: string; now: string; onChange: (k: string) => void }) {
  const P = useRaporPalette();
  const list = daftarBulan(now, 8);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 2 }}>
      {list.map((k) => {
        const on = k === mk;
        const lewat = k < now;
        return (
          <TouchableOpacity
            key={k}
            onPress={() => onChange(k)}
            activeOpacity={0.8}
            style={{
              flexDirection: "row", alignItems: "center", gap: 5,
              paddingHorizontal: 11, paddingVertical: 7, borderRadius: 999, borderWidth: 1,
              borderColor: on ? P.accent : P.border, backgroundColor: on ? P.accent : P.surface,
            }}
          >
            {lewat ? <AppIcon name="lock" size={11} color={on ? P.onAccent : P.faint} /> : <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: on ? P.onAccent : P.good }} />}
            <Text style={T(P, { fontSize: 12, fontWeight: "800", color: on ? P.onAccent : P.soft })}>{monthShort(k)}</Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

// ===== Banner: bulan terkunci (arsip) atau masih berjalan =====
export function LockBanner({ data, mk }: { data: any; mk: string }) {
  const P = useRaporPalette();
  if (!data) return null;
  const terkunci = data.terkunci === true;
  const bg = terkunci ? P.infoSoft : P.goodSoft;
  const fg = terkunci ? P.info : P.good;
  return (
    <View style={{ backgroundColor: bg, borderRadius: 12, padding: 11, marginTop: 10, flexDirection: "row", gap: 9 }}>
      <AppIcon name={terkunci ? "lock" : "clock"} size={15} color={fg} style={{ marginTop: 1 }} />
      <View style={{ flex: 1 }}>
        <Text style={T(P, { fontSize: 12.5, fontWeight: "800", color: fg })}>
          {terkunci ? `Nilai ${monthLabel(mk)} terkunci per ${fmtDay(data.cutoffDay)}` : `${monthLabel(mk)} masih berjalan`}
        </Text>
        <Text style={T(P, { fontSize: 11.5, color: P.soft, lineHeight: 17, marginTop: 2 })}>
          {terkunci
            ? `Data dibekukan sesuai keadaan akhir bulan, jadi tugas yang disetujui/diedit sesudahnya tidak mengubah nilai ini.` +
              (data.lockedAt ? ` Dikunci ${fmtDateTime(data.lockedAt)}.` : "")
            : `Dihitung sampai ${fmtDay(data.asOfDay)}. Setelah bulan berganti, nilai dikunci otomatis sesuai data tanggal akhir bulan.`}
        </Text>
        {terkunci && data.lockedLate ? (
          <Text style={T(P, { fontSize: 11, color: P.warn, lineHeight: 16, marginTop: 4, fontWeight: "700" })}>
            Arsip ini baru dibuat setelah pergantian bulan{data.omsetIncluded ? "" : ", sehingga omset (sheet PCP) tidak ikut dinilai"}.
          </Text>
        ) : null}
      </View>
    </View>
  );
}

// ===== Hero skor + perbandingan bulan lalu =====
export function SkorHero({ person, label, banding }: { person: any; label?: string; banding?: { prevSkor: number; delta: number; prevKey: string } | null }) {
  const P = useRaporPalette();
  const ok = person.skor >= ON_TRACK_MIN;
  const warna = ok ? P.good : P.warn;
  return (
    <View style={{ backgroundColor: P.surface, borderWidth: 1, borderColor: P.border, borderRadius: 16, padding: 14, flexDirection: "row", alignItems: "center", gap: 14 }}>
      <View style={{ alignItems: "center", minWidth: 72 }}>
        <Text style={T(P, { fontSize: 44, fontWeight: "900", color: warna, lineHeight: 46 })}>{person.skor}</Text>
        <Text style={T(P, { fontSize: 10, fontWeight: "700", color: P.muted })}>dari 100</Text>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        {label ? <Text style={T(P, { fontSize: 15, fontWeight: "800", color: P.ink, marginBottom: 4 })} numberOfLines={1}>{label}</Text> : null}
        <View style={{ alignSelf: "flex-start", backgroundColor: ok ? P.goodSoft : P.warnSoft, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 }}>
          <Text style={T(P, { fontSize: 10, fontWeight: "900", color: warna, letterSpacing: 0.4 })}>{ok ? "ON TRACK" : "PERLU PERHATIAN"}</Text>
        </View>
        {/* batang skor + penanda ambang */}
        <View style={{ height: 8, borderRadius: 4, backgroundColor: P.track, marginTop: 10, overflow: "visible" }}>
          <View style={{ height: 8, borderRadius: 4, width: `${Math.min(100, person.skor)}%` as any, backgroundColor: warna }} />
          <View style={{ position: "absolute", left: `${ON_TRACK_MIN}%` as any, top: -3, width: 2, height: 14, backgroundColor: P.ink, opacity: 0.55 }} />
        </View>
        <Text style={T(P, { fontSize: 10.5, color: P.muted, marginTop: 6, lineHeight: 15 })}>
          {ok ? `Sudah melewati ambang on track (${ON_TRACK_MIN}).` : `Butuh ${ON_TRACK_MIN - person.skor} poin lagi untuk on track (${ON_TRACK_MIN}).`}
        </Text>
        {banding ? (
          <Text style={T(P, { fontSize: 11, fontWeight: "800", marginTop: 5, color: banding.delta > 0 ? P.good : banding.delta < 0 ? P.bad : P.muted })}>
            {banding.delta > 0 ? "▲ +" : banding.delta < 0 ? "▼ " : "• "}{banding.delta} dibanding {monthLabel(banding.prevKey)} ({banding.prevSkor})
          </Text>
        ) : null}
      </View>
    </View>
  );
}

// ===== Dari mana skor berasal: batang bersegmen + legenda yang bisa diketuk =====
export function KomposisiSkor({ komponen, onPick }: { komponen: any[]; onPick?: (key: string) => void }) {
  const P = useRaporPalette();
  const { list } = kontribusi(komponen);
  const total = list.reduce((a, k) => a + k.poin, 0);
  return (
    <View style={{ backgroundColor: P.surface, borderWidth: 1, borderColor: P.border, borderRadius: 14, padding: 12, marginTop: 10 }}>
      <Text style={T(P, { fontSize: 11, fontWeight: "900", color: P.muted, letterSpacing: 0.6 })}>KOMPOSISI SKOR</Text>
      <View style={{ flexDirection: "row", height: 14, borderRadius: 7, overflow: "hidden", backgroundColor: P.track, marginTop: 8 }}>
        {list.map((k, i) =>
          k.aktif && k.poin > 0 ? <View key={k.key} style={{ width: `${k.poin}%` as any, backgroundColor: P.seg[i % P.seg.length] }} /> : null
        )}
      </View>
      <Text style={T(P, { fontSize: 10.5, color: P.muted, marginTop: 5 })}>
        {fmtPoin(total)} poin terkumpul · {fmtPoin(Math.max(0, 100 - total))} poin belum didapat
      </Text>
      <View style={{ marginTop: 8, gap: 2 }}>
        {list.map((k, i) => (
          <TouchableOpacity key={k.key} onPress={() => onPick?.(k.key)} activeOpacity={0.7} style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 5 }}>
            <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: k.aktif ? P.seg[i % P.seg.length] : P.track }} />
            <Text style={T(P, { flex: 1, fontSize: 12, color: k.aktif ? P.ink : P.faint, fontWeight: "600" })} numberOfLines={1}>{k.label}</Text>
            <Text style={T(P, { fontSize: 12, fontWeight: "800", color: k.aktif ? P.ink : P.faint })}>
              {k.aktif ? `${fmtPoin(k.poin)} / ${fmtPoin(k.maks)}` : "dilewati"}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

// ===== Fokus: komponen dengan potensi poin terbesar =====
export function FokusCard({ komponen, onPick }: { komponen: any[]; onPick?: (key: string) => void }) {
  const P = useRaporPalette();
  const { fokus } = kontribusi(komponen);
  if (!fokus) {
    return (
      <View style={{ backgroundColor: P.goodSoft, borderRadius: 12, padding: 11, marginTop: 10 }}>
        <Text style={T(P, { fontSize: 12.5, fontWeight: "800", color: P.good })}>Semua komponen sudah hampir penuh. Pertahankan! 🎯</Text>
      </View>
    );
  }
  return (
    <TouchableOpacity onPress={() => onPick?.(fokus.key)} activeOpacity={0.8} style={{ backgroundColor: P.warnSoft, borderRadius: 12, padding: 11, marginTop: 10 }}>
      <Text style={T(P, { fontSize: 10.5, fontWeight: "900", color: P.warn, letterSpacing: 0.5 })}>PALING BERPENGARUH UNTUK DINAIKKAN</Text>
      <Text style={T(P, { fontSize: 13.5, fontWeight: "800", color: P.ink, marginTop: 3 })}>{fokus.label}</Text>
      <Text style={T(P, { fontSize: 11.5, color: P.soft, lineHeight: 17, marginTop: 2 })}>
        Sekarang {pctText(fokus.pct)}. Kalau naik ke 100% skor bertambah sampai <Text style={{ fontWeight: "900" }}>+{fmtPoin(fokus.potensi)} poin</Text>. Ketuk untuk lihat rinciannya.
      </Text>
    </TouchableOpacity>
  );
}

// ===== Rincian komponen: ketuk untuk membuka =====
export function KomponenList({ komponen, openKey, onToggle }: { komponen: any[]; openKey: string | null; onToggle: (key: string | null) => void }) {
  const P = useRaporPalette();
  const { list } = kontribusi(komponen);
  return (
    <View style={{ gap: 8 }}>
      {list.map((k, i) => {
        const open = openKey === k.key;
        const w = warnaPct(P, k.pct);
        return (
          <View key={k.key} style={{ backgroundColor: P.surface, borderWidth: 1, borderColor: open ? P.accent : P.border, borderRadius: 14, overflow: "hidden" }}>
            <TouchableOpacity onPress={() => onToggle(open ? null : k.key)} activeOpacity={0.8} style={{ padding: 12 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: k.aktif ? P.seg[i % P.seg.length] : P.track }} />
                <Text style={T(P, { flex: 1, fontSize: 13.5, fontWeight: "800", color: P.ink })} numberOfLines={2}>{k.label}</Text>
                <Text style={T(P, { fontSize: 15, fontWeight: "900", color: w })}>{pctText(k.pct)}</Text>
                <AppIcon name={open ? "chevronDown" : "chevron"} size={14} color={P.faint} />
              </View>
              <View style={{ height: 6, borderRadius: 3, backgroundColor: P.track, marginTop: 9, overflow: "hidden" }}>
                <View style={{ height: 6, borderRadius: 3, width: `${Math.min(100, Math.max(0, k.pct ?? 0))}%` as any, backgroundColor: w }} />
              </View>
              <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8, marginTop: 7 }}>
                <Text style={T(P, { flexShrink: 1, fontSize: 11.5, fontWeight: "700", color: P.soft })}>{k.nilai}</Text>
                <Text style={T(P, { fontSize: 11, fontWeight: "800", color: P.faint })}>
                  {k.aktif ? `+${fmtPoin(k.poin)} dari ${fmtPoin(k.maks)} poin` : "dilewati"}
                </Text>
              </View>
            </TouchableOpacity>

            {open ? (
              <View style={{ paddingHorizontal: 12, paddingBottom: 12, borderTopWidth: 1, borderTopColor: P.track, backgroundColor: P.alt }}>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
                  <MiniStat P={P} label="BOBOT" value={`${k.bobot}%`} sub={k.aktif && k.bobotEfektif !== k.bobot ? `efektif ${k.bobotEfektif}%` : undefined} />
                  <MiniStat P={P} label="POIN DIDAPAT" value={k.aktif ? fmtPoin(k.poin) : "-"} sub={k.aktif ? `maks ${fmtPoin(k.maks)}` : undefined} />
                  <MiniStat P={P} label="BISA NAIK" value={k.aktif ? `+${fmtPoin(k.potensi)}` : "-"} sub="kalau 100%" tone={k.aktif && k.potensi >= 5 ? "warn" : undefined} />
                </View>
                {k.target ? (
                  <Text style={T(P, { fontSize: 11.5, color: P.soft, marginTop: 10, fontWeight: "700" })}>Target: <Text style={{ fontWeight: "500" }}>{k.target}</Text></Text>
                ) : null}
                <Text style={T(P, { fontSize: 12, color: P.muted, lineHeight: 18, marginTop: 6 })}>{k.penjelasan}</Text>
                <Text style={T(P, { fontSize: 10.5, color: P.faint, marginTop: 6, fontStyle: "italic" })}>Sumber: {k.sumber}</Text>
                {!k.aktif ? (
                  <Text style={T(P, { fontSize: 11, color: P.warn, marginTop: 6, fontWeight: "700" })}>
                    Tidak ada data untuk komponen ini, jadi tidak dihitung dan bobotnya dibagi ke komponen lain (bukan dianggap 0).
                  </Text>
                ) : null}
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

function MiniStat({ P, label, value, sub, tone }: { P: P; label: string; value: string; sub?: string; tone?: "warn" }) {
  return (
    <View style={{ flexGrow: 1, flexBasis: 92, backgroundColor: P.surface, borderWidth: 1, borderColor: P.border, borderRadius: 10, padding: 9 }}>
      <Text style={T(P, { fontSize: 9, fontWeight: "900", color: P.muted, letterSpacing: 0.5 })}>{label}</Text>
      <Text style={T(P, { fontSize: 16, fontWeight: "900", color: tone === "warn" ? P.warn : P.ink, marginTop: 2 })}>{value}</Text>
      {sub ? <Text style={T(P, { fontSize: 10, color: P.faint, marginTop: 1 })}>{sub}</Text> : null}
    </View>
  );
}

// ===== Pembungkus kecil: komposisi + fokus + rincian (state buka/tutup di sini) =====
export function RincianInteraktif({ komponen }: { komponen: any[] }) {
  const [openKey, setOpenKey] = useState<string | null>(null);
  return (
    <>
      <KomposisiSkor komponen={komponen} onPick={(k) => setOpenKey(k)} />
      <FokusCard komponen={komponen} onPick={(k) => setOpenKey(k)} />
      <View style={{ height: 12 }} />
      <KomponenList komponen={komponen} openKey={openKey} onToggle={setOpenKey} />
    </>
  );
}

// ==========================================================================
// DAFTAR SALES (supervisor): cari · filter status · urutkan
// ==========================================================================
export type ListState = { q: string; status: "all" | "ok" | "perhatian"; sort: "skor" | "nama" | "naik" };
export const LIST_DEFAULT: ListState = { q: "", status: "all", sort: "skor" };

export function selisihPrev(p: any, prevList: any[] | undefined) {
  const x = (prevList ?? []).find((r) => String(r.id) === String(p.id));
  return x ? (p.skor as number) - (x.skor as number) : null;
}

export function terapkanFilter(list: any[], st: ListState, prevList?: any[]) {
  const needle = st.q.trim().toLowerCase();
  let out = list.filter((p) => {
    if (needle && !(`${p.name} ${p.area}`.toLowerCase().includes(needle))) return false;
    if (st.status === "ok" && p.skor < ON_TRACK_MIN) return false;
    if (st.status === "perhatian" && p.skor >= ON_TRACK_MIN) return false;
    return true;
  });
  out = [...out];
  if (st.sort === "nama") out.sort((a, b) => String(a.name).localeCompare(String(b.name)));
  else if (st.sort === "naik") out.sort((a, b) => (selisihPrev(b, prevList) ?? -999) - (selisihPrev(a, prevList) ?? -999));
  else out.sort((a, b) => b.skor - a.skor || String(a.name).localeCompare(String(b.name)));
  return out;
}

export function ListToolbar({ st, onChange, total, shown }: { st: ListState; onChange: (s: ListState) => void; total: number; shown: number }) {
  const P = useRaporPalette();
  const chip = (label: string, on: boolean, onPress: () => void) => (
    <TouchableOpacity key={label} onPress={onPress} activeOpacity={0.8}
      style={{ paddingHorizontal: 11, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: on ? P.accent : P.border, backgroundColor: on ? P.accent : P.surface }}>
      <Text style={T(P, { fontSize: 11.5, fontWeight: "800", color: on ? P.onAccent : P.soft })}>{label}</Text>
    </TouchableOpacity>
  );
  return (
    <View style={{ marginTop: 12, gap: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: P.surface, borderWidth: 1, borderColor: P.border, borderRadius: 12, paddingHorizontal: 11 }}>
        <AppIcon name="search" size={14} color={P.faint} />
        <TextInput
          value={st.q}
          onChangeText={(q: string) => onChange({ ...st, q })}
          placeholder="Cari nama atau area…"
          placeholderTextColor={P.faint}
          autoCapitalize="none"
          autoCorrect={false}
          style={[{ flex: 1, paddingVertical: 10, fontSize: 13.5, color: P.ink }, IS_WEB ? ({ outlineStyle: "none" } as any) : null]}
        />
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
        {chip("Semua", st.status === "all", () => onChange({ ...st, status: "all" }))}
        {chip("On track", st.status === "ok", () => onChange({ ...st, status: "ok" }))}
        {chip("Perlu perhatian", st.status === "perhatian", () => onChange({ ...st, status: "perhatian" }))}
        <Text style={T(P, { fontSize: 11, color: P.faint, marginHorizontal: 2 })}>urut:</Text>
        {chip("Skor", st.sort === "skor", () => onChange({ ...st, sort: "skor" }))}
        {chip("Nama", st.sort === "nama", () => onChange({ ...st, sort: "nama" }))}
        {chip("Naik/turun", st.sort === "naik", () => onChange({ ...st, sort: "naik" }))}
      </View>
      {shown !== total ? <Text style={T(P, { fontSize: 11, color: P.muted })}>Menampilkan {shown} dari {total}</Text> : null}
    </View>
  );
}

// Batang skor tipis + selisih bulan lalu — dipasang di baris daftar
export function SkorMini({ skor, delta }: { skor: number; delta: number | null }) {
  const P = useRaporPalette();
  const ok = skor >= ON_TRACK_MIN;
  return (
    <View style={{ alignItems: "flex-end", gap: 4, minWidth: 96 }}>
      <View style={{ flexDirection: "row", alignItems: "baseline", gap: 5 }}>
        {delta != null && delta !== 0 ? (
          <Text style={T(P, { fontSize: 10.5, fontWeight: "800", color: delta > 0 ? P.good : P.bad })}>{delta > 0 ? "▲" : "▼"}{Math.abs(delta)}</Text>
        ) : null}
        <Text style={T(P, { fontSize: 20, fontWeight: "900", color: ok ? P.good : P.warn })}>{skor}</Text>
      </View>
      <View style={{ width: 84, height: 5, borderRadius: 3, backgroundColor: P.track, overflow: "hidden" }}>
        <View style={{ height: 5, width: `${Math.min(100, skor)}%` as any, backgroundColor: ok ? P.good : P.warn }} />
      </View>
    </View>
  );
}
