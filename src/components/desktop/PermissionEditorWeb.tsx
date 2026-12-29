// ===== EDITOR HAK AKSES (WEB) =====
// Seluruh menu & fungsi dalam kartu per kelompok, saklar izinkan/cabut per baris.
import { useState } from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { A, FONT } from "./tokens";
import { Card, Pill, Segmented, WebButton } from "./ui";
import type { PermDraft, PermItem } from "../../lib/permissions";

const web = (o: any) => o as any;

function Switch({ on, disabled, onPress }: { on: boolean; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="switch"
      accessibilityState={{ checked: on, disabled }}
      style={web([s.track, { backgroundColor: on ? A.green : "#D5D8E0" }, disabled && { opacity: 0.5 }, { cursor: disabled ? "not-allowed" : "pointer" }])}
    >
      <View style={[s.thumb, on && { left: 18 }]} />
    </Pressable>
  );
}

export default function PermissionEditorWeb({ draft, readOnlyAll }: { draft: PermDraft; readOnlyAll?: boolean }) {
  const [tab, setTab] = useState<"menu" | "fn">("menu");
  const groups = tab === "menu" ? draft.menuGroups : draft.fnGroups;
  const all = { on: draft.menuCount.on + draft.fnCount.on, total: draft.menuCount.total + draft.fnCount.total };

  return (
    <View style={{ gap: 16 }}>
      <Card>
        <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 16 }}>
          <View style={{ flex: 1, minWidth: 240 }}>
            <Text style={s.big}>{all.on}<Text style={s.bigOf}> / {all.total} izin aktif</Text></Text>
            <Text style={s.sub}>
              {readOnlyAll
                ? "Supervisor selalu punya akses penuh dan tidak bisa dibatasi."
                : "Matikan saklar untuk mencabut izin. Perubahan berlaku setelah disimpan."}
            </Text>
          </View>
          <Segmented
            value={tab}
            onChange={(k) => setTab(k as any)}
            options={[
              { key: "menu", label: `Menu ${draft.menuCount.on}/${draft.menuCount.total}`, icon: "grid" },
              { key: "fn", label: `Fungsi ${draft.fnCount.on}/${draft.fnCount.total}`, icon: "settings" },
            ]}
          />
        </View>
      </Card>

      {groups.map((g) => {
        const editable = readOnlyAll ? [] : g.items.filter((i) => !i.locked);
        const anyOn = editable.some((i) => draft.isOn(i));
        return (
          <Card key={g.title} pad={0} style={{ overflow: "hidden" }}>
            <View style={s.head}>
              <Text style={s.groupTitle}>{g.title}</Text>
              {editable.length > 0 ? (
                <WebButton
                  size="sm"
                  variant="ghost"
                  label={anyOn ? "Cabut semua" : "Izinkan semua"}
                  onPress={() => draft.setMany(editable, !anyOn)}
                />
              ) : null}
            </View>
            {g.items.map((it) => (
              <Row key={it.permKey} item={it} on={draft.isOn(it)} lock={!!readOnlyAll || it.locked} onToggle={() => draft.toggle(it)} />
            ))}
          </Card>
        );
      })}
    </View>
  );
}

function Row({ item, on, lock, onToggle }: { item: PermItem; on: boolean; lock: boolean; onToggle: () => void }) {
  const note = item.lockedNote ?? (lock && item.roleAllows ? "Selalu aktif" : undefined);
  const denied = item.roleAllows && !on;
  return (
    <View style={[s.row, lock && { opacity: 0.65 }]}>
      <View style={{ flex: 1, minWidth: 0, paddingRight: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <Text style={s.label}>{item.label}</Text>
          {denied && !lock ? <Pill text="Dicabut" tone="red" size="sm" /> : null}
          {note ? <Pill text={note} tone="gray" size="sm" /> : null}
        </View>
        <Text style={s.desc}>{item.desc}</Text>
      </View>
      <Switch on={on} disabled={lock} onPress={onToggle} />
    </View>
  );
}

const s = StyleSheet.create({
  big: { fontSize: 26, fontWeight: "800", color: A.ink, letterSpacing: -0.5, fontFamily: FONT },
  bigOf: { fontSize: 14, fontWeight: "700", color: A.muted },
  sub: { fontSize: 12.5, color: A.muted, marginTop: 4, fontFamily: FONT },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingVertical: 12, backgroundColor: A.headerRow, borderBottomWidth: 1, borderBottomColor: A.borderSoft },
  groupTitle: { fontSize: 12, fontWeight: "800", color: A.muted, textTransform: "uppercase", letterSpacing: 0.5, fontFamily: FONT },
  row: { flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: A.borderSoft },
  label: { fontSize: 13.5, fontWeight: "700", color: A.ink, fontFamily: FONT },
  desc: { fontSize: 12, color: A.muted, marginTop: 2, fontFamily: FONT },
  track: { width: 40, height: 22, borderRadius: 11, justifyContent: "center" },
  thumb: { position: "absolute", left: 2, top: 2, width: 18, height: 18, borderRadius: 9, backgroundColor: "#fff" },
});
