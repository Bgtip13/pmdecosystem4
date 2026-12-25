# Panduan penerapan (versi revisi)

Yang berubah dari project asli hanya folder `convex/`.

## 1. Persiapan
- Commit/salin project lama.
- `npx convex export --prod --path backup-sebelum.zip`
- Catat angka dashboard, FU Toko, penilaian, notifikasi, statistik aktivitas.

## 2. Salin `convex/`
Jangan timpa `.env.local`. Kalau `convex/` kamu sudah berubah, gabungkan lewat git.

## 3. Deployment dev
    npx convex dev --once
    npx convex run produkSync:backfillRingkas
    npx convex run activity:backfillHarian

## 4. Production (hanya setelah dev lolos)
    npx convex deploy          # langsung ke production
    npx convex run --prod produkSync:backfillRingkas
    npx convex run --prod activity:backfillHarian
Jalankan saat tidak ada sinkron produk. Backfill aman diulang.

## 5. Cek
Dashboard semua role, FU Toko (OPEN/INPG/CLSD, sudah order), detail produk toko,
penilaian, sinkron produk dan jadwal, check-in, notifikasi, statistik aktivitas.
Besoknya pastikan cron "ringkas aktivitas" sukses di log Convex.

## 6. Rollback
Kembalikan file fungsi DAN `crons.ts` ke versi lama, pertahankan `schema.ts` baru,
lalu `npx convex deploy`. `lib/ringkasAktivitas.ts` boleh dibiarkan.
Kalau versi baru dipasang lagi, jalankan ulang kedua backfill.

## Tambahan v3: FU Toko dari DAP, jadwal sinkron manual
- Sekarang `src/` juga berubah: salin `src/` dan `convex/`.
- Setelah `npx convex dev --once`, buka FU Toko dan tekan "Sinkron DAP" (sekali juga setelah deploy production).
- Cocokkan jumlah toko sudah/belum order dengan spreadsheet.
- APK harus di-build ulang dan web di-deploy ulang.
- Rollback: kembalikan `src/`, `crons.ts`, dan fungsi lama; pertahankan `schema.ts` baru.

## v4
- Sinkron produk dan jadwal sekarang hanya manual (tombol).
- Bagian FU Toko di dashboard memakai DAP. Tekan "Sinkron DAP" sekali setelah deploy, kalau tidak angkanya 0.

## v5
- Penilaian FU Toko = persentase toko di DAP yang sudah order. Sinkron DAP di akhir bulan sebelum rapor dikunci (tanggal 1 pukul 00.10 WIB).

## v6
- Sinkron DAP menyimpan Januari s.d. bulan berjalan. Rapor terkunci tidak berubah.
