// ===== MODUL MENU WEB (gaya Accurate Online) =====
// Sidebar web hanya menampilkan beberapa MODUL. Klik modul → popup melayang berisi kartu menu
// yang dikelompokkan per bagian dan diberi warna per jenis:
//   hijau = transaksi • biru = data master • oranye = laporan • ungu = riwayat/pantau
//   abu = sistem • tosca = aplikasi lain.
// Aturan: layar baru untuk web daftarkan di sini (tambahkan ke items modul yang cocok).
// Hak akses per peran memakai daftar `roles` yang sama dengan menuCatalog.ts.

import type { MenuRole } from "./menuCatalog";
import { EXTERNAL_LINKS } from "./externalLinks";

export type TileKind = "transaksi" | "master" | "laporan" | "riwayat" | "sistem" | "link";

export const TILE_COLORS: Record<TileKind, { bg: string; border: string; fg: string }> = {
  transaksi: { bg: "#DCFCE7", border: "#86EFAC", fg: "#15803D" },
  master: { bg: "#DBEAFE", border: "#93C5FD", fg: "#1D4ED8" },
  laporan: { bg: "#FFEDD5", border: "#FDBA74", fg: "#C2410C" },
  riwayat: { bg: "#F3E8FF", border: "#D8B4FE", fg: "#7E22CE" },
  sistem: { bg: "#F1F5F9", border: "#CBD5E1", fg: "#475569" },
  link: { bg: "#CCFBF1", border: "#5EEAD4", fg: "#0F766E" },
};

export type WebItem = {
  key: string;
  label: string;
  desc: string;
  icon: string; // nama AppIcon
  kind: TileKind;
  section: string; // judul bagian di dalam modul
  roles: MenuRole[] | "all";
  href?: string; // layar di dalam aplikasi
  url?: string; // aplikasi lain (dibuka di tab baru)
  badge?: "spk" | "approval";
};

export type WebModule = {
  key: string;
  label: string; // label di sidebar (pendek)
  title: string; // judul halaman
  sub: string;
  icon: string;
  /** Awalan path layar detail yang ikut menyalakan modul ini di sidebar. */
  paths: string[];
  items: WebItem[];
};

const OWNERISH: MenuRole[] = ["owner", "hr", "akunting"];
const SEMUA: MenuRole[] = [...OWNERISH, "supervisor", "field", "telemarketing"];
const NON_FIELD: MenuRole[] = [...OWNERISH, "supervisor", "telemarketing"];
const SPK_ADMIN: MenuRole[] = ["supervisor", "telemarketing", ...OWNERISH];
const SUPERVISOR: MenuRole[] = ["supervisor"];
const SPV_OWNER: MenuRole[] = ["supervisor", ...OWNERISH];
const TANPA_AKUNTING: MenuRole[] = ["owner", "hr", "supervisor", "telemarketing"];
const KUNJUNGAN: MenuRole[] = ["owner", "hr", "supervisor", "telemarketing", "field"];

const ext = (key: string) => EXTERNAL_LINKS.find((e) => e.key === key)!;

export const WEB_MODULES: WebModule[] = [
  {
    key: "operasional",
    label: "Operasional",
    title: "Operasional",
    sub: "Tugas harian: SPK, jadwal, follow-up toko, dan riwayatnya",
    icon: "clipboard",
    paths: ["/spk", "/spk-detail", "/spk-detail-order", "/jadwal", "/visit-detail", "/toko-aktif", "/toko-baru", "/kelola-toko", "/izin", "/riwayat", "/store", "/laporan-produk", "/crm-order", "/spk-orderan"],
    items: [
      { key: "spk", label: "SPK Admin", desc: "Antrean follow-up piutang & orderan", icon: "clipboard", kind: "transaksi", section: "Transaksi", roles: SPK_ADMIN, href: "/spk", badge: "spk" },
      { key: "jadwal", label: "SPK Jadwal", desc: "Kunjungan sesuai jadwal bulanan", icon: "calendar", kind: "transaksi", section: "Transaksi", roles: ["field", "supervisor", ...OWNERISH], href: "/jadwal" },
      { key: "jadwal-susun", label: "Susun Jadwal", desc: "Atur dan geser jadwal kunjungan", icon: "list", kind: "transaksi", section: "Transaksi", roles: ["field", "supervisor"], href: "/jadwal/susun" },
      { key: "toko-aktif", label: "FU Toko", desc: "Toko belum ambil bulan ini", icon: "phone", kind: "transaksi", section: "Transaksi", roles: NON_FIELD, href: "/toko-aktif" },
      { key: "produk", label: "Produk per Toko", desc: "Produk yang diambil toko per bulan, per brand", icon: "box", kind: "transaksi", section: "Transaksi", roles: NON_FIELD, href: "/laporan-produk" },
      { key: "crm-order", label: "CRM Orderan", desc: "Input order WhatsApp dan realisasinya", icon: "box", kind: "transaksi", section: "Transaksi", roles: SPV_OWNER, href: "/crm-order" },
      { key: "spk-orderan", label: "SPK Orderan", desc: "Cek realisasi order dan isi alasan", icon: "clipboard", kind: "transaksi", section: "Transaksi", roles: ["telemarketing", "supervisor"], href: "/spk-orderan" },
      { key: "toko-baru", label: "Toko Baru", desc: "Daftarkan toko beserta lokasi", icon: "plus", kind: "transaksi", section: "Transaksi", roles: ["field", "supervisor"], href: "/toko-baru" },
      { key: "izin", label: "Izin Sales", desc: "Tandai sales tidak masuk / tidak keliling", icon: "calendar", kind: "transaksi", section: "Transaksi", roles: ["supervisor", "hr"], href: "/izin" },

      { key: "kelola-toko", label: "Kelola Toko", desc: "Cari, tambah, dan perbarui data toko", icon: "store", kind: "master", section: "Data Master", roles: [...SEMUA], href: "/kelola-toko" },

      { key: "riwayat-kunjungan", label: "Riwayat Kunjungan", desc: "Kunjungan sales yang sudah selesai", icon: "pin", kind: "riwayat", section: "Riwayat", roles: KUNJUNGAN, href: "/riwayat?tab=kunjungan" },
      { key: "riwayat-admin", label: "Riwayat Follow-up Admin", desc: "Follow-up piutang & orderan yang selesai", icon: "checkDone", kind: "riwayat", section: "Riwayat", roles: SEMUA, href: "/riwayat?tab=admin" },
    ],
  },
  {
    key: "laporan",
    label: "Laporan",
    title: "Laporan",
    sub: "Pencapaian penjualan, target, operasional, dan piutang",
    icon: "chart",
    paths: ["/laporan", "/laporan-pcp", "/laporan-pcp-mingguan", "/laporan-dap", "/piutang-semua"],
    items: [
      { key: "pcp", label: "PCP Bulanan", desc: "Pencapaian & target per area/bulan", icon: "chart", kind: "laporan", section: "Penjualan", roles: NON_FIELD, href: "/laporan-pcp" },
      { key: "pcp-mingguan", label: "PCP Mingguan", desc: "Pencapaian per minggu (M1–M5)", icon: "calendar", kind: "laporan", section: "Penjualan", roles: NON_FIELD, href: "/laporan-pcp-mingguan" },
      { key: "dap", label: "Target vs Aktual", desc: "Pencapaian per toko (DAP)", icon: "trend", kind: "laporan", section: "Penjualan", roles: NON_FIELD, href: "/laporan-dap" },
      { key: "piutang-semua", label: "Piutang Semua Area", desc: "Piutang per pelanggan, umur & area", icon: "wallet", kind: "laporan", section: "Keuangan", roles: SUPERVISOR, href: "/piutang-semua" },
    ],
  },
  {
    key: "pantau",
    label: "Pantau",
    title: "Pantau & Penilaian",
    sub: "Penilaian kinerja, persetujuan, dan jejak aktivitas",
    icon: "eye",
    paths: ["/spv", "/spv-approval", "/spv-penilaian", "/penilaian", "/live", "/audit", "/sinkron"],
    items: [
      { key: "penilaian", label: "Rapor Saya", desc: "Penilaian bulanan pribadi", icon: "star", kind: "laporan", section: "Penilaian", roles: ["field", "telemarketing"], href: "/penilaian" },
      { key: "spv-penilaian", label: "Penilaian Sales & Telemarketing", desc: "On-track / tidak per orang", icon: "chart", kind: "laporan", section: "Penilaian", roles: SPV_OWNER, href: "/spv-penilaian" },
      { key: "sinkron", label: "Sinkronisasi Data", desc: "Tarik data terbaru secara manual, per jenis data", icon: "sync", kind: "transaksi", section: "Data", roles: SUPERVISOR, href: "/sinkron" },
      { key: "live", label: "Pantau Live", desc: "Sales yang sedang berkunjung hari ini", icon: "eye", kind: "riwayat", section: "Pantau", roles: SPV_OWNER, href: "/live" },
      { key: "spv", label: "Ringkasan Supervisor", desc: "Ringkasan aktivitas & pintasan supervisor", icon: "shield", kind: "riwayat", section: "Pantau", roles: SUPERVISOR, href: "/spv" },
      { key: "spv-approval", label: "Persetujuan", desc: "Perubahan jadwal & usulan lokasi toko", icon: "check", kind: "transaksi", section: "Persetujuan", roles: SUPERVISOR, href: "/spv-approval", badge: "approval" },
      { key: "audit", label: "Log Aktivitas", desc: "Siapa mengubah / menghapus apa, kapan", icon: "list", kind: "sistem", section: "Jejak Aktivitas", roles: SUPERVISOR, href: "/audit" },
      { key: "aktivitas-tim", label: "Aktivitas Tim", desc: "Feed langsung aktivitas semua akun", icon: "bell", kind: "sistem", section: "Jejak Aktivitas", roles: SUPERVISOR, href: "/notifikasi?tab=aktivitas" },
    ],
  },
  {
    key: "sistem",
    label: "Sistem",
    title: "Sistem",
    sub: "Akun, komunikasi, dan aplikasi PMD lainnya",
    icon: "settings",
    paths: ["/akun", "/kelola-akun", "/ganti-password", "/notifikasi", "/chat"],
    items: [
      { key: "kelola-akun", label: "Kelola Akun", desc: "Ubah peran / area, reset password, hak akses", icon: "key", kind: "master", section: "Akun", roles: SUPERVISOR, href: "/kelola-akun" },
      { key: "akun", label: "Akun Saya", desc: "Profil, peran, dan pengaturan aplikasi", icon: "user", kind: "sistem", section: "Akun", roles: "all", href: "/akun" },
      { key: "ganti-password", label: "Ganti Password", desc: "Ganti kata sandi akun kamu", icon: "lock", kind: "sistem", section: "Akun", roles: "all", href: "/ganti-password" },
      { key: "notifikasi", label: "Notifikasi", desc: "Pemberitahuan tugas; supervisor bisa kirim pengumuman", icon: "bell", kind: "sistem", section: "Komunikasi", roles: "all", href: "/notifikasi" },
      { key: "chat", label: "Chat Internal", desc: "Pesan dengan tim", icon: "chat", kind: "sistem", section: "Komunikasi", roles: "all", href: "/chat" },
      { key: "portal-pmd", label: ext("portal-pmd").label, desc: ext("portal-pmd").desc, icon: "grid", kind: "link", section: "Aplikasi PMD", roles: "all", url: ext("portal-pmd").url },
      { key: "cek-ekspedisi", label: ext("cek-ekspedisi").label, desc: ext("cek-ekspedisi").desc, icon: "box", kind: "link", section: "Aplikasi PMD", roles: "all", url: ext("cek-ekspedisi").url },
    ],
  },
];

export const itemVisible = (it: WebItem, role?: string | null) =>
  !!role && (it.roles === "all" || it.roles.includes(role as MenuRole));

/** Item modul yang boleh dilihat peran ini. */
export function itemsFor(mod: WebModule, role?: string | null) {
  return mod.items.filter((it) => itemVisible(it, role));
}

/** Item modul dikelompokkan per bagian (urutan kemunculan dipertahankan). */
export function sectionsFor(mod: WebModule, role?: string | null) {
  const out: { title: string; items: WebItem[] }[] = [];
  for (const it of itemsFor(mod, role)) {
    let g = out.find((x) => x.title === it.section);
    if (!g) { g = { title: it.section, items: [] }; out.push(g); }
    g.items.push(it);
  }
  return out;
}

/** Modul yang punya minimal satu menu untuk peran ini. */
export const modulesFor = (role?: string | null) => WEB_MODULES.filter((m) => itemsFor(m, role).length > 0);

/** Modul mana yang sedang aktif untuk path tertentu (null = tidak ada, mis. /beranda). */
export function moduleForPath(pathname: string): string | null {
  const p = pathname.replace(/\/+$/, "") || "/";
  let best: { key: string; len: number } | null = null;
  for (const mod of WEB_MODULES) {
    const prefixes = [...mod.paths, ...mod.items.map((i) => (i.href ?? "").split("?")[0]).filter(Boolean)];
    for (const pre of prefixes) {
      if ((p === pre || p.startsWith(pre + "/")) && (!best || pre.length > best.len)) best = { key: mod.key, len: pre.length };
    }
  }
  return best?.key ?? null;
}
