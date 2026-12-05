import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { ShieldOff, LogOut } from 'lucide-react'
import { getAuthSession } from '@/lib/auth'

async function InactiveContent() {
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

  const email = session.status === 'inactive' ? session.profile.email : ''

  return (
    <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 shadow-sm p-8 text-center">
      <div className="mx-auto w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mb-4">
        <ShieldOff className="w-6 h-6" />
      </div>
      <h1 className="text-xl font-bold text-slate-900 mb-2">Akun Dinonaktifkan</h1>
      <p className="text-sm text-slate-600 mb-6">
        Akun <span className="font-semibold text-slate-800">{email}</span> saat ini dinonaktifkan
        atau diarsipkan oleh Admin SmartMoney. Hubungi Admin untuk mengaktifkan kembali akun Anda.
      </p>
      <form action="/auth/signout" method="post">
        <button
          type="submit"
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Keluar dari Akun</span>
        </button>
      </form>
    </div>
  )
}

export default function InactiveAccountPage() {
  return (
    <main className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <Suspense fallback={<div className="max-w-md w-full h-64 bg-white rounded-3xl animate-pulse" />}>
        <InactiveContent />
      </Suspense>
    </main>
  )
}
