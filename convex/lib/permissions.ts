// ===== KATALOG HAK AKSES (menu + fungsi) =====
// File murni TypeScript (tanpa import Convex) supaya bisa dipakai backend DAN layar aplikasi.
//
// MODEL IZIN
//   Izin efektif sebuah akun = bawaan PERAN (siapa yang memang boleh) DIKURANGI daftar
//   `permDenied` milik akun itu. Supervisor mengatur daftar tersebut di Kelola Akun.
//   - Izin hanya bisa DICABUT dari yang sudah menjadi hak perannya. Menambah hak di luar
//     peran dilakukan dengan mengubah peran (backend tiap fungsi tetap mengecek peran).
//   - Akun SUPERVISOR tidak pernah bisa dibatasi (mencegah terkunci dari sistem sendiri).
//   - Hanya supervisor yang boleh mengubah izin (lihat users.setUserPermissions).
//
// KUNCI
//   "menu:<key>"  → menu/layar. <key> = key di src/lib/menuCatalog.ts
//   "fn:<key>"    → fungsi/aksi (tambah, ubah, hapus, kirim, unduh, dst.)
// Kalau menambah menu atau fungsi baru: daftarkan di sini, lalu pasang penjaga di backend.

export type PermRole =
  | "owner" | "supervisor" | "field" | "telemarketing" | "ppic" | "hr" | "akunting";

export const ALL_ROLES: PermRole[] = ["owner", "supervisor", "field", "telemarketing", "ppic", "hr", "akunting"];

const SPV: PermRole[] = ["supervisor"];
const OWNERISH: PermRole[] = ["owner", "hr", "akunting"];

export type FnPerm = {
  key: string;     // tanpa awalan "fn:"
  label: string;
  desc: string;
  group: string;
  roles: PermRole[]; // peran yang SECARA BAWAAN boleh
};

export const FN_GROUPS = [
  "Kunjungan Sales",
  "Jadwal",
  "Toko",
  "Follow-up",
  "Izin & Event",
  "Komunikasi",
  "Data & Laporan",
  "Akun",
] as const;

export const FUNCTIONS: FnPerm[] = [
  // ===== Kunjungan Sales =====
  { key: "kunjungan-catat", group: "Kunjungan Sales", label: "Mulai & selesaikan kunjungan",
    desc: "Check-in di toko, isi hasil, check-out (termasuk kunjungan dadakan)", roles: ["field", "supervisor"] },
  { key: "kunjungan-edit", group: "Kunjungan Sales", label: "Ubah hasil kunjungan",
    desc: "Mengoreksi hasil kunjungan yang sudah check-out", roles: ["field", "supervisor"] },
  { key: "kunjungan-manual", group: "Kunjungan Sales", label: "Tambah kunjungan manual",
    desc: "Mencatat kunjungan atas nama sales", roles: SPV },
  { key: "kunjungan-tutup", group: "Kunjungan Sales", label: "Setujui / tutup kunjungan",
    desc: "Menutup kunjungan (satuan maupun banyak sekaligus)", roles: SPV },
  { key: "kunjungan-hapus", group: "Kunjungan Sales", label: "Hapus kunjungan",
    desc: "Menghapus data kunjungan", roles: SPV },

  // ===== Jadwal =====
  { key: "jadwal-susun", group: "Jadwal", label: "Susun jadwal kunjungan",
    desc: "Menyusun, menggeser, menghapus susunan & menambah kunjungan dadakan", roles: ["field", "supervisor", "owner"] },
  { key: "jadwal-ajukan", group: "Jadwal", label: "Ajukan geser / batal jadwal",
    desc: "Pengajuan perubahan jadwal dari sheet ke supervisor", roles: ["field"] },
  { key: "jadwal-ubah", group: "Jadwal", label: "Geser / batalkan jadwal langsung",
    desc: "Mengubah jadwal tanpa pengajuan", roles: ["supervisor", "owner"] },
  { key: "jadwal-putuskan", group: "Jadwal", label: "Setujui / tolak pengajuan jadwal",
    desc: "Memutuskan pengajuan geser/batal dari sales", roles: ["supervisor", "owner"] },
  { key: "jadwal-sinkron", group: "Jadwal", label: "Tarik jadwal dari sheet",
    desc: "Sinkron manual jadwal bulanan", roles: SPV },

  // ===== Toko =====
  { key: "toko-tambah", group: "Toko", label: "Daftarkan toko baru",
    desc: "Menambah toko beserta foto & titik lokasi", roles: ["field", "supervisor"] },
  { key: "toko-ubah", group: "Toko", label: "Ubah data toko",
    desc: "Mengubah nama, alamat, area, titik lokasi", roles: SPV },
  { key: "toko-impor", group: "Toko", label: "Impor data toko",
    desc: "Impor massal dari file", roles: SPV },
  { key: "toko-hubungkan", group: "Toko", label: "Hubungkan toko ke jadwal",
    desc: "Menyambungkan nama toko di jadwal dengan data toko", roles: ["supervisor", "owner"] },
  { key: "toko-lokasi-ajukan", group: "Toko", label: "Usulkan perubahan lokasi toko",
    desc: "Mengajukan titik lokasi baru untuk disetujui supervisor", roles: ["field", "supervisor"] },
  { key: "toko-lokasi-putuskan", group: "Toko", label: "Setujui / tolak usulan lokasi",
    desc: "Memutuskan usulan lokasi toko", roles: SPV },

  // ===== Follow-up =====
  { key: "fu-piutang", group: "Follow-up", label: "Isi follow-up piutang",
    desc: "Mengisi hasil telepon tagihan piutang", roles: ["telemarketing", "supervisor"] },
  { key: "fu-order", group: "Follow-up", label: "Isi follow-up order",
    desc: "Mengisi hasil follow-up order", roles: ["telemarketing", "supervisor"] },
  { key: "fu-toko", group: "Follow-up", label: "Telepon & isi hasil FU Toko",
    desc: "Menandai telepon dan menyimpan hasil FU Toko", roles: ["telemarketing", "supervisor"] },
  { key: "fu-tutup", group: "Follow-up", label: "Setujui / tutup / buka ulang follow-up",
    desc: "Review follow-up telemarketing", roles: SPV },
  { key: "fu-void", group: "Follow-up", label: "VOID follow-up",
    desc: "Membatalkan tugas follow-up", roles: SPV },
  { key: "fu-edit", group: "Follow-up", label: "Ubah hasil follow-up",
    desc: "Mengoreksi hasil follow-up yang sudah diisi", roles: SPV },

  // ===== Izin & Event =====
  { key: "izin-kelola", group: "Izin & Event", label: "Input & hapus izin sales",
    desc: "Menandai sales tidak masuk / tidak keliling", roles: ["supervisor", "hr"] },
  { key: "event-kelola", group: "Izin & Event", label: "Buat & hapus event kunjungan",
    desc: "Event yang mengurangi target harian", roles: SPV },

  // ===== Komunikasi =====
  { key: "notif-kirim", group: "Komunikasi", label: "Kirim pengumuman",
    desc: "Notifikasi ke semua user / penerima terpilih", roles: SPV },
  { key: "chat-kirim", group: "Komunikasi", label: "Kirim pesan chat",
    desc: "Membuat percakapan dan mengirim pesan", roles: ["owner", "supervisor", "field", "telemarketing", "hr", "akunting"] },

  // ===== Data & Laporan =====
  { key: "unduh-csv", group: "Data & Laporan", label: "Unduh CSV / ekspor data",
    desc: "Semua tombol unduh CSV di laporan, riwayat, dan daftar", roles: ["owner", "supervisor", "field", "telemarketing", "hr", "akunting"] },
  { key: "sinkron-data", group: "Data & Laporan", label: "Sinkron data dari sheet",
    desc: "Tarik piutang, FU Toko, produk dari Google Sheet", roles: ["supervisor", "telemarketing", "owner"] },
  { key: "ekspedisi-edit", group: "Data & Laporan", label: "Ubah data ekspedisi",
    desc: "Menyimpan koreksi pada laporan ekspedisi", roles: ["supervisor", "ppic"] },

  // ===== Akun =====
  { key: "foto-profil", group: "Akun", label: "Ganti foto profil",
    desc: "Memasang atau menghapus foto profil sendiri", roles: ["owner", "supervisor", "field", "telemarketing", "ppic", "hr", "akunting"] },
  { key: "akun-kelola", group: "Akun", label: "Kelola akun & hak akses",
    desc: "Tambah, ubah, reset password, hapus akun, atur izin", roles: SPV },
];

// Menu yang boleh dicabut. Key = key di MENUS (src/lib/menuCatalog.ts).
// TIDAK dimasukkan: "akun" & "ganti-password" (agar user tidak terkunci dari logout / ganti
// password wajib), serta "kelola-akun" (khusus supervisor, ditampilkan terkunci di layar).
export const DENIABLE_MENU_KEYS: string[] = [
  "kelola-toko", "toko-baru", "toko-aktif", "fu-toko-riwayat", "jadwal", "riwayat",
  "penilaian", "spv-penilaian", "live",
  "laporan", "laporan-pcp", "laporan-pcp-mingguan", "laporan-dap", "laporan-produk", "laporan-fu-toko",
  "spv", "spv-approval", "izin", "audit", "notifikasi-kirim", "chat", "notifikasi",
];

// Menu yang tampil di layar hak akses tetapi tidak bisa diatur (terkunci).
export const LOCKED_MENU_KEYS: string[] = ["kelola-akun", "akun", "ganti-password"];

export const FN_KEYS: string[] = FUNCTIONS.map((f) => "fn:" + f.key);
export const MENU_PERM_KEYS: string[] = DENIABLE_MENU_KEYS.map((k) => "menu:" + k);
export const ALL_PERM_KEYS: string[] = [...MENU_PERM_KEYS, ...FN_KEYS];

const FN_BY_KEY: Record<string, FnPerm> = Object.fromEntries(FUNCTIONS.map((f) => [f.key, f]));

export function fnLabel(permKey: string): string {
  const k = permKey.startsWith("fn:") ? permKey.slice(3) : permKey;
  return FN_BY_KEY[k]?.label ?? k;
}

/** Apakah perannya SECARA BAWAAN berhak atas fungsi ini (sebelum pembatasan akun). */
export function roleAllowsFn(role: string | null | undefined, fnKey: string): boolean {
  const k = fnKey.startsWith("fn:") ? fnKey.slice(3) : fnKey;
  const f = FN_BY_KEY[k];
  return !!f && !!role && f.roles.includes(role as PermRole);
}

/** Daftar izin yang dicabut dari akun ini (aman terhadap data lama yang belum punya field). */
export function deniedOf(user: any): string[] {
  const d = user?.permDenied;
  return Array.isArray(d) ? d : [];
}

/** True kalau izin `permKey` (mis. "fn:chat-kirim" / "menu:laporan") DICABUT dari akun. Supervisor tidak pernah. */
export function isDenied(user: any, permKey: string): boolean {
  if (!user || user.role === "supervisor") return false;
  return deniedOf(user).includes(permKey);
}

/** Pasang di backend setelah cek peran: lempar error ramah kalau fungsi dicabut dari akun ini. */
export function assertCan(user: any, fnKey: string): void {
  const permKey = fnKey.startsWith("fn:") ? fnKey : "fn:" + fnKey;
  if (isDenied(user, permKey)) {
    throw new Error(`Fungsi "${fnLabel(permKey)}" dinonaktifkan supervisor untuk akunmu.`);
  }
}
