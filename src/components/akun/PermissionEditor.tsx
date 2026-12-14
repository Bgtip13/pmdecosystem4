// ===== EDITOR HAK AKSES (HP) =====
// Daftar seluruh menu & fungsi + saklar izinkan/cabut. Hanya dipakai supervisor di detail akun.
import { useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet, Switch } from "react-native";
import { useColors, useStyles } from "../../lib/themeContext";
import type { Colors } from "../../lib/colors";
import type { PermDraft, PermGroup, PermItem } from "../../lib/permissions";
import { theme } from "../../lib/theme";
const { radius: R } = theme;

export default function PermissionEditor({ draft, readOnlyAll }: { draft: PermDraft; readOnlyAll?: boolean }) {
  const C = useColors();
  const styles = useStyles(createStyles);
  const [tab, setTab] = useState<"menu" | "fn">("menu");

  const groups: PermGroup[] = tab === "menu" ? draft.menuGroups : draft.fnGroups;
  const all = { on: draft.menuCount.on + draft.fnCount.on, total: draft.menuCount.total + draft.fnCount.total };

  return (
    <View>
      <View style={styles.summary}>
        <Text style={styles.sumBig}>{all.on}<Text style={styles.sumOf}> / {all.total} izin aktif</Text></Text>
        <Text style={styles.sumSub}>
          Menu {draft.menuCount.on}/{draft.menuCount.total}  •  Fungsi {draft.fnCount.on}/{draft.fnCount.total}
        </Text>
        {readOnlyAll ? (
          <Text style={styles.sumNote}>Supervisor selalu punya akses penuh dan tidak bisa dibatasi.</Text>
        ) : (
          <Text style={styles.sumNote}>Matikan saklar untuk mencabut izin. Perubahan berlaku setelah “Simpan Perubahan”.</Text>
        )}
      </View>

      <View style={styles.tabs}>
        {([["menu", `Menu (${draft.menuCount.on}/${draft.menuCount.total})`], ["fn", `Fungsi (${draft.fnCount.on}/${draft.fnCount.total})`]] as const).map(([k, lbl]) => (
          <TouchableOpacity key={k} style={[styles.tab, tab === k && styles.tabOn]} onPress={() => setTab(k)} activeOpacity={0.8}>
            <Text style={[styles.tabText, tab === k && styles.tabTextOn]}>{lbl}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {groups.map((g) => {
        const editable = readOnlyAll ? [] : g.items.filter((i) => !i.locked);
        const anyOn = editable.some((i) => draft.isOn(i));
        return (
          <View key={g.title} style={{ marginTop: 14 }}>
            <View style={styles.groupHead}>
              <Text style={styles.groupTitle}>{g.title}</Text>
              {editable.length > 0 ? (
                <TouchableOpacity onPress={() => draft.setMany(editable, !anyOn)} hitSlop={8}>
                  <Text style={styles.groupAction}>{anyOn ? "Cabut semua" : "Izinkan semua"}</Text>
                </TouchableOpacity>
              ) : null}
            </View>
            <View style={styles.card}>
              {g.items.map((it, idx) => (
                <Row key={it.permKey} item={it} first={idx === 0} on={draft.isOn(it)}
                  lock={!!readOnlyAll || it.locked} onToggle={() => draft.toggle(it)} />
              ))}
            </View>
          </View>
        );
      })}
    </View>
  );
}

function Row({ item, first, on, lock, onToggle }: { item: PermItem; first: boolean; on: boolean; lock: boolean; onToggle: () => void }) {
  const C = useColors();
  const styles = useStyles(createStyles);
  const note = item.lockedNote ?? (lock && item.roleAllows ? "Selalu aktif" : undefined);
  const denied = item.roleAllows && !on;
  return (
    <View style={[styles.row, !first && styles.rowBorder, lock && { opacity: 0.6 }]}>
      <View style={{ flex: 1, paddingRight: 10 }}>
        <Text style={styles.rowLabel}>{item.label}</Text>
        <Text style={styles.rowDesc} numberOfLines={2}>{item.desc}</Text>
        {note ? <Text style={styles.rowNote}>{note}</Text> : null}
        {denied && !lock ? <Text style={styles.rowDenied}>Dicabut supervisor</Text> : null}
      </View>
      <Switch
        value={on}
        onValueChange={onToggle}
        disabled={lock}
        trackColor={{ false: C.border, true: C.status.success.fg }}
        thumbColor="#FFFFFF"
      />
    </View>
  );
}

const createStyles = (C: Colors) => StyleSheet.create({
  summary: { backgroundColor: C.surface, borderRadius: R.lg, borderWidth: 1, borderColor: C.border, padding: 16 },
  sumBig: { fontSize: 24, fontWeight: "800", color: C.ink },
  sumOf: { fontSize: 14, fontWeight: "700", color: C.inkMuted },
  sumSub: { fontSize: 12.5, color: C.inkMuted, marginTop: 4, fontWeight: "600" },
  sumNote: { fontSize: 12, color: C.inkMuted, marginTop: 8, lineHeight: 17 },
  tabs: { flexDirection: "row", marginTop: 12, backgroundColor: C.surfaceTint, borderRadius: R.pill, padding: 4 },
  tab: { flex: 1, alignItems: "center", paddingVertical: 9, borderRadius: R.pill },
  tabOn: { backgroundColor: C.primary },
  tabText: { fontSize: 13, fontWeight: "700", color: C.inkSoft },
  tabTextOn: { color: C.onPrimary },
  groupHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6, paddingHorizontal: 2 },
  groupTitle: { fontSize: 12, fontWeight: "800", color: C.inkMuted, textTransform: "uppercase", letterSpacing: 0.4 },
  groupAction: { fontSize: 12.5, fontWeight: "800", color: C.primary },
  card: { backgroundColor: C.surface, borderRadius: R.lg, borderWidth: 1, borderColor: C.border, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", paddingVertical: 12, paddingHorizontal: 14 },
  rowBorder: { borderTopWidth: 1, borderTopColor: C.divider },
  rowLabel: { fontSize: 14, fontWeight: "700", color: C.ink },
  rowDesc: { fontSize: 12, color: C.inkMuted, marginTop: 2, lineHeight: 16 },
  rowNote: { fontSize: 11.5, fontWeight: "700", color: C.inkMuted, marginTop: 4 },
  rowDenied: { fontSize: 11.5, fontWeight: "800", color: C.status.danger.fg, marginTop: 4 },
});
