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

## I. Klik kategori umur piutang → daftar toko + riwayat follow-up (Beranda HP & web)
- Tiap kotak umur (0-7, WO, NPL, dst.) di kartu Piutang Beranda bisa diklik → popup daftar tagihan di kategori itu
  (nama toko, area, usia, nominal), diurutkan dari piutang terbesar.
- Di bawah tiap tagihan tampil riwayat follow-up telemarketing (hasil, waktu, petugas, status review). Setiap baris
  adalah shortcut ke detail follow-up (`/spk-detail/[id]`, bagian Riwayat Follow-up Admin).
- Pencocokan: NAMA TOKO sama persis + NOMINAL PIUTANG sama (dibulatkan rupiah) + area sama. Tugas VOID dan yang belum diisi diabaikan.
- Backend: `piutangAll.agingStores` (convex/piutangAll.ts). UI: `home/PiutangAgingDialog.web.tsx`, `home/PiutangAgingModal.tsx`, hook `usePiutangAging`.
- Setelah ekstrak: jalankan `npx convex dev` agar fungsi baru terdeploy.

## J. Riwayat Kunjungan web: thumbnail selfie disamakan dengan HP
- Data selfie (`photoSelfieUrl`) sudah dikirim `listHistory`/`searchHistory` untuk HP dan web; tampilan web kini
  sama dengan HP: lingkaran, ikon kamera saat belum ada foto (`riwayat.web.tsx`).
- ATURAN KERJA: setiap perubahan tampilan dikerjakan untuk HP (APK) DAN web sekaligus.

## K. Beranda: pencocokan follow-up piutang memakai nama toko + tanggal tagihan
- `piutangAll.agingStores` kini mencocokkan nama toko + tanggal (bukan nominal) supaya tagihan yang dicicil tetap terhubung.
  Bila salah satu sisi tidak punya tanggal, dipakai nominal sebagai cadangan. Bagian I di atas disesuaikan dengan ini.

## I. Sidebar web disederhanakan (gaya Accurate Online) + link portal baru
- Sidebar web kini hanya: Beranda, Operasional, Laporan, Pantau, Sistem (sebelumnya sampai 10 ikon datar).
- Klik modul → halaman hub `/menu/<modul>` berisi kartu menu berwarna per jenis (hijau transaksi, biru data master,
  oranye laporan, ungu riwayat/pantau, abu sistem, tosca aplikasi lain), dikelompokkan per bagian.
- Daftar menu & hak akses per peran ada di satu file: `src/lib/webModules.ts` (layar web baru daftarkan di sini).
- Pencarian menu (`/` atau Ctrl+K) kini mencari semua menu dari katalog yang sama.
- File: `src/lib/webModules.ts`, `src/app/menu/[group].web.tsx` (+ `[group].tsx` pengalih untuk HP),
  `src/components/desktop/DesktopShell.tsx`.
- Link "Portal Aplikasi PMD" diganti ke https://portal.pmdklaten.com/ (`src/lib/externalLinks.ts`, dipakai HP & web).
- Error "Could not find public function for piutangAll:storeFollowups": fungsinya ada di kode;
  backend Convex yang dipakai web belum di-deploy → jalankan `npx convex deploy` (jalankan.bat menu 4).
- Perbaikan: `/menu` didaftarkan di `WebFrame.tsx` (DESKTOP_ROUTES) supaya hub modul tampil lebar penuh, bukan di bingkai HP 560px.
