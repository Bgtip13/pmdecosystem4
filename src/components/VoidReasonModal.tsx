import { useEffect, useState } from "react";
import { Modal, View, Text, TextInput, TouchableOpacity, StyleSheet, Pressable, KeyboardAvoidingView, Platform } from "react-native";
import { theme } from "../lib/theme";
import { useColors, useStyles } from "../lib/themeContext";
import type { Colors } from "../lib/colors";

const { radius: R } = theme;

// Alasan cepat — ketuk untuk mengisi, boleh diubah/ditambah.
export const VOID_PRESETS = ["Dobel / duplikat", "Salah tarik data", "Tidak relevan", "Toko sudah tutup"];

// ===== Modal alasan VOID (HP & web) =====
// VOID = membatalkan tugas AR Follow-Up. Alasan WAJIB (min. 3 huruf) supaya jejaknya jelas di Riwayat & log.
export default function VoidReasonModal({
  visible, title, subtitle, busy, onClose, onConfirm,
}: {
  visible: boolean;
  title: string;
  subtitle?: string;
  busy?: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const C = useColors();
  const s = useStyles(createStyles);
  const [reason, setReason] = useState("");

  useEffect(() => { if (visible) setReason(""); }, [visible]);

  const ok = reason.trim().length >= 3 && !busy;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={s.wrap}>
          <Pressable style={StyleSheet.absoluteFill} onPress={busy ? undefined : onClose} />
          <View style={s.card}>
            <Text style={s.title}>{title}</Text>
            {subtitle ? <Text style={s.sub}>{subtitle}</Text> : null}

            <Text style={s.label}>ALASAN VOID (wajib)</Text>
            <View style={s.presetRow}>
              {VOID_PRESETS.map((p) => {
                const on = reason.trim() === p;
                return (
                  <TouchableOpacity key={p} style={[s.preset, on && s.presetOn]} onPress={() => setReason(p)} activeOpacity={0.8}>
                    <Text style={[s.presetText, on && s.presetTextOn]}>{p}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <TextInput
              style={s.input}
              value={reason}
              onChangeText={setReason}
              placeholder="Tulis alasan…"
              placeholderTextColor={C.inkFaint}
              multiline
              maxLength={200}
              editable={!busy}
            />

            <Text style={s.hint}>
              Tugas yang di-VOID keluar dari antrean dan tidak dihitung di penilaian. Masih bisa dikembalikan ke "Belum" dari Riwayat.
            </Text>

            <View style={s.btnRow}>
              <TouchableOpacity style={[s.btn, s.btnGhost]} onPress={onClose} disabled={busy}>
                <Text style={s.btnGhostText}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.btn, s.btnVoid, !ok && { opacity: 0.45 }]} onPress={() => ok && onConfirm(reason.trim())} disabled={!ok}>
                <Text style={s.btnVoidText}>{busy ? "Memproses…" : "VOID sekarang"}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const createStyles = (C: Colors) => StyleSheet.create({
  wrap: { flex: 1, backgroundColor: "rgba(16,24,40,0.5)", justifyContent: "center", alignItems: "center", padding: 20 },
  card: { width: "100%", maxWidth: 420, backgroundColor: C.card, borderRadius: 20, padding: 20 },
  title: { fontSize: 17, fontWeight: "800", color: C.ink },
  sub: { fontSize: 13, color: C.inkMuted, marginTop: 4, lineHeight: 19 },
  label: { fontSize: 10.5, fontWeight: "900", color: C.inkMuted, letterSpacing: 0.5, marginTop: 14, marginBottom: 6 },
  presetRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  preset: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface },
  presetOn: { backgroundColor: C.status.danger.fg, borderColor: C.status.danger.fg },
  presetText: { fontSize: 11.5, fontWeight: "700", color: C.inkSoft },
  presetTextOn: { color: C.onPrimary },
  input: { marginTop: 8, borderWidth: 1, borderColor: C.border, borderRadius: R.md, paddingHorizontal: 12, paddingVertical: 10, minHeight: 64, fontSize: 14, color: C.ink, textAlignVertical: "top" },
  hint: { fontSize: 11.5, color: C.inkMuted, lineHeight: 17, marginTop: 10 },
  btnRow: { flexDirection: "row", gap: 10, marginTop: 16 },
  btn: { flex: 1, borderRadius: R.md, paddingVertical: 12, alignItems: "center" },
  btnGhost: { borderWidth: 1, borderColor: C.border, backgroundColor: C.surface },
  btnGhostText: { fontWeight: "800", color: C.inkSoft, fontSize: 14 },
  btnVoid: { backgroundColor: C.status.danger.fg },
  btnVoidText: { fontWeight: "800", color: C.onPrimary, fontSize: 14 },
});
