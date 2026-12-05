# SmartMoney (Next.js + React + Supabase Cloud)

Aplikasi pengelola uang pribadi dan keluarga berbasis **Next.js (App Router)**, **React**, **Tailwind CSS**, dan **Supabase Cloud** (PostgreSQL + Row Level Security + Supabase Cloud Auth).

## Fitur Utama

- **Autentikasi Cloud (Supabase Auth)**:
  - Login & daftar menggunakan **Email + Kata Sandi** (termasuk Reset Kata Sandi).
  - Opsi **Lanjutkan dengan Google (OAuth Cloud)**.
  - Akun pertama yang mendaftar otomatis menjadi **Admin**; akun berikutnya memilih peran **Pengguna** atau **Orang Tua** (termasuk halaman `/onboarding` untuk pengguna baru Google OAuth).
- **Pengguna (`/`, `/pemasukan`, `/pengeluaran`, `/anggaran`, `/tabungan`, `/riwayat`, `/laporan`, `/profil`)**:
  - Dashboard saldo otomatis, ringkasan bulanan, grafik 14 hari, dan **Tips Hemat**.
  - Catat pemasukan & pengeluaran dengan nominal bilangan bulat Rupiah dan kategori dinamis.
  - Anggaran bulanan per kategori atau `Semua pengeluaran` dengan peringatan **80%** dan **100%**.
  - Target tabungan dengan status otomatis `Berjalan` / `Tercapai` serta tombol **Setor** atomik (`deposit_savings` RPC) tanpa otomatis menjadi pengeluaran.
  - Riwayat lengkap dengan pencarian, filter rentang tanggal/jenis/kategori, **Ubah**, dan **Arsipkan** (data tidak pernah dihapus permanen).
  - Laporan **Harian (14 hari)**, **Mingguan (8 minggu Senin–Minggu)**, dan **Bulanan (6 bulan)** lengkap dengan grafik, **Unduh Excel (`.xls`)** aman dari injeksi rumus, dan **Unduh PDF**.
  - **Izin Orang Tua**: beri dan cabut izin baca laporan anak melalui email orang tua kapan saja.
- **Orang Tua (`/orangtua`)**:
  - Mode **hanya-baca (Read-Only)** untuk memantau saldo, grafik laporan, riwayat, anggaran, dan tabungan anak yang memberi izin.
- **Admin (`/admin`)**:
  - Melihat ringkasan akun dan jumlah total transaksi agregat **tanpa bisa melihat rincian nominal/kategori/keterangan transaksi pengguna** (dijamin oleh Postgres RLS).
  - Mengaktifkan, menonaktifkan, atau mengarsipkan akun pengguna lain.
  - Menambah dan mengarsipkan kategori Pemasukan/Pengeluaran.

---

## Langkah Setup Database & Login Cloud

### 1. Jalankan Skema SQL di Supabase
Project Supabase sudah dibuat (`mdfnyvlbuvqnpycdjzgv` — region `ap-southeast-1`) dan kredensial publiknya sudah terpasang di `.env.local`.

Buka **SQL Editor** di Dashboard Supabase project `smartmoney`:
`https://supabase.com/dashboard/project/mdfnyvlbuvqnpycdjzgv/sql/new`

Lalu salin dan jalankan seluruh isi file:
[`supabase/migrations/20261205000001_smartmoney_schema.sql`](supabase/migrations/20261205000001_smartmoney_schema.sql)

### 2. Aktifkan Google OAuth (Opsional untuk tombol "Lanjutkan dengan Google")
1. Di Supabase Dashboard, buka **Authentication → Providers → Google**, lalu aktifkan dengan **Client ID** dan **Client Secret** dari Google Cloud Console (`Authorized redirect URI`: `https://mdfnyvlbuvqnpycdjzgv.supabase.co/auth/v1/callback`).
2. Di **Authentication → URL Configuration**, tambahkan `http://localhost:3000/auth/callback` ke **Redirect URLs**.

### 3. Menjalankan Aplikasi Secara Lokal
```bash
npm install
npm run dev
```
Buka `http://localhost:3000` di browser.
