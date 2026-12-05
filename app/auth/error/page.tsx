import Link from 'next/link'
import { AlertTriangle } from 'lucide-react'

export default function AuthErrorPage() {
  return (
    <main className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 shadow-sm p-8 text-center">
        <div className="mx-auto w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mb-4">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <h1 className="text-xl font-semibold text-slate-900 mb-2">
          Autentikasi Gagal atau Tautan Kedaluwarsa
        </h1>
        <p className="text-sm text-slate-600 mb-6">
          Tidak dapat memverifikasi sesi login Anda. Silakan coba masuk kembali menggunakan Email
          atau akun Google Anda.
        </p>
        <Link
          href="/login"
          className="inline-flex items-center justify-center w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-700 transition-colors"
        >
          Kembali ke Halaman Masuk
        </Link>
      </div>
    </main>
  )
}
