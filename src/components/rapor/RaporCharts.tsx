import { useState } from "react";
import { View, Text, Pressable } from "react-native";
import Svg, { Circle, G, Line, Path } from "react-native-svg";
import { A, FONT, R } from "../desktop/tokens";
import { Panel } from "../desktop/ui";
import AppIcon from "../AppIcon";
import { FokusCard } from "./RaporParts";
import { ON_TRACK_MIN, kontribusi, fmtPoin, pctText } from "../../lib/rapor";

// ==========================================================================
// Grafik MELINGKAR untuk tampilan WEB penilaian sales.
// Semua grafik di halaman rapor memakai komponen di file ini (tanpa batang).
// Tampilan HP tidak memakai file ini.
// ==========================================================================

const SEG = [A.info, A.green, A.amber, A.violet, A.teal, A.rose, A.sky];
const T = (extra: any) => ({ fontFamily: FONT, ...extra });

// Warna cincin (isi) dan warna teks (lebih pekat agar terbaca) menurut capaian
const ringColor = (p: any) => (p == null ? A.mutedSoft : p >= ON_TRACK_MIN ? A.green : p >= 40 ? A.amber : A.red);
const textColor = (p: any) => (p == null ? A.mutedSoft : p >= ON_TRACK_MIN ? A.green : p >= 40 ? A.orange : A.red);

const rupiah = (n: any) => (n == null || isNaN(n) ? "-" : "Rp" + Number(n).toLocaleString("id-ID"));
const shortRp = (n: any) => {
  if (n == null || isNaN(n)) return "-";
  const v = Number(n);
  if (Math.abs(v) >= 1_000_000_000) return `Rp${(v / 1_000_000_000).toFixed(1).replace(".", ",")} M`;
  if (Math.abs(v) >= 1_000_000) return `Rp${(v / 1_000_000).toFixed(1).replace(".", ",")} jt`;
  return rupiah(v);
};

// ----- geometri busur -----
const rad = (d: number) => ((d - 90) * Math.PI) / 180;
const pt = (c: number, r: number, d: number) => [c + r * Math.cos(rad(d)), c + r * Math.sin(rad(d))];
function arc(c: number, r: number, a0: number, a1: number) {
  const sw = Math.max(0.01, Math.min(359.99, a1 - a0));
  const [x0, y0] = pt(c, r, a0);
  const [x1, y1] = pt(c, r, a0 + sw);
  return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${r} ${r} 0 ${sw > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}

const overlay = (size: number): any => ({
  position: "absolute", left: 0, top: 0, width: size, height: size,
  alignItems: "center", justifyContent: "center", pointerEvents: "none",
});

const Hint = ({ children }: { children: any }) => (
  <Text style={T({ fontSize: 12, color: A.muted, fontWeight: "700" })}>{children}</Text>
);

// ==========================================================================
// 1) RingGauge: satu cincin capaian (0–100%)
// ==========================================================================
export function RingGauge({
  size = 96, stroke = 10, pct, color, track = A.borderSoft, center, sub, centerSize, marker, ghost,
}: {
  size?: number; stroke?: number; pct: number | null | undefined; color: string; track?: string;
  center?: string; sub?: string; centerSize?: number; marker?: number; ghost?: number | null;
}) {
  const c = size / 2;
  const r = (size - stroke) / 2;
  const v = pct == null || isNaN(pct as number) ? 0 : Math.max(0, Math.min(100, pct));
  const rg = r - stroke / 2 - 6; // cincin tipis bulan lalu, di dalam
  const gv = ghost == null ? 0 : Math.max(0, Math.min(100, ghost));
  const showGhost = ghost != null && rg > 12;
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} style={{ position: "absolute" } as any}>
        <Circle cx={c} cy={c} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        {v > 0 ? (
          v >= 99.95 ? (
            <Circle cx={c} cy={c} r={r} stroke={color} strokeWidth={stroke} fill="none" />
          ) : (
            <Path d={arc(c, r, 0, v * 3.6)} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round" />
          )
        ) : null}
        {showGhost ? (
          <>
            <Circle cx={c} cy={c} r={rg} stroke={A.borderSoft} strokeWidth={3} fill="none" />
            {gv > 0 ? <Path d={arc(c, rg, 0, Math.min(359.9, gv * 3.6))} stroke={A.mutedSoft} strokeWidth={3} fill="none" strokeLinecap="round" /> : null}
          </>
        ) : null}
        {marker != null ? (() => {
          const [x0, y0] = pt(c, r - stroke / 2 - 3, marker * 3.6);
          const [x1, y1] = pt(c, r + stroke / 2 + 3, marker * 3.6);
          return <Line x1={x0} y1={y0} x2={x1} y2={y1} stroke={A.ink} strokeWidth={2} strokeLinecap="round" opacity={0.7} />;
        })() : null}
      </Svg>
      {center != null ? (
        <View style={overlay(size)}>
          <Text style={T({ fontSize: centerSize ?? size * 0.24, fontWeight: "900", color: A.ink, letterSpacing: -0.5 })}>{center}</Text>
          {sub ? <Text style={T({ fontSize: Math.max(9.5, size * 0.085), color: A.muted, fontWeight: "700", marginTop: 1 })}>{sub}</Text> : null}
        </View>
      ) : null}
    </View>
  );
}

// ==========================================================================
// 2) SimpleDonut + DonutCard: pembagian beberapa bagian (status, hasil, dll.)
// ==========================================================================
export type DonutPart = { label: string; value: number; color: string };

export function SimpleDonut({ parts, size = 132, stroke = 18, center, centerSub }: {
  parts: DonutPart[]; size?: number; stroke?: number; center?: string; centerSub?: string;
}) {
  const c = size / 2;
  const r = (size - stroke) / 2;
  const live = parts.filter((p) => p.value > 0);
  const total = live.reduce((a, p) => a + p.value, 0);
  const GAP = live.length > 1 ? 3 : 0;
  let acc = 0;
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} style={{ position: "absolute" } as any}>
        <Circle cx={c} cy={c} r={r} stroke={A.borderSoft} strokeWidth={stroke} fill="none" />
        {total > 0 && live.length === 1 ? <Circle cx={c} cy={c} r={r} stroke={live[0].color} strokeWidth={stroke} fill="none" /> : null}
        {total > 0 && live.length > 1 ? live.map((p, i) => {
          const sweep = (p.value / total) * 360;
          const a0 = acc + GAP / 2;
          const a1 = acc + sweep - GAP / 2;
          acc += sweep;
          return <Path key={i} d={arc(c, r, a0, Math.max(a0 + 0.5, a1))} stroke={p.color} strokeWidth={stroke} fill="none" />;
        }) : null}
      </Svg>
      <View style={overlay(size)}>
        <Text style={T({ fontSize: size * 0.2, fontWeight: "900", color: total > 0 ? A.ink : A.mutedSoft, letterSpacing: -0.5 })}>{center ?? (total > 0 ? String(total) : "–")}</Text>
        {centerSub ? <Text style={T({ fontSize: 10.5, color: A.muted, fontWeight: "700", marginTop: 1 })}>{centerSub}</Text> : null}
      </View>
    </View>
  );
}

export function DonutCard({ title, sub, parts, center, centerSub, size = 132, basis = 240 }: {
  title: string; sub?: string; parts: DonutPart[]; center?: string; centerSub?: string; size?: number; basis?: number;
}) {
  const total = parts.reduce((a, p) => a + Math.max(0, p.value), 0);
  return (
    <View style={{ flexGrow: 1, flexBasis: basis, minWidth: 220, backgroundColor: A.surfaceAlt, borderWidth: 1, borderColor: A.borderSoft, borderRadius: R.tile + 2, padding: 16, gap: 14 }}>
      <View>
        <Text style={T({ fontSize: 13.5, fontWeight: "800", color: A.ink })}>{title}</Text>
        {sub ? <Text style={T({ fontSize: 11.5, color: A.muted, marginTop: 2, lineHeight: 16 })}>{sub}</Text> : null}
      </View>
      <View style={{ alignItems: "center" }}>
        <SimpleDonut parts={parts} size={size} center={center} centerSub={centerSub} />
      </View>
      <View style={{ gap: 7 }}>
        {parts.map((p) => {
          const pc = total > 0 ? Math.round((Math.max(0, p.value) / total) * 100) : 0;
          return (
            <View key={p.label} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: p.value > 0 ? p.color : A.border }} />
              <Text style={T({ flex: 1, fontSize: 12, color: p.value > 0 ? A.inkSoft : A.mutedSoft, fontWeight: "600" })} numberOfLines={1}>{p.label}</Text>
              <Text style={T({ fontSize: 12.5, fontWeight: "800", color: p.value > 0 ? A.ink : A.mutedSoft })}>{p.value}</Text>
              <Text style={T({ fontSize: 11, color: A.muted, width: 38, textAlign: "right" })}>{pc}%</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

// ==========================================================================
// 3) Hero skor: cincin besar + penanda ambang on track + cincin tipis bulan lalu
// ==========================================================================
export function SkorHeroRing({ person, label, banding }: {
  person: any; label?: string; banding?: { prevSkor: number; delta: number; prevKey: string } | null;
}) {
  const ok = person.skor >= ON_TRACK_MIN;
  const col = ok ? A.green : A.amber;
  const txt = ok ? A.green : A.orange;
  const { list } = kontribusi(person.komponen);
  const total = list.reduce((a, k) => a + k.poin, 0);
  const aktif = list.filter((k) => k.aktif).length;
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 28, backgroundColor: A.surface, borderWidth: 1, borderColor: A.border, borderRadius: R.card, padding: 22 }}>
      <RingGauge size={164} stroke={16} pct={person.skor} color={col} marker={ON_TRACK_MIN} ghost={banding?.prevSkor ?? null} center={String(person.skor)} sub="dari 100" centerSize={48} />
      <View style={{ flex: 1, minWidth: 280 }}>
        {label ? <Text style={T({ fontSize: 17, fontWeight: "800", color: A.ink })} numberOfLines={2}>{label}</Text> : null}
        <View style={{ alignSelf: "flex-start", marginTop: 8, backgroundColor: ok ? A.greenSoft : A.orangeSoft, borderWidth: 1, borderColor: ok ? A.greenBorder : "#FEDF89", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 }}>
          <Text style={T({ fontSize: 10.5, fontWeight: "900", color: txt, letterSpacing: 0.4 })}>{ok ? "ON TRACK" : "PERLU PERHATIAN"}</Text>
        </View>
        <Text style={T({ fontSize: 12.5, color: A.muted, marginTop: 10, lineHeight: 18 })}>
          {ok ? `Sudah melewati ambang on track (${ON_TRACK_MIN}).` : `Butuh ${ON_TRACK_MIN - person.skor} poin lagi untuk on track (${ON_TRACK_MIN}).`}
        </Text>
        {banding ? (
          <Text style={T({ fontSize: 12.5, fontWeight: "800", marginTop: 5, color: banding.delta > 0 ? A.green : banding.delta < 0 ? A.red : A.muted })}>
            {banding.delta > 0 ? "▲ +" : banding.delta < 0 ? "▼ " : "• "}{banding.delta} dibanding bulan lalu ({banding.prevSkor})
          </Text>
        ) : null}

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 22, marginTop: 14 }}>
          <Fact label="Poin terkumpul" value={`${fmtPoin(total)} / 100`} />
          <Fact label="Komponen dinilai" value={`${aktif} dari ${list.length}`} />
          <Fact label="Ambang on track" value={String(ON_TRACK_MIN)} />
        </View>

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 16, marginTop: 14 }}>
          <Legend glyph={<View style={{ width: 2, height: 12, backgroundColor: A.ink, opacity: 0.7 }} />} text={`Garis penanda = ambang ${ON_TRACK_MIN}`} />
          {banding ? <Legend glyph={<View style={{ width: 14, height: 3, borderRadius: 2, backgroundColor: A.mutedSoft }} />} text="Cincin tipis dalam = skor bulan lalu" /> : null}
        </View>
      </View>
    </View>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View>
      <Text style={T({ fontSize: 11, color: A.muted, fontWeight: "700" })}>{label}</Text>
      <Text style={T({ fontSize: 15, fontWeight: "800", color: A.ink, marginTop: 2 })}>{value}</Text>
    </View>
  );
}
function Legend({ glyph, text }: { glyph: any; text: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
      {glyph}
      <Text style={T({ fontSize: 11, color: A.muted })}>{text}</Text>
    </View>
  );
}

// ==========================================================================
// 4) Komposisi skor: donut irisan
//    lebar irisan = bobot efektif komponen, bagian berwarna pekat = poin didapat
// ==========================================================================
type WedgeItem = { key: string; color: string; maks: number; poin: number; label: string };

export function WedgeDonut({ items, size = 232, stroke = 28, activeKey, onPick }: {
  items: WedgeItem[]; size?: number; stroke?: number; activeKey: string | null; onPick: (key: string) => void;
}) {
  const c = size / 2;
  const r = (size - stroke - 10) / 2;
  const GAP = 3;
  const total = items.reduce((a, k) => a + k.poin, 0);
  const act = items.find((k) => k.key === activeKey) ?? null;
  let cum = 0;
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} style={{ position: "absolute" } as any}>
        <Circle cx={c} cy={c} r={r} stroke={A.borderSoft} strokeWidth={stroke} fill="none" />
        {items.map((k) => {
          const start = cum * 3.6;
          const span = k.maks * 3.6;
          cum += k.maks;
          const a0 = start + GAP / 2;
          const a1 = start + span - GAP / 2;
          if (span <= 0 || a1 <= a0) return null;
          const frac = k.maks > 0 ? Math.min(1, k.poin / k.maks) : 0;
          const dim = activeKey != null && activeKey !== k.key;
          const sw = activeKey === k.key ? stroke + 6 : stroke;
          return (
            <G key={k.key} opacity={dim ? 0.35 : 1}>
              {/* jatah bobot (pudar) */}
              <Path d={arc(c, r, a0, a1)} stroke={k.color} strokeWidth={sw} fill="none" opacity={0.18} onPress={() => onPick(k.key)} />
              {/* poin yang sudah didapat (pekat) */}
              {frac > 0 ? <Path d={arc(c, r, a0, a0 + (a1 - a0) * frac)} stroke={k.color} strokeWidth={sw} fill="none" onPress={() => onPick(k.key)} /> : null}
            </G>
          );
        })}
      </Svg>
      <View style={overlay(size)}>
        {act ? (
          <>
            <Text style={T({ fontSize: size * 0.17, fontWeight: "900", color: A.ink, letterSpacing: -0.5 })}>{fmtPoin(act.poin)}</Text>
            <Text style={T({ fontSize: 11, color: A.muted, fontWeight: "700", marginTop: 1 })}>dari {fmtPoin(act.maks)} poin</Text>
            <Text style={T({ fontSize: 11, color: A.inkSoft, fontWeight: "700", marginTop: 5, maxWidth: size * 0.5, textAlign: "center" })} numberOfLines={2}>{act.label}</Text>
          </>
        ) : (
          <>
            <Text style={T({ fontSize: size * 0.22, fontWeight: "900", color: A.ink, letterSpacing: -1 })}>{fmtPoin(total)}</Text>
            <Text style={T({ fontSize: 11.5, color: A.muted, fontWeight: "700", marginTop: 1 })}>dari 100 poin</Text>
          </>
        )}
      </View>
    </View>
  );
}

const hover = (onIn: () => void, onOut: () => void) => ({ onHoverIn: onIn, onHoverOut: onOut } as any);

function KomposisiLegend({ list, activeKey, onActive, onPick }: {
  list: any[]; activeKey: string | null; onActive: (k: string | null) => void; onPick: (k: string) => void;
}) {
  const total = list.reduce((a, k) => a + k.poin, 0);
  return (
    <View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 10, paddingBottom: 7, borderBottomWidth: 1, borderBottomColor: A.borderSoft }}>
        <View style={{ width: 10 }} />
        <Text style={T({ flex: 1, fontSize: 11, color: A.muted, fontWeight: "700" })}>Komponen</Text>
        <Text style={T({ width: 52, textAlign: "right", fontSize: 11, color: A.muted, fontWeight: "700" })}>Bobot</Text>
        <Text style={T({ width: 92, textAlign: "right", fontSize: 11, color: A.muted, fontWeight: "700" })}>Poin</Text>
      </View>
      {list.map((k, i) => {
        const on = activeKey === k.key;
        return (
          <Pressable
            key={k.key}
            onPress={() => onPick(k.key)}
            {...hover(() => onActive(k.key), () => onActive(null))}
            style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 10, paddingVertical: 9, borderRadius: 10, backgroundColor: on ? A.surfaceAlt : "transparent" }}
          >
            <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: k.aktif ? SEG[i % SEG.length] : A.border }} />
            <Text style={T({ flex: 1, fontSize: 12.5, fontWeight: "700", color: k.aktif ? A.ink : A.mutedSoft })} numberOfLines={2}>{k.label}</Text>
            <Text style={T({ width: 52, textAlign: "right", fontSize: 12, color: k.aktif ? A.inkSoft : A.mutedSoft, fontWeight: "700" })}>{k.aktif ? `${k.bobotEfektif}%` : "–"}</Text>
            <Text style={T({ width: 92, textAlign: "right", fontSize: 12.5, fontWeight: "800", color: k.aktif ? A.ink : A.mutedSoft })}>
              {k.aktif ? `${fmtPoin(k.poin)} / ${fmtPoin(k.maks)}` : "dilewati"}
            </Text>
          </Pressable>
        );
      })}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 10, paddingTop: 10, marginTop: 4, borderTopWidth: 1, borderTopColor: A.borderSoft }}>
        <View style={{ width: 10 }} />
        <Text style={T({ flex: 1, fontSize: 12.5, fontWeight: "800", color: A.ink })}>Total skor</Text>
        <Text style={T({ width: 52, textAlign: "right", fontSize: 12, color: A.inkSoft, fontWeight: "700" })}>100%</Text>
        <Text style={T({ width: 92, textAlign: "right", fontSize: 13, fontWeight: "900", color: A.ink })}>{fmtPoin(total)} / 100</Text>
      </View>
    </View>
  );
}

// ==========================================================================
// 5) Rincian per komponen: kartu bercincin, ketuk untuk detail
// ==========================================================================
function MiniStat({ label, value, sub, warn }: { label: string; value: string; sub?: string; warn?: boolean }) {
  return (
    <View style={{ flexGrow: 1, flexBasis: 120, backgroundColor: A.surface, borderWidth: 1, borderColor: A.border, borderRadius: 12, padding: 11 }}>
      <Text style={T({ fontSize: 10.5, fontWeight: "800", color: A.muted, letterSpacing: 0.3 })}>{label}</Text>
      <Text style={T({ fontSize: 17, fontWeight: "900", color: warn ? A.orange : A.ink, marginTop: 2 })}>{value}</Text>
      {sub ? <Text style={T({ fontSize: 11, color: A.mutedSoft, marginTop: 1 })}>{sub}</Text> : null}
    </View>
  );
}

function KomponenRingList({ list, openKey, onToggle }: { list: any[]; openKey: string | null; onToggle: (k: string | null) => void }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
      {list.map((k, i) => {
        const open = openKey === k.key;
        const dot = SEG[i % SEG.length];
        return (
          <View
            key={k.key}
            style={{
              flexGrow: 1, flexBasis: (open ? "100%" : 340) as any, minWidth: 300, backgroundColor: A.surface,
              borderWidth: 1, borderColor: open ? A.brand : A.border, borderRadius: R.tile + 2, overflow: "hidden",
            }}
          >
            <Pressable onPress={() => onToggle(open ? null : k.key)} style={{ flexDirection: "row", alignItems: "center", gap: 14, padding: 14 }}>
              <RingGauge size={68} stroke={8} pct={k.aktif ? k.pct : 0} color={ringColor(k.aktif ? k.pct : null)} center={k.aktif ? pctText(k.pct) : "–"} centerSize={15} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
                  <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: k.aktif ? dot : A.border }} />
                  <Text style={T({ flex: 1, fontSize: 13.5, fontWeight: "800", color: A.ink })} numberOfLines={2}>{k.label}</Text>
                </View>
                <Text style={T({ fontSize: 12, fontWeight: "700", color: A.inkSoft, marginTop: 5 })} numberOfLines={2}>{k.nilai}</Text>
                <Text style={T({ fontSize: 11.5, color: k.aktif ? A.muted : A.orange, marginTop: 3, fontWeight: "700" })}>
                  {k.aktif ? `+${fmtPoin(k.poin)} dari ${fmtPoin(k.maks)} poin • bobot ${k.bobotEfektif}%` : "dilewati, tidak ada data"}
                </Text>
              </View>
              <AppIcon name={open ? "chevronDown" : "chevron"} size={14} color={A.mutedSoft} />
            </Pressable>

            {open ? (
              <View style={{ paddingHorizontal: 14, paddingBottom: 14, borderTopWidth: 1, borderTopColor: A.borderSoft, backgroundColor: A.surfaceAlt }}>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 12 }}>
                  <MiniStat label="BOBOT" value={`${k.bobot}%`} sub={k.aktif && k.bobotEfektif !== k.bobot ? `efektif ${k.bobotEfektif}%` : undefined} />
                  <MiniStat label="POIN DIDAPAT" value={k.aktif ? fmtPoin(k.poin) : "-"} sub={k.aktif ? `maks ${fmtPoin(k.maks)}` : undefined} />
                  <MiniStat label="BISA NAIK" value={k.aktif ? `+${fmtPoin(k.potensi)}` : "-"} sub="kalau 100%" warn={k.aktif && k.potensi >= 5} />
                </View>
                {k.target ? (
                  <Text style={T({ fontSize: 12, color: A.inkSoft, marginTop: 12, fontWeight: "700" })}>Target: <Text style={{ fontWeight: "500" }}>{k.target}</Text></Text>
                ) : null}
                <Text style={T({ fontSize: 12.5, color: A.muted, lineHeight: 19, marginTop: 6 })}>{k.penjelasan}</Text>
                <Text style={T({ fontSize: 11, color: A.mutedSoft, marginTop: 6, fontStyle: "italic" })}>Sumber: {k.sumber}</Text>
                {!k.aktif ? (
                  <Text style={T({ fontSize: 11.5, color: A.orange, marginTop: 6, fontWeight: "700" })}>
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

// Dua panel sekaligus: komposisi (donut irisan) + rincian per komponen (kartu bercincin)
export function RincianRing({ komponen }: { komponen: any[] }) {
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [hoverKey, setHoverKey] = useState<string | null>(null);
  const { list } = kontribusi(komponen);
  const items: WedgeItem[] = list
    .map((k, i) => ({ key: k.key, color: SEG[i % SEG.length], maks: k.maks, poin: k.poin, label: k.label }))
    .filter((_, i) => list[i].aktif);
  const activeKey = hoverKey ?? openKey;
  return (
    <>
      <Panel
        title="Komposisi skor"
        sub="Lebar irisan = bobot komponen. Bagian berwarna pekat = poin yang sudah didapat."
        right={<Hint>klik irisan untuk detail</Hint>}
      >
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 28 }}>
          <WedgeDonut items={items} activeKey={activeKey} onPick={(k) => setOpenKey(openKey === k ? null : k)} />
          <View style={{ flex: 1, minWidth: 300 }}>
            <KomposisiLegend list={list} activeKey={activeKey} onActive={setHoverKey} onPick={(k) => setOpenKey(openKey === k ? null : k)} />
          </View>
        </View>
        <FokusCard komponen={komponen} onPick={(k: string) => setOpenKey(k)} />
      </Panel>
      <Panel title="Rincian per komponen" sub="Cincin = capaian terhadap target komponen (100% = target penuh)." right={<Hint>klik kartu untuk detail</Hint>}>
        <KomponenRingList list={list} openKey={openKey} onToggle={setOpenKey} />
      </Panel>
    </>
  );
}

// ==========================================================================
// 6) Omset: dua cincin besar (bulanan & rata-rata mingguan) + cincin per minggu
// ==========================================================================
function OmsetCard({ title, act, target, pct }: { title: string; act: any; target: any; pct: any }) {
  const sisa = target != null && Number(target) > 0 && act != null ? Number(target) - Number(act) : null;
  return (
    <View style={{ flexGrow: 1, flexBasis: 320, minWidth: 300, flexDirection: "row", alignItems: "center", gap: 18, backgroundColor: A.surfaceAlt, borderWidth: 1, borderColor: A.borderSoft, borderRadius: R.tile + 2, padding: 16 }}>
      <RingGauge size={128} stroke={13} pct={pct ?? 0} color={ringColor(pct)} center={pctText(pct)} centerSize={26} sub={pct != null && pct > 100 ? "melewati target" : undefined} />
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <Text style={T({ fontSize: 11.5, fontWeight: "800", color: A.muted })}>{title}</Text>
        <Text style={T({ fontSize: 19, fontWeight: "900", color: A.ink })} numberOfLines={1}>{rupiah(act)}</Text>
        <Text style={T({ fontSize: 12, color: A.muted })}>Target {rupiah(target)}</Text>
        {sisa != null ? (
          <Text style={T({ fontSize: 12, fontWeight: "800", color: sisa > 0 ? textColor(pct) : A.green, marginTop: 3 })}>
            {sisa > 0 ? `Kurang ${rupiah(sisa)} dari target` : `Melewati target ${rupiah(-sisa)}`}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

export function OmsetRings({ person }: { person: any }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
      <OmsetCard title="Omset bulanan" act={person.omsetBulan} target={person.omsetBulanTarget} pct={person.omsetBulanPct} />
      <OmsetCard title="Rata-rata mingguan" act={person.omsetMingguAct} target={person.omsetMingguTarget} pct={person.omsetMingguPct} />
    </View>
  );
}

export function MingguRings({ weeks }: { weeks: any[] }) {
  if (!weeks || weeks.length === 0) return null;
  return (
    <View style={{ marginTop: 14 }}>
      <Text style={T({ fontSize: 12, fontWeight: "800", color: A.inkSoft, marginBottom: 8 })}>Capaian tiap minggu</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {weeks.map((w: any) => (
          <View key={w.label} style={{ flexGrow: 1, flexBasis: 170, flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: A.surface, borderWidth: 1, borderColor: A.borderSoft, borderRadius: R.tile, padding: 11 }}>
            <RingGauge size={60} stroke={7} pct={w.pct ?? 0} color={ringColor(w.pct)} center={pctText(w.pct)} centerSize={13} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={T({ fontSize: 12, fontWeight: "800", color: A.muted })} numberOfLines={1}>{w.label}</Text>
              <Text style={T({ fontSize: 14, fontWeight: "800", color: A.ink, marginTop: 2 })} numberOfLines={1}>{shortRp(w.act)}</Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

// ==========================================================================
// 7) Aktivitas sales lapangan
// ==========================================================================
export function AktivitasField({ person }: { person: any }) {
  const wajib = Number(person.hariWajib) || 0;
  const penuh = Number(person.hariMemenuhi) || 0;
  const kunj = Number(person.kunjungan) || 0;
  const order = Number(person.orderCount) || 0;
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
      <DonutCard
        title="Hari sesuai target kunjungan"
        sub="Hari kerja yang kunjungannya mencapai target harian."
        parts={[
          { label: "Hari sesuai target", value: penuh, color: A.green },
          { label: "Hari belum sesuai", value: Math.max(0, wajib - penuh), color: A.amber },
        ]}
        center={wajib > 0 ? `${penuh}/${wajib}` : "–"}
        centerSub="hari"
      />
      <DonutCard
        title="Hasil kunjungan"
        sub="Toko yang order dibanding seluruh kunjungan."
        parts={[
          { label: "Toko order", value: order, color: A.green },
          { label: "Kunjungan tanpa order", value: Math.max(0, kunj - order), color: A.sky },
        ]}
        center={person.orderPct != null ? pctText(person.orderPct) : "–"}
        centerSub="jadi order"
      />
    </View>
  );
}

// ==========================================================================
// 8) Riwayat AR Follow-Up (telemarketing): donut status & hasil
// ==========================================================================
export function SpkDonuts({ person }: { person: any }) {
  const n = (x: any) => Number(x) || 0;
  const fuTidak = person.fuTidakOrder != null
    ? n(person.fuTidakOrder)
    : Math.max(0, n(person.fuTotal) - n(person.fuOrder) - n(person.fuPlan) - n(person.fuNoRespon));
  const status = (closed: any, inpg: any, open: any) => [
    { label: "Selesai (CLSD)", value: n(closed), color: A.green },
    { label: "Menunggu review", value: n(inpg), color: A.amber },
    { label: "Belum dikerjakan", value: n(open), color: A.mutedSoft },
  ];
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
      <DonutCard
        title="SPK penagihan: status" sub="Tugas unik per tagihan."
        parts={status(person.tagihClosed, person.tagihInpg, person.tagihOpen)}
        center={String(n(person.tagihTotal))} centerSub="tugas"
      />
      <DonutCard
        title="SPK penagihan: hasil" sub="Hasil dari tagihan yang sudah dikerjakan."
        parts={[
          { label: "Lunas", value: n(person.tagihLunas), color: A.green },
          { label: "Cicil", value: n(person.tagihCicil), color: A.info },
          { label: "Janji bayar", value: n(person.tagihJanji), color: A.violet },
          { label: "No respon", value: n(person.tagihNoRespon), color: A.rose },
        ]}
        center={String(n(person.tagihLunas) + n(person.tagihCicil) + n(person.tagihJanji) + n(person.tagihNoRespon))} centerSub="dikerjakan"
      />
      <DonutCard
        title="SPK orderan H+1: status" sub="Tugas unik per toko."
        parts={status(person.spkClosed, person.spkInpg, person.spkOpen)}
        center={String(n(person.spkTotal))} centerSub="tugas"
      />
      <DonutCard
        title="SPK orderan H+1: hasil" sub="Hasil dari toko yang sudah dihubungi."
        parts={[
          { label: "Order masuk", value: n(person.spkOrderMasuk), color: A.green },
          { label: "Order tambahan", value: n(person.spkOrderTambah), color: A.teal },
          { label: "Tidak order", value: n(person.spkTidakOrder), color: A.amber },
          { label: "No respon", value: n(person.spkNoRespon), color: A.rose },
        ]}
        center={String(n(person.spkOrderMasuk) + n(person.spkOrderTambah) + n(person.spkTidakOrder) + n(person.spkNoRespon))} centerSub="dihubungi"
      />
      <DonutCard
        title="FU toko: hasil" sub="Follow up toko selama bulan ini."
        parts={[
          { label: "Berhasil order", value: n(person.fuOrder), color: A.green },
          { label: "Rencana order", value: n(person.fuPlan), color: A.violet },
          { label: "Tidak order", value: fuTidak, color: A.amber },
          { label: "No respon", value: n(person.fuNoRespon), color: A.rose },
        ]}
        center={String(n(person.fuTotal))} centerSub="FU"
      />
    </View>
  );
}

// ==========================================================================
// 9) Daftar sales (supervisor): cincin skor mini + ringkasan tim
// ==========================================================================
export function SkorRingMini({ skor, delta }: { skor: number; delta: number | null }) {
  const ok = skor >= ON_TRACK_MIN;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, minWidth: 96, justifyContent: "flex-end" }}>
      {delta != null && delta !== 0 ? (
        <Text style={T({ fontSize: 11, fontWeight: "800", color: delta > 0 ? A.green : A.red })}>{delta > 0 ? "▲" : "▼"}{Math.abs(delta)}</Text>
      ) : null}
      <RingGauge size={50} stroke={6} pct={skor} color={ok ? A.green : A.amber} center={String(skor)} centerSize={15} />
    </View>
  );
}

export function RingkasanTim({ field, tele }: { field: any[]; tele: any[] }) {
  const split = (arr: any[]) => {
    const ok = arr.filter((p) => p.skor >= ON_TRACK_MIN).length;
    return { ok, no: arr.length - ok, total: arr.length };
  };
  const f = split(field);
  const t = split(tele);
  const semua = [...field, ...tele];
  const band = (lo: number, hi: number) => semua.filter((p) => p.skor >= lo && p.skor <= hi).length;
  if (semua.length === 0) return null;
  return (
    <Panel title="Ringkasan tim" sub="Posisi on track dan sebaran skor bulan ini." right={<Hint>{semua.length} sales dinilai</Hint>}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
        <DonutCard
          title="Sales field" sub={`Ambang on track ${ON_TRACK_MIN}`}
          parts={[{ label: "On track", value: f.ok, color: A.green }, { label: "Perlu perhatian", value: f.no, color: A.amber }]}
          center={`${f.ok}/${f.total}`} centerSub="on track"
        />
        <DonutCard
          title="Sales & marketing" sub={`Ambang on track ${ON_TRACK_MIN}`}
          parts={[{ label: "On track", value: t.ok, color: A.green }, { label: "Perlu perhatian", value: t.no, color: A.amber }]}
          center={`${t.ok}/${t.total}`} centerSub="on track"
        />
        <DonutCard
          title="Sebaran skor" sub="Semua sales field dan telemarketing."
          parts={[
            { label: "85 – 100", value: band(85, 100), color: A.green },
            { label: "70 – 84", value: band(70, 84), color: A.teal },
            { label: "40 – 69", value: band(40, 69), color: A.amber },
            { label: "0 – 39", value: band(0, 39), color: A.red },
          ]}
          center={String(semua.length)} centerSub="sales"
        />
      </View>
    </Panel>
  );
}
