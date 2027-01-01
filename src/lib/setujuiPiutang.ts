// Persetujuan AR Follow-Up dengan peringatan No Respon.
import { useMutation } from "convex/react";
import { Alert } from "react-native";
import { api } from "../../convex/_generated/api";

const PESAN = "Ada piutang NO RESPON. Tolong ditindaklanjuti.";

export function useSetujuiPiutang() {
  const tutup = useMutation(api.piutang.supervisorCloseTask);
  return async (args: any) => {
    const r: any = await tutup(args);
    if (!r?.noRespon) return r;
    const tanya = `${PESAN}\n\nTetap setujui?`;
    const ya = await new Promise<boolean>((ok) =>
      Alert.alert("Peringatan", tanya, [{ text: "Batal", style: "cancel", onPress: () => ok(false) }, { text: "Tetap setujui", onPress: () => ok(true) }], { onDismiss: () => ok(false) }));
    if (!ya) throw new Error("Belum disetujui. Tolong tindak lanjuti piutang No Respon.");
    return tutup({ ...args, tetap: true });
  };
}

export function useSetujuiPiutangMassal() {
  const tutup = useMutation(api.piutang.supervisorCloseMany);
  return async (args: any) => {
    const r: any = await tutup(args);
    if (r?.noRespon) {
      const nama = (r.tokoNoRespon ?? []).map((t: string) => `• ${t}`).join("\n");
      Alert.alert("Ada piutang No Respon", `${r.noRespon} data tidak ikut disetujui:\n\n${nama}`);
    }
    return r;
  };
}
