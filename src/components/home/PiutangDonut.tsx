import { View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";

// Grafik lingkaran piutang: 100% = total piutang semua area, tiap irisan = satu area.
// Dipakai bersama oleh kartu Beranda HP dan web (warna & teks tengah dikirim dari pemanggil).
export type DonutSlice = { key: string; value: number; color: string };

const polar = (c: number, r: number, deg: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [c + r * Math.cos(a), c + r * Math.sin(a)];
};
const arc = (c: number, r: number, a0: number, a1: number) => {
  const [x0, y0] = polar(c, r, a0);
  const [x1, y1] = polar(c, r, a1);
  return `M ${x0} ${y0} A ${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1} ${y1}`;
};

export default function PiutangDonut({
  slices, size = 150, stroke = 22, track, children,
}: { slices: DonutSlice[]; size?: number; stroke?: number; track: string; children?: any }) {
  const c = size / 2;
  const r = (size - stroke) / 2;
  const live = slices.filter((s) => s.value > 0);
  const total = live.reduce((a, s) => a + s.value, 0);
  const gap = live.length > 1 ? 3 : 0;
  let acc = 0;
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} style={{ position: "absolute" } as any}>
        <Circle cx={c} cy={c} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        {total > 0 && live.length === 1 ? (
          <Circle cx={c} cy={c} r={r} stroke={live[0].color} strokeWidth={stroke} fill="none" />
        ) : null}
        {total > 0 && live.length > 1
          ? live.map((s) => {
              const sweep = (s.value / total) * 360;
              const a0 = acc + gap / 2;
              const a1 = acc + sweep - gap / 2;
              acc += sweep;
              return <Path key={s.key} d={arc(c, r, a0, Math.max(a0 + 0.5, a1))} stroke={s.color} strokeWidth={stroke} fill="none" />;
            })
          : null}
      </Svg>
      {children}
    </View>
  );
}
