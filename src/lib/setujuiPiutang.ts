// Persetujuan AR Follow-Up dengan peringatan No Respon.
import { useMutation } from "convex/react";
import { Alert, Platform } from "react-native";
import { api } from "../../convex/_generated/api";

const PESAN = "Ada piutang NO RESPON. Tolong ditindaklanjuti.";

export function useSetujuiPiutang() {
  const tutup = useMutation(api.piutang.supervisorCloseTask);
  return async (args: any) => {
    const r: any = await tutup(args);
    if (!r?.noRespon) return r;
    const tanya = `${PESAN}\n\nTetap setujui?`;
    const ya = Platform.OS === "web" ? window.confirm(tanya) : await new Promise<boolean>((ok) =>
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
      const t = `${r.noRespon} data tidak disetujui massal. ${PESAN}`;
      if (Platform.OS === "web") window.alert(t); else Alert.alert("Peringatan", t);
    }
    return r;
  };
}
