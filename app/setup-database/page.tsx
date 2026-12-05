import fs from 'node:fs/promises'
import path from 'node:path'
import { Suspense } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Database, LogOut, RefreshCw } from 'lucide-react'
import { getAuthSession } from '@/lib/auth'
import CopySqlButton from '@/components/auth/CopySqlButton'

async function SetupContent() {
  const session = await getAuthSession()

  if (session.status === 'unauthenticated') {
    redirect('/login')
  }
  if (session.status === 'ready') {
    redirect('/')
  }
  if (session.status === 'needs_onboarding') {
    redirect('/onboarding')
  }

  const sqlPath = path.join(
    process.cwd(),
    'supabase',
    'migrations',
    '20261205000001_smartmoney_schema.sql'
  )
  let sqlContent = ''
  try {
    sqlContent = await fs.readFile(sqlPath, 'utf8')
  } catch {
    sqlContent = '-- File migrasi tidak ditemukan di supabase/migrations/20261205000001_smartmoney_schema.sql'
  }

  return (
    <div className="max-w-3xl w-full bg-white rounded-3xl border border-slate-200 shadow-sm p-7 sm:p-8 space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <Database className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Inisialisasi Tabel Database Supabase
            </h1>
            <p className="text-xs text-slate-500">
              Login Cloud berhasil, namun skema tabel SmartMoney belum diterapkan di Postgres.
            </p>
          </div>
        </div>

        <form action="/auth/signout" method="post">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar</span>
          </button>
        </form>
      </div>

      <ol className="list-decimal list-inside space-y-1.5 text-sm text-slate-700 bg-slate-50 rounded-2xl p-4 border border-slate-200/70">
        <li>
          Buka{' '}
          <a
            href="https://supabase.com/dashboard/project/mdfnyvlbuvqnpycdjzgv/sql/new"
            target="_blank"
            rel="noreferrer"
            className="text-emerald-700 font-semibold underline"
          >
            SQL Editor di Dashboard Supabase SmartMoney
          </a>
          .
        </li>
        <li>Klik tombol <strong>Salin SQL Skema</strong> di bawah, tempel di SQL Editor, lalu klik <strong>Run</strong>.</li>
        <li>
          Jika Anda sudah terlanjur mendaftar sebelum skema dibuat, daftar akun baru atau klik
          muat ulang setelah menjalankan SQL.
        </li>
      </ol>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <CopySqlButton sql={sqlContent} />
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Muat Ulang Aplikasi</span>
        </Link>
      </div>

      <pre className="max-h-72 overflow-auto rounded-2xl bg-slate-900 text-slate-100 p-4 text-xs leading-relaxed">
        {sqlContent}
      </pre>
    </div>
  )
}

export default function SetupDatabasePage() {
  return (
    <main className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <Suspense fallback={<div className="max-w-3xl w-full h-96 bg-white rounded-3xl animate-pulse" />}>
        <SetupContent />
      </Suspense>
    </main>
  )
}
