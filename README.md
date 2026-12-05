# SmartMoney — Aplikasi Pengelola Keuangan Pribadi & Keluarga

**SmartMoney** adalah aplikasi web manajemen keuangan pribadi dan keluarga yang dibangun dengan **Next.js 16 (App Router + Turbopack)**, **React 19**, **Tailwind CSS 4**, dan **Supabase** (PostgreSQL + Row Level Security + Supabase Auth).

Aplikasi ini memisahkan hak akses ke dalam tiga peran utama (**Pengguna**, **Orang Tua**, dan **Admin Web**) dengan keamanan isolasi data langsung di level database (Postgres RLS).

---

## Ringkasan Teknologi

| Komponen | Teknologi / Versi | Fungsi |
| :--- | :--- | :--- |
| Framework | Next.js `16.5.0` (App Router, Turbopack) | Server Components, Route Handlers, Proxy Middleware |
| UI Library | React `19.3.1`, Tailwind CSS `4.3.3`, `lucide-react` `1.87.0` | Antarmuka responsif desktop & mobile |
| Backend & Auth | Supabase (`@supabase/supabase-js` `2.120.0`, `@supabase/ssr` `0.12.7`) | Autentikasi Email/Google OAuth, PostgreSQL, RLS, RPC |
| Zona Waktu | `Asia/Jakarta` (`lib/format.ts`) | Konsistensi tanggal transaksi, grafik, dan periode anggaran |
| Pengujian | `node:test`, TypeScript (`tsc`), ESLint (`eslint-config-next`) | Verifikasi kalkulasi finansial, tipe data, dan linting |

---

## Flowchart Sistem

### 1. Flowchart Autentikasi & Routing Peran

Menggambarkan alur masuk pengguna sejak permintaan melewati `proxy.ts` (`lib/supabase/proxy.ts`), proses login Email/Google/OTP, hingga validasi sesi di `lib/auth.ts`.

```mermaid
flowchart TD
    Start(["Pengguna Mengakses Aplikasi"]) --> ProxyCheck{"Middleware proxy.ts cek sesi getClaims"}
    ProxyCheck -->|"Belum login dan bukan rute publik"| ToLogin["Redirect ke /login?next=path"]
    ProxyCheck -->|"Sudah login tapi akses /login"| ToRoot["Redirect ke /"]
    ProxyCheck -->|"Rute publik atau sesi valid"| LoginChoice["Halaman /login"]

    ToLogin --> LoginChoice
    LoginChoice -->|"Email dan Kata Sandi"| SignInEmail["signInWithPassword"]
    LoginChoice -->|"Daftar Akun Baru"| SignUpEmail["signUp + pilihan peran user atau parent"]
    LoginChoice -->|"Lanjutkan dengan Google"| GoogleOAuth["signInWithOAuth Google"]
    LoginChoice -->|"Lupa Kata Sandi"| ResetPwd["resetPasswordForEmail"]

    GoogleOAuth --> Callback["Route GET /auth/callback"]
    SignUpEmail -->|"Verifikasi Email"| ConfirmRoute["Route GET /auth/confirm atau /auth/callback"]
    ResetPwd --> Callback

    Callback -->|"Berhasil tukar code"| SessionGuard{"getAuthSession di lib/auth.ts"}
    ConfirmRoute -->|"OTP valid"| SessionGuard
    SignInEmail -->|"Berhasil masuk"| SessionGuard
    ToRoot --> SessionGuard

    Callback -->|"Token gagal atau error"| AuthError["Halaman /auth/error"]
    ConfirmRoute -->|"OTP kedaluwarsa"| AuthError

    SessionGuard -->|"Tabel profiles belum tersedia"| SetupDB["Redirect ke /setup-database"]
    SessionGuard -->|"Akun nonaktif atau diarsipkan"| Inactive["Redirect ke /nonaktif"]
    SessionGuard -->|"onboarding_completed = false"| Onboarding["Redirect ke /onboarding pilih peran"]
    Onboarding -->|"Simpan profil dan peran"| RoleSwitch{"Peran Pengguna"}
    SessionGuard -->|"Sesi siap (status ready)"| RoleSwitch

    RoleSwitch -->|"role = admin"| AdminDash["/admin (Pusat Manajemen Web + Mode Pribadi)"]
    RoleSwitch -->|"role = parent"| ParentDash["/orangtua (Pantauan Laporan Anak Read-Only)"]
    RoleSwitch -->|"role = user"| UserDash["/ (Dashboard Keuangan Pribadi)"]
```

---

### 2. Flowchart Alur Keuangan Pengguna (& Mode Pribadi Admin)

Menggambarkan bagaimana transaksi, anggaran bulanan, tabungan, riwayat, laporan ekspor, dan izin orang tua saling terhubung.

```mermaid
flowchart LR
    Dash["/ Dashboard Ringkasan & Tips Hemat"]
    Inc["/pemasukan Catat Pemasukan"]
    Exp["/pengeluaran Catat Pengeluaran"]
    Bud["/anggaran Batas Bulanan per Kategori atau Semua"]
    Sav["/tabungan Target Impian & Setoran"]
    His["/riwayat Cari, Filter, Edit, Arsipkan"]
    Rep["/laporan Harian 14h, Mingguan 8m, Bulanan 6b"]
    Prof["/profil Ubah Profil & Izin Orang Tua"]

    Inc -->|"Insert transactions type=income"| Dash
    Exp -->|"Insert transactions type=expense"| Dash
    Dash -->|"Hitung Saldo & Saving Rate"| Rep

    Exp -->|"Cek akumulasi bulan berjalan"| BudCheck{"Persentase vs Limit Anggaran"}
    Bud --> BudCheck
    BudCheck -->|"Di bawah 80%"| Safe["Status Aman"]
    BudCheck -->|"80% s.d. 99%"| Warn["Peringatan 80% di Dashboard & Form"]
    BudCheck -->|"100% atau lebih"| Exceed["Status Terlampaui 100%"]

    Sav -->|"Tombol Setor memanggil RPC deposit_savings"| AtomicSav["Tambah collected_amount + catat savings_deposits"]
    AtomicSav -->|"Jika terkumpul >= target"| Achieved["Status otomatis menjadi Tercapai"]

    His -->|"Update atau Soft Archive is_archived=true"| Dash
    Rep -->|"Unduh Spreadsheet aman formula injection"| ExportXls["File Excel .xls"]
    Rep -->|"Cetak browser no-print hidden"| ExportPdf["Dokumen PDF Siap Cetak"]

    Prof -->|"Beri atau Cabut email orang tua"| PermTable[("Tabel parent_permissions")]
```

---

### 3. Flowchart Pantauan Orang Tua & Pusat Manajemen Web Admin

Menggambarkan alur akses *read-only* bagi peran Orang Tua serta operasi CRUD, kategori, tips hemat, dan log audit pada panel Admin.

```mermaid
flowchart TD
    subgraph ParentFlow ["Peran Orang Tua (/orangtua)"]
        P1["Orang Tua Login (role = parent)"] --> P2["Cek tabel parent_permissions via Postgres RLS"]
        P2 -->|"Email tercantum & tidak dicabut"| P3["Baca data transactions, budgets, savings_goals anak (Read-Only)"]
        P2 -->|"Belum ada izin dari anak"| P4["Tampilkan status menunggu izin akses"]
    end

    subgraph AdminFlow ["Peran Admin Web (/admin)"]
        A1["Admin Login (role = admin)"] --> A2["Tab 1: Ringkasan Web (/admin)"]
        A1 --> A3["Tab 2: Manajemen Anggota (?tab=users)"]
        A1 --> A4["Tab 3: Kategori & Tips (?tab=content)"]
        A1 --> A5["Tab 4: Log Aktivitas (?tab=audit)"]

        A2 -->|"RPC admin_get_web_activity_stats"| A2G["Grafik 14 Hari Pendaftar & Jumlah Transaksi Agregat"]
        A3 -->|"POST /api/admin/members"| A3C["Tambah Anggota Baru (via Secret Key atau SignUp)"]
        A3 -->|"RPC admin_update_member / admin_set_user_role"| A3U["Ubah Nama, Peran, Status Aktif"]
        A3 -->|"DELETE /api/admin/members"| A3D["Arsipkan Akun atau Hapus Permanen Auth"]
        A4 --> A4M["CRUD Kategori Default/Kustom & Tips Hemat Global"]
        A3C --> AuditLog[("Catat ke admin_audit_logs")]
        A3U --> AuditLog
        A3D --> AuditLog
        A4M --> AuditLog
        AuditLog --> A5
    end
```

---

## Arsitektur Database & Relasi (`erDiagram`)

Seluruh tabel berada pada skema `public` PostgreSQL di Supabase dan dilindungi oleh **Row Level Security (RLS)**.

```mermaid
erDiagram
    profiles ||--o{ transactions : "memiliki (user_id)"
    profiles ||--o{ budgets : "mengatur (user_id)"
    profiles ||--o{ savings_goals : "membuat (user_id)"
    profiles ||--o{ savings_deposits : "menyetor (user_id)"
    profiles ||--o{ parent_permissions : "memberi izin (child_id)"
    profiles ||--o{ categories : "membuat (created_by)"
    profiles ||--o{ saving_tips : "menulis (created_by)"
    profiles ||--o{ admin_audit_logs : "mencatat aksi (actor_id)"
    categories ||--o{ transactions : "mengkategorikan (category_id)"
    savings_goals ||--o{ savings_deposits : "menerima setoran (goal_id)"

    profiles {
        uuid id PK
        text full_name
        text email
        text role
        boolean onboarding_completed
        boolean is_active
        boolean is_archived
        timestamptz last_active_at
    }
    categories {
        bigint id PK
        text name
        text type
        boolean is_default
        boolean is_archived
        uuid created_by FK
    }
    transactions {
        bigint id PK
        uuid user_id FK
        date tx_date
        text type
        bigint amount
        bigint category_id FK
        text category_name
        text note
        boolean is_archived
    }
    budgets {
        bigint id PK
        uuid user_id FK
        text month
        text category_name
        bigint limit_amount
        boolean is_archived
    }
    savings_goals {
        bigint id PK
        uuid user_id FK
        text goal_name
        bigint target_amount
        bigint collected_amount
        date target_date
        text status
        boolean is_archived
    }
    savings_deposits {
        bigint id PK
        bigint goal_id FK
        uuid user_id FK
        bigint amount
        text note
    }
    parent_permissions {
        bigint id PK
        uuid child_id FK
        text parent_email
        boolean is_archived
        timestamptz revoked_at
    }
    saving_tips {
        bigint id PK
        text title
        text body
        text tone
        boolean is_active
        uuid created_by FK
    }
    admin_audit_logs {
        bigint id PK
        uuid actor_id FK
        text actor_email
        text action
        text target_label
    }
```

### Daftar Fungsi RPC Database

| Nama RPC | Kegunaan |
| :--- | :--- |
| `deposit_savings(p_goal_id, p_amount, p_note)` | Menambah saldo terkumpul target tabungan secara atomik, mencatat riwayat setoran, dan mengubah status ke `Tercapai` bila target terpenuhi. |
| `admin_get_accounts_summary()` | Mengambil daftar akun pengguna beserta jumlah total transaksi agregat tanpa membocorkan nominal/catatan transaksi pribadi. |
| `admin_get_web_activity_stats()` | Mengambil statistik agregat pendaftar baru dan jumlah transaksi harian selama 14 hari terakhir. |
| `admin_update_member(...)` | Memperbarui nama lengkap, peran (`user`/`parent`/`admin`), status aktif, dan arsip anggota sekaligus mencatat audit log. |
| `admin_set_user_role(p_target_user_id, p_new_role)` | Mengubah peran anggota tertentu. |
| `admin_set_account_status(p_target_user_id, p_is_active, p_is_archived)` | Mengaktifkan, menonaktifkan, mengarsipkan, atau memulihkan akun anggota. |

---

## Peta Rute & Hak Akses

| Rute | Peran Diizinkan | Keterangan |
| :--- | :--- | :--- |
| `/` | `user`, `admin` | Dashboard ringkasan saldo, grafik kas 14 hari, peringatan anggaran, & tips hemat |
| `/pemasukan` | `user`, `admin` | Form catat pemasukan & daftar pemasukan terbaru |
| `/pengeluaran` | `user`, `admin` | Form catat pengeluaran & pengecekan sisa anggaran kategori |
| `/anggaran` | `user`, `admin` | Pengaturan batas anggaran bulanan (per kategori atau `Semua pengeluaran`) |
| `/tabungan` | `user`, `admin` | Pengelolaan target tabungan & setoran atomik (`deposit_savings`) |
| `/riwayat` | `user`, `admin` | Filter rentang tanggal/jenis/kategori, ubah transaksi, dan arsip (`is_archived`) |
| `/laporan` | `user`, `admin` | Grafik harian (14h), mingguan (8m), bulanan (6b), serta ekspor Excel (`.xls`) & PDF |
| `/profil` | `user`, `parent`, `admin` | Ubah profil pribadi serta kelola daftar email izin orang tua |
| `/orangtua` | `parent` | Dashboard pantauan *read-only* laporan keuangan anak yang memberi izin |
| `/admin` | `admin` | Pusat Manajemen Web (`?tab=overview`, `users`, `content`, `audit`) |
| `/api/admin/members` | `admin` | Route Handler API untuk `POST` (tambah anggota) & `DELETE` (arsip/hapus permanen) |
| `/login` | Publik | Login Email/Password, Daftar Akun, Lupa Kata Sandi, & Google OAuth |
| `/onboarding` | Terautentikasi | Melengkapi nama & peran bagi pengguna baru (misalnya Google OAuth) |
| `/nonaktif` | Akun Nonaktif/Arsip | Halaman informasi akun yang dinonaktifkan/diarsipkan Admin |
| `/setup-database` | Terautentikasi | Panduan inisialisasi SQL bila tabel belum diterapkan di Supabase |
| `/auth/callback`, `/auth/confirm`, `/auth/signout`, `/auth/error` | Sistem Auth | Handler pertukaran kode OAuth, verifikasi OTP email, logout, & halaman error autentikasi |

---

## Struktur Direktori Proyek

```text
smartmoney/
├── app/
│   ├── admin/page.tsx               # Pusat Manajemen Web Admin
│   ├── anggaran/page.tsx            # Halaman Anggaran Bulanan
│   ├── api/admin/members/route.ts   # API CRUD Anggota (POST & DELETE)
│   ├── auth/                        # callback, confirm, error, signout
│   ├── laporan/page.tsx             # Grafik & Ekspor Excel/PDF
│   ├── login/page.tsx               # Halaman Masuk & Daftar
│   ├── nonaktif/page.tsx            # Notice akun nonaktif/arsip
│   ├── onboarding/page.tsx          # Lengkapi profil pengguna baru
│   ├── orangtua/page.tsx            # Dashboard Read-Only Orang Tua
│   ├── pemasukan/page.tsx           # Catat Pemasukan
│   ├── pengeluaran/page.tsx         # Catat Pengeluaran
│   ├── profil/page.tsx              # Profil & Izin Orang Tua
│   ├── riwayat/page.tsx             # Riwayat & Arsip Transaksi
│   ├── setup-database/page.tsx      # Bantuan setup skema database
│   ├── tabungan/page.tsx            # Target & Setoran Tabungan
│   ├── icon.png, apple-icon.png, favicon.ico, manifest.ts
│   ├── layout.tsx & page.tsx        # Root Layout & Dashboard Utama
├── components/
│   ├── admin/                       # AdminDashboardClient
│   ├── auth/                        # LoginForm, OnboardingForm, CopySqlButton
│   ├── budgets/                     # BudgetManager
│   ├── charts/                      # CashflowChart, CategoryBreakdownCard
│   ├── layout/                      # AppShell (Sidebar & Mobile Nav), PageSkeleton
│   ├── parent/                      # ParentDashboardClient
│   ├── profile/                     # ProfileAndPermissionsManager
│   ├── reports/                     # ReportDashboard
│   ├── savings/                     # SavingsManager
│   └── transactions/                # TransactionEntryPanel, TransactionHistoryManager
├── lib/
│   ├── supabase/                    # client.ts, server.ts, proxy.ts
│   ├── auth.ts                      # getAuthSession & requireActiveProfile
│   ├── database.types.ts            # Definisi tipe tabel & RPC Supabase
│   ├── finance.ts                   # Agregasi saldo, anggaran, seri grafik, tips
│   ├── format.ts                    # Format Rupiah, zona Asia/Jakarta, sanitasi Excel
│   └── queries.ts                   # Fetch data keuangan terbundle
├── public/                          # logo.png, icon-192.png, icon-512.png
├── supabase/migrations/             # 4 file migrasi SQL berurutan
├── tests/finance.test.ts            # Unit test helper kalkulasi & keamanan
└── proxy.ts                         # Entry Next.js middleware sesi Supabase
```

---

## Panduan Setup, Migrasi & Deploy

### 1. Environment Variables
Salin `.env.example` menjadi `.env.local` (untuk lokal) atau masukkan di **Vercel → Settings → Environment Variables**:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your_key_here
# Opsional (server-only): untuk Admin tambah anggota tanpa konfirmasi email & hapus permanen dari Auth
# SUPABASE_SECRET_KEY=sb_secret_your_secret_key_here
```

> **Catatan Keamanan:** Jangan pernah meng-commit `.env.local` atau `SUPABASE_SECRET_KEY` ke repository Git.

### 2. Migrasi SQL Database (Supabase)
Jalankan file migrasi di **Supabase SQL Editor** secara berurutan dari `supabase/migrations/`:
1. `20261205000001_smartmoney_schema.sql` — Skema inti (`profiles`, `categories`, `transactions`, `budgets`, `savings_goals`, `savings_deposits`, `parent_permissions`), RLS, trigger user baru, `deposit_savings`, dan kategori bawaan.
2. `20261205000002_admin_personal_finance.sql` — Akses Mode Pribadi untuk peran `admin`.
3. `20261205000003_admin_web_management.sql` — Tabel `saving_tips`, `admin_audit_logs`, `admin_set_user_role`, `admin_set_account_status`, `admin_get_web_activity_stats`, dan `admin_update_member`.
4. `20261205000004_admin_member_crud.sql` — Pembaruan fungsi `admin_update_member` untuk edit lengkap anggota.

### 3. Konfigurasi Supabase Auth (Lokal & Produksi)
Pada **Supabase Dashboard → Authentication → URL Configuration**:
- **Site URL**: URL domain aktif Anda (misalnya `https://smartmoney-five.vercel.app` untuk produksi atau `http://localhost:3000` untuk lokal).
- **Redirect URLs**:
  - `https://smartmoney-five.vercel.app/auth/callback`
  - `https://smartmoney-five.vercel.app/auth/confirm`
  - `http://localhost:3000/auth/callback`
  - `http://localhost:3000/auth/confirm`
- *(Jika mengaktifkan Google OAuth)*: di Google Cloud Console, set Authorized Redirect URI ke `https://<project-ref>.supabase.co/auth/v1/callback`.

### 4. Perintah Pengembangan & Pengujian

```bash
# Menjalankan server pengembangan lokal (http://localhost:3000)
npm install
npm run dev

# Pemeriksaan kualitas kode & build produksi
npm run lint
npx tsc --noEmit
npm run build
```

Untuk menjalankan unit test helper finansial ([tests/finance.test.ts](tests/finance.test.ts)):

```powershell
npx tsc --module commonjs --target es2022 --moduleResolution node --esModuleInterop --skipLibCheck --outDir .test-dist tests/finance.test.ts
node --test .test-dist/tests/finance.test.js
Remove-Item -Recurse -Force .test-dist -ErrorAction SilentlyContinue
```
