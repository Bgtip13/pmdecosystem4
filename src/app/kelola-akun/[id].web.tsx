// Detail akun versi WEB: profil, peran/area, dan HAK AKSES menu & fungsi.
// Hanya supervisor. Semua perubahan tercatat di Log Aktivitas.
import { useEffect, useState } from "react";
import { View, Text, StyleSheet } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import DesktopShell from "../../components/desktop/DesktopShell";
import PermissionEditorWeb from "../../components/desktop/PermissionEditorWeb";
import { A, FONT } from "../../components/desktop/tokens";
import { Avatar, Card, EmptyState, FilterChip, Pill, WebButton } from "../../components/desktop/ui";
import type { Tone } from "../../components/desktop/ui";
import { ROLE_LABEL } from "../../lib/roles";
import { usePermDraft } from "../../lib/permissions";
import { toFriendlyError } from "../../lib/msg";

const ROLES: [string, string][] = [["owner", "Owner"], ["field", "Sales Lapangan"], ["telemarketing", "Telemarketing"], ["supervisor", "Supervisor"], ["hr", "HR"], ["akunting", "Akunting"]];
const NO_AREA = ["supervisor", "owner", "hr", "akunting"];
const AREAS = ["SOLO", "DIY", "SEMARANG"];
const ROLE_TONE: Record<string, Tone> = { owner: "violet", supervisor: "blue", field: "green", telemarketing: "amber", hr: "red", akunting: "gray" };

export default function DetailAkunWeb() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const viewer = useQuery(api.users.viewer) as any;
  const list = useQuery(api.users.listUsersManage, {}) as any;
  const updateUser = useMutation(api.users.updateUserRoleArea);
  const setPerms = useMutation(api.users.setUserPermissions);

  const target = (list ?? []).find((u: any) => String(u._id) === String(id));
  const [role, setRole] = useState("field");
  const [area, setArea] = useState("SOLO");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const draft = usePermDraft(role, target?.permDenied ?? []);

  useEffect(() => {
    if (!target) return;
    setRole(target.role);
    setArea(target.area ?? "SOLO");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target?._id, target?.role, target?.area]);
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(null), 4500); return () => clearTimeout(t); }, [msg]);

  const back = () => { if (router.canGoBack()) router.back(); else router.replace("/kelola-akun" as any); };
  const denied = !!viewer && viewer.role !== "supervisor";
  const isSelf = !!viewer && String(viewer._id) === String(id);
  const noArea = NO_AREA.includes(role);
  const roleChanged = !!target && (role !== target.role || (!noArea && area !== (target.area ?? "SOLO")));
  const changed = roleChanged || (role !== "supervisor" && draft.dirty);

  const onSave = async () => {
    if (!target) return;
    setBusy(true); setMsg(null);
    try {
      if (roleChanged) {
        await updateUser({ userId: target._id, role: role as any, area: noArea ? undefined : (area as any) });
      }
      if (role !== "supervisor" && draft.dirty) {
        await setPerms({ userId: target._id, denied: draft.payload });
        draft.markSaved();
      }
      setMsg({ ok: true, text: `Akun ${target.name} diperbarui.` });
    } catch (e) {
      setMsg({ ok: false, text: toFriendlyError(e) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <DesktopShell
      active="spv"
      title={target ? target.name : "Detail akun"}
      subtitle="Peran, area, dan hak akses menu & fungsi — semua perubahan tercatat di Log Aktivitas"
      right={<View style={{ flexDirection: "row", gap: 8 }}>
        <WebButton label="Kembali" icon="back" variant="ghost" onPress={back} />
        {!denied && target ? <WebButton label={busy ? "Menyimpan…" : "Simpan perubahan"} icon="save" disabled={busy || !changed} onPress={onSave} /> : null}
      </View>}
    >
      {!viewer || list === undefined ? (
        <Text style={s.sub}>Memuat…</Text>
      ) : denied ? (
        <Card><EmptyState icon="lock" title="Khusus Supervisor" desc="Akun Anda tidak memiliki akses ke halaman ini." action={<WebButton label="Kembali" onPress={() => router.replace("/beranda" as any)} />} /></Card>
      ) : !target ? (
        <Card><EmptyState icon="users" title="Akun tidak ditemukan" action={<WebButton label="Kembali" onPress={back} />} /></Card>
      ) : (
        <View style={{ gap: 16 }}>
          {msg ? (
            <View style={[s.toast, { backgroundColor: msg.ok ? A.greenSoft : A.redSoft }]}>
              <Text style={{ fontSize: 13, fontWeight: "700", color: msg.ok ? A.green : A.red, fontFamily: FONT }}>{msg.text}</Text>
            </View>
          ) : null}

          <Card>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
              <Avatar name={target.name} size={52} />
              <View style={{ flex: 1, minWidth: 200 }}>
                <Text style={s.name}>{target.name}</Text>
                <Text style={s.sub}>@{String(target.email ?? "").replace("@pmd.local", "") || "-"}</Text>
              </View>
              <Pill text={ROLE_LABEL[target.role] ?? target.role} tone={ROLE_TONE[target.role] ?? "gray"} />
              {target.mustChangePassword ? <Pill text="Wajib ganti password" tone="amber" dot /> : null}
            </View>
          </Card>

          <Card>
            <Text style={s.cardTitle}>Peran & area</Text>
            <View style={{ gap: 12, marginTop: 12 }}>
              <View style={{ gap: 6 }}>
                <Text style={s.label}>Peran</Text>
                <View style={s.chips}>
                  {ROLES.map(([k, l]) => (
                    <FilterChip key={k} label={l} on={role === k} onPress={() => { if (!(isSelf && k !== "supervisor")) setRole(k); }} />
                  ))}
                </View>
                {isSelf ? <Text style={s.sub}>Kamu tidak bisa menurunkan peranmu sendiri dari Supervisor.</Text> : null}
              </View>
              {!noArea ? (
                <View style={{ gap: 6 }}>
                  <Text style={s.label}>Area</Text>
                  <View style={s.chips}>{AREAS.map((a) => <FilterChip key={a} label={a} on={area === a} onPress={() => setArea(a)} />)}</View>
                </View>
              ) : (
                <Text style={s.sub}>Peran ini melihat semua area — tidak terikat area tertentu.</Text>
              )}
            </View>
          </Card>

          <Text style={s.section}>Hak akses menu & fungsi</Text>
          <PermissionEditorWeb draft={draft} readOnlyAll={role === "supervisor"} />
        </View>
      )}
    </DesktopShell>
  );
}

const s = StyleSheet.create({
  name: { fontSize: 18, fontWeight: "800", color: A.ink, letterSpacing: -0.3, fontFamily: FONT },
  sub: { fontSize: 12.5, color: A.muted, marginTop: 2, fontFamily: FONT },
  cardTitle: { fontSize: 15, fontWeight: "700", color: A.ink, fontFamily: FONT },
  section: { fontSize: 15, fontWeight: "800", color: A.ink, marginTop: 8, fontFamily: FONT },
  label: { fontSize: 12.5, fontWeight: "700", color: A.inkSoft, fontFamily: FONT },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  toast: { borderRadius: 14, paddingHorizontal: 16, paddingVertical: 12 },
});
