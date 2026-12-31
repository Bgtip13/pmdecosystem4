import { Alert } from "react-native";
// ============================================================================
// Unduh CSV lewat browser (khusus WEB). Dipakai layar-layar *.web.tsx.
// Berkas native memakai src/lib/csvExport.ts (expo-sharing) — jangan dipakai di sini.
// ============================================================================

const cell = (v: any): string => {
  if (v === null || v === undefined) return "";
  const s = String(v).replace(/\r?\n/g, " ").trim();
  return /[",;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

// Pencatat unduhan (dipasang oleh DesktopShell → masuk log aktivitas supervisor).
let downloadLogger: ((fileName: string, rows: number) => void) | null = null;
export function setDownloadLogger(fn: ((fileName: string, rows: number) => void) | null) {
  downloadLogger = fn;
}

// Hak akses "Unduh CSV" (dipasang oleh PermissionGuard).
let csvBlocked = false;
export const CSV_BLOCKED_MSG = "Unduh CSV dinonaktifkan supervisor untuk akunmu.";
export function setCsvBlocked(v: boolean) { csvBlocked = v; }
export function isCsvBlocked() { return csvBlocked; }

export function notifyDownload(fileName: string, rows: number) {
  try { downloadLogger?.(fileName, rows); } catch {}
}

export function buildCsv(header: string[], rows: any[][]): string {
  const all = [header, ...rows].map((r) => r.map(cell).join(","));
  return "\uFEFF" + all.join("\r\n") + "\r\n";
}

// Mengembalikan false kalau browser tidak mendukung unduhan (mis. dirender di server).
export function downloadCsv(fileName: string, header: string[], rows: any[][]): boolean {
  if (typeof document === "undefined" || typeof URL === "undefined") return false;
  if (csvBlocked) { Alert.alert("Tidak bisa mengunduh", CSV_BLOCKED_MSG); return false; }
  const name = /\.csv$/i.test(fileName) ? fileName : `${fileName}.csv`;
  const csv = buildCsv(header, rows);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  try { downloadLogger?.(name, rows.length); } catch {}
  return true;
}
