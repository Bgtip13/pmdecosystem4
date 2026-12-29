# Order Management

## Pasang
1. Supabase → SQL Editor: jalankan `supabase/INSTALL.sql` sekali (gabungan 001–003; bila 001–003 sudah pernah dijalankan, lewati).
2. Env memakai yang sudah ada: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, NEXT_PUBLIC_SHEET_PRODUK_ID.
3. `npm install && npm run build && npm start`
4. Masuk sebagai akun utama → Order Management.

## Pakai
Sync Data Penjualan → Review Satuan (isi satuan dasar dan konversi) → Input WhatsApp → pantau Order & Pending dan Lost Sales.
Disarankan menambah kolom `Satuan` di spreadsheet.

## Arsitektur
`src/lib/order` (logika), `src/app/api/order` (sync, orders, master), `src/app/order` (UI).
Rekonsiliasi FIFO dihitung saat data dibaca.
