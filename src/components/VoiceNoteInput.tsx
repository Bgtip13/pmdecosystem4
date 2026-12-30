import { useEffect, useRef, useState } from "react";
import { TextInput, TextInputProps, TouchableOpacity, View } from "react-native";
import { ExpoSpeechRecognitionModule as Suara, useSpeechRecognitionEvent } from "expo-speech-recognition";
import { useColors } from "../lib/themeContext";
import { Text } from "./AppText";

let pemilik: object | null = null; // hanya satu kolom yang merekam pada satu waktu

export default function VoiceNoteInput({ value, onChangeText, style, ...rest }: TextInputProps & { value: string; onChangeText: (t: string) => void }) {
  const C = useColors();
  const saya = useRef({}).current;
  const awal = useRef("");
  const [rekam, setRekam] = useState(false);
  const [pesan, setPesan] = useState("");
  const selesai = () => { if (pemilik === saya) pemilik = null; setRekam(false); };

  useSpeechRecognitionEvent("result", (e) => {
    if (pemilik === saya) onChangeText(`${awal.current} ${e.results[0]?.transcript ?? ""}`.trim());
  });
  useSpeechRecognitionEvent("end", () => { if (pemilik === saya) selesai(); });
  useSpeechRecognitionEvent("error", (e) => {
    if (pemilik !== saya) return;
    selesai();
    setPesan(e.error === "no-speech" ? "Tidak ada suara terdengar." : "Rekaman suara gagal. Silakan ketik manual.");
  });
  useEffect(() => () => { if (pemilik === saya) { pemilik = null; try { Suara.abort(); } catch {} } }, []);

  const toggle = async () => {
    try {
      if (rekam) return Suara.stop();
      if (pemilik) return setPesan("Hentikan rekaman lain dulu.");
      if (!(await Suara.requestPermissionsAsync()).granted) return setPesan("Izin mikrofon ditolak. Aktifkan di Pengaturan HP.");
      pemilik = saya; awal.current = value; setPesan(""); setRekam(true);
      Suara.start({ lang: "id-ID", interimResults: true });
    } catch {
      selesai();
      setPesan("Perangkat ini tidak mendukung rekam suara.");
    }
  };

  return (
    <View>
      <TextInput {...rest} style={style} value={value} onChangeText={onChangeText} multiline />
      <TouchableOpacity accessibilityRole="button" onPress={toggle} style={{ alignSelf: "flex-start", marginTop: 8, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: rekam ? C.primary : C.primaryTint }}>
        <Text style={{ fontWeight: "700", fontSize: 12, color: rekam ? C.onPrimary : C.primary }}>{rekam ? "● Berhenti" : "🎤 Mulai Rekam"}</Text>
      </TouchableOpacity>
      {pesan ? <Text style={{ color: C.inkMuted, fontSize: 11, marginTop: 4 }}>{pesan}</Text> : null}
    </View>
  );
}
