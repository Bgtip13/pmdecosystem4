import { EXTERNAL_LINKS } from "./externalLinks";
// ===== MENU TAB HP (APK) =====
// Satu sumber untuk isi menu tiap tab di HP. Dipakai oleh:
//  - popup menu yang muncul di atas tab bar (components/TabBar.tsx)
//  - halaman tab (Laporan, SPV, hub SPK, Akun) → tampilan kotak ikon + nama yang sama
import type { Colors } from "./colors";
import { isOwnerLike } from "./roles";

export type MobileMenuItem = {
  key: string;
  label: string; // singkat: muat 2 baris di kotak
  icon: string; // nama AppIcon
  color: string;
  bg: string;
  to: string;
  badgeKey?: "spkAdmin" | "fuToko" | "approval" | "notif";
};

export type MobileMenuSection = { title?: string; items: MobileMenuItem[] };

/** Tab yang membuka popup menu saat diketuk. */
export const POPUP_TABS = ["spk", "spv", "laporan"] as const;

export const POPUP_TITLE: Record<string, string> = {
  spk: "Daftar SPK",
  spv: "Menu Supervisor",
  laporan: "Daftar Laporan",
};

export function laporanSections(C: Colors, role?: string | null): MobileMenuSection[] {
  const lain: MobileMenuSection = {
    title: "Aplikasi lain",
    items: EXTERNAL_LINKS.map((e) => ({ key: e.key, label: e.label, icon: e.icon, color: C.chip.info.fg, bg: C.chip.info.bg, to: e.url })),
  };
  const piutang: MobileMenuItem = { key: "piutang-semua", label: "Piutang Semua Area", icon: "wallet", color: C.chip.danger.fg, bg: C.chip.danger.bg, to: "/piutang-semua" };
  if (role === "ppic") return [{ items: [
    { key: "pcp", label: "PCP Bulanan", icon: "chart", color: C.chip.warning.fg, bg: C.chip.warning.bg, to: "/laporan-pcp" },
    { key: "pcp-mingguan", label: "PCP Mingguan", icon: "calendar", color: C.chip.info.fg, bg: C.chip.info.bg, to: "/laporan-pcp-mingguan" },
    piutang,
  ] }, lain];
  return [
    {
      items: [
        { key: "pcp", label: "PCP Bulanan", icon: "chart", color: C.chip.warning.fg, bg: C.chip.warning.bg, to: "/laporan-pcp" },
        { key: "pcp-mingguan", label: "PCP Mingguan", icon: "calendar", color: C.chip.info.fg, bg: C.chip.info.bg, to: "/laporan-pcp-mingguan" },
        { key: "dap", label: "Target vs Act", icon: "trend", color: C.chip.success.fg, bg: C.chip.success.bg, to: "/laporan-dap" },
        piutang,
      ],
    },
    lain,
  ];
}

export function spvSections(C: Colors, role?: string | null): MobileMenuSection[] {
  if (role !== "supervisor") return [];
  return [
    {
      title: "Pantau",
      items: [
        { key: "audit", label: "Audit Aktivitas", icon: "clock", color: C.chip.purple.fg, bg: C.chip.purple.bg, to: "/audit" },
        { key: "penilaian", label: "Penilaian Sales", icon: "chart", color: C.chip.success.fg, bg: C.chip.success.bg, to: "/spv-penilaian" },
        { key: "approval", label: "Persetujuan", icon: "check", color: C.role.supervisor, bg: C.purpleSoft, to: "/spv-approval", badgeKey: "approval" },
      ],
    },
    {
      title: "Kelola",
      items: [
        { key: "sinkron", label: "Sinkronisasi Data", icon: "sync", color: C.chip.success.fg, bg: C.chip.success.bg, to: "/sinkron" },
        { key: "izin", label: "Izin Sales", icon: "calendar", color: C.chip.warning.fg, bg: C.chip.warning.bg, to: "/izin" },
        { key: "kelola-akun", label: "Kelola Akun", icon: "key", color: C.chip.purple.fg, bg: C.chip.purple.bg, to: "/kelola-akun" },
        { key: "kelola-toko", label: "Kelola Toko", icon: "store", color: C.chip.info.fg, bg: C.chip.info.bg, to: "/kelola-toko" },
      ],
    },
  ];
}

export function spkSections(C: Colors, role?: string | null): MobileMenuSection[] {
  if (role === "ppic") return [{ title: "Tugas", items: [
    { key: "crm-order", label: "CRM Orderan", icon: "cart", color: C.cyan, bg: C.cyanSoft, to: "/crm-order" },
    { key: "spk-orderan", label: "Lost Order", icon: "lost", color: C.cyan, bg: C.cyanSoft, to: "/spk-orderan" },
    { key: "produk", label: "Produk per Toko", icon: "box", color: C.cyan, bg: C.cyanSoft, to: "/laporan-produk" },
  ] }];
  const owner = isOwnerLike(role);
  const field = role === "field";
  const tele = role === "telemarketing";
  const sup = role === "supervisor";
  if (!owner && !field && !tele && !sup) return role ? [{ title: "Tugas", items: [{ key: "crm-order", label: "CRM Orderan", icon: "cart", color: C.cyan, bg: C.cyanSoft, to: "/crm-order" }] }] : [];

  const kerja: MobileMenuItem[] = [];
  if (tele || role === "supervisor") kerja.push({ key: "spk-orderan", label: "Lost Order", icon: "lost", color: C.cyan, bg: C.cyanSoft, to: "/spk-orderan" });
  kerja.push({ key: "crm-order", label: "CRM Orderan", icon: "cart", color: C.cyan, bg: C.cyanSoft, to: "/crm-order" });
  if (!owner && !field) {
    kerja.unshift({ key: "admin", label: "AR Follow-Up", icon: "wallet", color: C.chip.warning.fg, bg: C.chip.warning.bg, to: "/spk?sec=admin", badgeKey: "spkAdmin" });
    kerja.push({ key: "toko", label: "FU Toko", icon: "phone", color: C.chip.danger.fg, bg: C.chip.danger.bg, to: "/toko-aktif", badgeKey: "fuToko" });
  }
  if (sup || field) {
    kerja.push({ key: "jadwal", label: "Visit Plan", icon: "calendar", color: C.chip.info.fg, bg: C.chip.info.bg, to: "/jadwal" });
  }

  // Penjualan toko (dipindah dari menu Laporan).
  kerja.push({ key: "produk", label: "Produk per Toko", icon: "box", color: C.cyan, bg: C.cyanSoft, to: "/laporan-produk" });

  kerja.push({ key: "peta", label: "Map Kunjungan", icon: "pin", color: C.chip.info.fg, bg: C.chip.info.bg, to: "/peta" });

  const riwayat: MobileMenuItem[] = [
    { key: "done", label: "Riwayat Follow-up", icon: "checkDone", color: C.chip.success.fg, bg: C.chip.success.bg, to: "/spk?sec=done" },
  ];
  if (role !== "akunting") {
    riwayat.push({ key: "riwayat", label: "Riwayat Kunjungan", icon: "pin", color: C.chip.purple.fg, bg: C.chip.purple.bg, to: "/spk?sec=riwayat" });
  }

  const out: MobileMenuSection[] = [];
  if (kerja.length) out.push({ title: "Tugas", items: kerja });
  out.push({ title: "Riwayat", items: riwayat });
  return out;
}

export function sectionsForTab(tab: string, C: Colors, role?: string | null): MobileMenuSection[] {
  if (tab === "laporan") return laporanSections(C, role);
  if (tab === "spv") return spvSections(C, role);
  if (tab === "spk") return spkSections(C, role);
  return [];
}
