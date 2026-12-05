import { Suspense } from 'react'
import { Shield, BarChart3, PiggyBank, Users } from 'lucide-react'
import LoginForm from '@/components/auth/LoginForm'

export default function LoginPage() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-emerald-50/70 via-slate-50 to-sky-50/70 flex items-center justify-center p-4 sm:p-8">
      <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left column: Value proposition */}
        <div className="lg:col-span-6 space-y-6 px-2">
          <div className="inline-flex items-center gap-2 rounded-full bg-emerald-100/80 border border-emerald-200 px-3.5 py-1 text-xs font-semibold text-emerald-800">
            <Shield className="w-3.5 h-3.5" />
            <span>Terintegrasi Supabase Cloud Auth &amp; Postgres RLS</span>
          </div>

          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight">
            Kelola uang pribadi lebih rapi, aman, dan transparan.
          </h2>

          <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
            Catat pemasukan dan pengeluaran harian, atur batas anggaran bulanan dengan pengingat
            otomatis, kejar target tabungan, hingga pantauan laporan anak oleh orang tua secara
            real-time.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
            <div className="rounded-2xl bg-white/80 border border-slate-200/80 p-4">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center mb-2.5">
                <BarChart3 className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-semibold text-slate-900">Laporan &amp; Ekspor</h3>
              <p className="text-xs text-slate-500 mt-1">
                Grafik harian, mingguan, bulanan serta unduh Excel &amp; PDF siap cetak.
              </p>
            </div>

            <div className="rounded-2xl bg-white/80 border border-slate-200/80 p-4">
              <div className="w-8 h-8 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center mb-2.5">
                <PiggyBank className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-semibold text-slate-900">Anggaran &amp; Tabungan</h3>
              <p className="text-xs text-slate-500 mt-1">
                Peringatan otomatis saat pengeluaran mencapai 80% dan 100% batas.
              </p>
            </div>

            <div className="rounded-2xl bg-white/80 border border-slate-200/80 p-4 sm:col-span-2 flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                <Users className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Kontrol Akses Orang Tua &amp; Privasi Admin
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Orang tua hanya bisa membaca laporan anak jika diberi izin email (dapat dicabut
                  kapan saja). Admin mengelola web dan akun tanpa melihat rincian transaksi pengguna.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right column: Auth form */}
        <div className="lg:col-span-6 flex justify-center">
          <Suspense
            fallback={
              <div className="w-full max-w-md h-[480px] bg-white rounded-3xl border border-slate-200 animate-pulse" />
            }
          >
            <LoginForm />
          </Suspense>
        </div>
      </div>
    </main>
  )
}
