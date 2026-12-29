# Catatan Perubahan — PMD Ecosystem 4.0 (gabungan rombak web + perbaikan)

## A. Rombak tampilan WEB (APK tidak berubah)
- Desain baru: token, kit UI, grafik SVG, shell (rail ikon + header + lonceng) — `src/components/desktop/*`
- Layar baru/dirombak: Login, Beranda (semua peran), Notifikasi, Log Aktivitas (`/audit`),
  Menu Supervisor, Kelola Akun, Akun, Laporan.
- Layar lama (SPK, Jadwal, Riwayat, Penilaian, Persetujuan, FU Toko, detail) ikut palet/kartu/font baru.

## B. Notifikasi & log aktivitas supervisor
- Backend: `convex/activity.ts` (feed, unreadCount, markSeen, stats, record), tabel `activity_seen`,
  `notifications.markAllRead`, dan `logAudit` di mutation: toko, kunjungan, jadwal, akun, notifikasi,
  SPK order, piutang, laporan ekspedisi.
- Web mencatat login/logout dan setiap unduhan CSV.

## C. Perbaikan bug (dari pmdecosystem4-perbaikan.zip)
- Penanda "sudah order" kini juga memakai data Produk (`convex/lib/fuTokoAct.ts`) + tampilan di FU Toko.
- Setujui banyak kunjungan sekaligus (`visits.supervisorCloseMany`, bulk di Riwayat Kunjungan).
- Filter hasil di Riwayat Follow-up (janji bayar, lunas, cicil, no respon, order, tidak order).
- Shortcut Cek Ekspedisi & Portal Aplikasi PMD di Beranda (HP & web).
- KOREKSI saat penggabungan: teks `({data.produkQty ?? 0} pcs)` di toko-aktif/[id].tsx dan [id].web.tsx
  berada di dalam template literal tanpa `$` sehingga tampil mentah — sudah diperbaiki.

## D. Kartu piutang semua area (dibangun ulang dari backend yang ada)
File aslinya (`PiutangCard`, `usePiutang`, rute `/piutang-semua`) tidak pernah ada di zip mana pun, jadi dibuat baru:
- Backend: `convex/piutangAll.ts` + tabel `piutang_all` dan `piutang_all_meta` (skema). Snapshot diganti utuh tiap sinkron.
- Beranda HP & web: kartu total piutang, per area, dan umur piutang (0–30 / 31–60 / 61–90 / >90 hari).
- Halaman `/piutang-semua` (HP: `piutang-semua.tsx`, web: `piutang-semua.web.tsx` dengan filter area, cari, unduh CSV).
- Akses lihat: supervisor + owner/HR/akunting. Sinkron: supervisor saja.
- SUMBER DATA: bawaan memakai sheet PIUTANG yang sama dengan sinkron harian (sudah memuat 3 area).
  Untuk memakai tab ALL_PIUTANG, isi variabel lingkungan Convex `PIUTANG_ALL_URL` dengan URL
  yang mengirim JSON `{header, rows}` atau CSV dengan kolom: area, pelanggan, tanggal, total, piutang, cicil, retur, usia.

## E. Login/logout APK kini tercatat di log aktivitas
`src/lib/sessionLog.ts`, `app/index.tsx` (login, sekali per sesi aplikasi), `app/akun.tsx` (logout).

## F. Perbaikan kecil
- `laporan-ekspedisi.tsx`: warna `C.status.danger.fgSoft` tidak ada (chip transparan) → `C.chip.danger.bg`.

## G. Masih layar mobile dalam bingkai sempit di web
Kelola Toko, Izin, FU Toko (daftar), Laporan PCP / PCP Mingguan / DAP / Produk, Chat.

## Setelah ekstrak
1. `npm install` 2. `npx convex dev` (menerapkan skema + fungsi baru) 3. `npx expo start --web`

## H. Pencarian dinamis tanpa batas tanggal + history kunjungan per toko
- Riwayat Kunjungan & Riwayat Follow-up (HP: `spk/index.tsx`, `riwayat.tsx`; web: `riwayat.web.tsx`):
  ketik ≥ 2 huruf → pencarian berjalan di SEMUA tanggal (ditunda 400 ms agar hemat query), navigasi tanggal
  diganti penanda "Semua tanggal • kata kunci • N hasil"; kosongkan kolom untuk kembali ke tampilan per hari.
  Kartu/baris hasil menampilkan tanggalnya. Pencarian toko memakai search index, jadi cocok per kata/awalan.
- Backend baru: `visits.searchHistory`, `visits.listByStore`, `piutang.searchDone`, `orderFollowups.searchDone`.
  Skema: `searchIndex("search_store")` pada `piutang_tasks` dan `order_followups` (dibangun otomatis saat deploy).
  Hak akses sama dengan query lama (field = miliknya, telemarketing = area sendiri, akunting tanpa kunjungan).
- Kelola Toko: halaman detail toko (`kelola-toko/[id].tsx`, dipakai HP dan web) punya kartu "Riwayat Kunjungan"
  (ringkasan terakhir/order/bayar, pencarian sales-tanggal-hasil, muat lebih banyak, ketuk → detail kunjungan).
  Daftar toko menandai "Riwayat kunjungan" di tiap baris. Komponen: `StoreVisitHistory.tsx`, `SearchBar.tsx`.
- Batas: pencarian kunjungan mengambil ≤ 150 hasil terbaru; follow-up ≤ 120; history per toko sampai 200 kunjungan.
  Tab "FU Toko" di web tetap per bulan.

## H. Revisi piutang, form kunjungan, thumbnail riwayat
1. Piutang Beranda (HP & web): umur piutang kini 6 kategori — Piutang 0-7, Rencana WO 8-14, WO 15-21, WO 22-30,
   Rencana NPL 31-44, NPL >=45 hari (`convex/piutangAll.ts`). Gauge/bar per area diganti grafik lingkaran
   (100% = total piutang semua area) dengan 4 area SOLO, DIY, SEMARANG, TAB, lengkap nominal, persen, jumlah pelanggan.
   Area TAB ditambahkan ke skema `piutang_all` dan filter halaman /piutang-semua. Komponen baru: `home/PiutangDonut.tsx`.
2. Form kunjungan sales (`app/visit/[id].tsx`) ditata ulang dalam kartu per bagian: Piutang, Saran produk (panduan),
   Bayar & Order berjejer, Trend, "Produk stok susah di lapangan" (dulu "Produk baru yang dicari"), Keterangan, Foto stok, Selfie.
   Saran produk (`components/SaranProduk.tsx`, query `produk.saranProduk`): brand → popup kategori → rincian produk,
   isinya produk yang diambil toko pada 3 bulan SEBELUM bulan berjalan tetapi BELUM diambil di bulan berjalan.
   PENTING: kolom Kategori sheet baru disimpan sejak revisi ini (`produk_rincian.kategori`). Setelah deploy,
   jalankan "Semua bulan" di Produk per Toko agar kategori terisi; sebelum itu semua produk masuk kategori "Lainnya".
3. Thumbnail selfie Riwayat Kunjungan kosong: `listHistory`/`searchHistory` hanya mengirim `hasSelfie`, tidak `photoSelfieUrl`
   yang dibaca layar. Kini URL ikut dikirim (`convex/visits.ts`).

## I. Sidebar web disederhanakan (gaya Accurate Online) + link portal baru
- Sidebar web hanya: Beranda, Operasional, Laporan, Pantau, Sistem (sebelumnya sampai 10 ikon datar).
- Klik modul → POPUP melayang berisi kartu menu berwarna per jenis (hijau transaksi, biru data master, oranye laporan,
  ungu riwayat/pantau, abu sistem, tosca aplikasi lain), dikelompokkan per bagian. Halaman yang sedang dibuka
  tetap di belakang popup; popup menutup saat menu dipilih, klik di luar, tombol X, atau Esc.
- Daftar menu & hak akses per peran: `src/lib/webModules.ts`. Tampilan popup: `src/components/desktop/ModulePopup.tsx`.
- Pencarian menu (`/` atau Ctrl+K) memakai katalog yang sama.
- Link "Portal Aplikasi PMD" diganti ke https://portal.pmdklaten.com/ (`src/lib/externalLinks.ts`).
- Error "Could not find public function for piutangAll:storeFollowups": fungsinya ada di kode;
  backend Convex belum di-deploy → jalankan `npx convex deploy` (jalankan.bat menu 4).
- Folder `src/app/menu/` (versi halaman hub) dihapus; tidak dipakai lagi.

## E. Menu tab HP (APK) — kotak ikon + popup dinamis
- Semua menu di tab (Laporan, SPV, hub SPK, Akun) kini kotak seragam: ikon + nama saja (`src/components/MenuTiles.tsx`).
- Mengetuk tab SPK / SPV / Laporan membuka popup kecil di atas tab bar (gaya Accurate Online): tidak full layar,
  lebar & tinggi mengikuti isi menu, halaman di belakang tidak berpindah. Ketuk di luar / tombol back untuk menutup.
- Isi menu satu sumber di `src/lib/mobileMenus.ts` (tambah menu baru cukup di sini; berlaku di popup dan halaman tab).
- `/spk?sec=admin|done|riwayat` kini diikuti walau layar SPK sudah terbuka.
- Web tidak berubah.
- Riwayat Follow-up & Riwayat Kunjungan jadi kotak menu di hub SPK; tombol Sinkron, Ekspor, Tambah tetap ikon di header.
- WEB: popup menu modul kini ringkas ala Accurate Online — lebar & tinggi mengikuti isi menu (maks 4 kolom), sejajar dengan ikon modul yang diklik, tidak melebar penuh.
- VERSI otomatis (X.Y.Z = generasi.build.OTA): `npm run ota -- "pesan"` menaikkan angka OTA lalu `eas update` (channel preview);
  `npm run build:apk` menaikkan angka build (OTA jadi 0) lalu `eas build`. Skrip: `scripts/versi.mjs`. Tambah `--dry` untuk uji tanpa EAS.
- Perbaikan: bar aksi massal (CLSD/VOID) kembali tampil di atas tab bar.

## Sinkronisasi Data manual (Menu Supervisor)
- Menu baru `/sinkron`: Piutang SPK Admin, Follow-up Orderan, Piutang Semua Area, Jadwal, FU Toko (DAP), Produk per Toko, Titik Peta.
- Tombol sinkron lama di layar masing-masing dihapus. Server hanya menerima role `supervisor`.
- Follow-up orderan tidak lagi dibuat otomatis saat layar SPK Admin dibuka (`ensureToday` kini kosong, demi aplikasi versi lama).
- Terapkan: `npx convex deploy` dulu, lalu update web dan APK/OTA.

## Hapus Laporan Ekspedisi & ikon baru
- Layar `/laporan-ekspedisi`, fungsi backend, izin, dan tabel `ekspedisi_edits` di skema dihapus. Shortcut "Cek Ekspedisi" tetap.
- Ikon baru: `assets/logo.png` (putih, terpusat), `assets/adaptive-icon.png` dan `adaptive-icon-mono.png`. Perlu build APK baru, OTA tidak mengganti ikon.

## Logo PMD Ecosystem (gambar dari pemilik)
- `logo.png` (dalam app, web, favicon), `splash-logo.png` (splash), `icon.png` (ikon), `adaptive-icon.png` (Android). Komposisi gambar tidak diubah.
- Ikon bertema (monokrom) Android tetap memakai siluet lambang. Perlu build APK baru.

## CRM Orderan: barang tidak tersupply
- Realisasi per tanggal order, dari penjualan tanggal order s.d. H+1 (Minggu dilewati).
- Input/hapus order hanya supervisor. Alasan diisi telemarketing (areanya) atau supervisor.
- Alasan: Stok Selisih, Stok Kosong, Stok Belum Bongkar, Cancel dari toko, Lainnya.
- Terapkan: `npx convex deploy`, lalu update web dan APK.

## CRM Orderan, splash video, kunci aplikasi (27 Des 2026)
- Tanggal CRM: kalender bertema, Minggu libur, tanggal depan tidak bisa dipilih, bawaan = hari kerja terakhir.
- Pilih toko berupa dropdown + cari. Logo brand (`public/brands`, lalu `node scripts/logo-brand.mjs`).
- Tambah baris, tambah varian, Ringkasan dirapikan.
- Splash dari video (`assets/splash-portrait.webp`, `splash-landscape.webp`).
- Konfirmasi keamanan setelah aplikasi ditutup; Akun → Keamanan.
- WAJIB: `npx expo install expo-local-authentication` lalu `npm run build:apk -- --runtime`.

## Tanggal dd-mm-yyyy & splash dari kode (28 Des 2026)
- Semua tanggal tampil dd-mm-yyyy lewat `convex/lib/tgl.ts` (penyimpanan tetap YYYY-MM-DD). Jalankan `npx convex dev`/`deploy` agar pesan server ikut.
- Splash digambar dengan kode: `src/components/SplashAnimasi.tsx`, `src/lib/splashSvg.ts`, logo `assets/logo-mark.png`. File video/webp dihapus.

## Mode offline, ringkasan piutang, CRM (28 Des 2026)
- Mode offline (APK, sales lapangan): check-in, check-out + foto tersimpan di HP, terkirim otomatis saat online.
  Server: `convex/offline.ts`, kolom `visits.offline`. HP: `src/lib/offline.ts`, `src/components/ModeOffline.tsx`.
- Kunci aplikasi tanpa sinyal: sidik jari / wajah / PIN HP.
- Ringkasan piutang khusus supervisor, dihitung sekali saat sinkron (jalankan Sinkron Piutang sekali setelah deploy).
- CRM Orderan: "+ Baris di bawah" dan "+ Semua varian" mengikuti dashboard.
- runtimeVersion 4.2.0 → wajib APK baru.
