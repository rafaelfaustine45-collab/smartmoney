'use client'

import { useState } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { ShieldCheck, Users, User, Loader2, ArrowRight, AlertCircle } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import smartMoneyLogo from '@/public/logo.png'

export default function OnboardingForm({
  userId,
  initialName,
  email,
}: {
  userId: string
  initialName: string
  email: string
}) {
  const router = useRouter()
  const [fullName, setFullName] = useState(initialName)
  const [role, setRole] = useState<'user' | 'parent'>('user')
  const [saving, setSaving] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setErrorMsg(null)
    if (fullName.trim().length < 2) {
      setErrorMsg('Nama lengkap minimal 2 karakter.')
      return
    }
    setSaving(true)
    const supabase = createClient()

    const { error } = await supabase
      .from('profiles')
      .update({
        full_name: fullName.trim(),
        role,
        onboarding_completed: true,
      })
      .eq('id', userId)

    if (error) {
      setErrorMsg(error.message)
      setSaving(false)
      return
    }

    router.push(role === 'parent' ? '/orangtua' : '/')
    router.refresh()
  }

  return (
    <div className="max-w-lg w-full bg-white rounded-3xl border border-slate-200 shadow-lg p-8">
      <div className="flex items-center gap-3 mb-4">
        <Image
          src={smartMoneyLogo}
          alt="Logo SmartMoney"
          width={40}
          height={40}
          className="w-10 h-10 shrink-0 object-contain drop-shadow-xs"
          priority
        />
        <span className="text-lg font-bold text-slate-900 tracking-tight">SmartMoney</span>
      </div>
      <h1 className="text-2xl font-bold text-slate-900">Lengkapi Profil SmartMoney</h1>
      <p className="text-sm text-slate-600 mt-1 mb-6">
        Anda masuk dengan akun <span className="font-semibold text-slate-800">{email}</span>. Pilih
        peran akun Anda sebelum melanjutkan.
      </p>

      {errorMsg && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label htmlFor="onboardName" className="block text-xs font-semibold text-slate-700 mb-1.5">
            Nama Lengkap
          </label>
          <div className="relative">
            <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="onboardName"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>
        </div>

        <div>
          <span className="block text-xs font-semibold text-slate-700 mb-2">Pilih Peran Anda</span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setRole('user')}
              className={`rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                role === 'user'
                  ? 'border-emerald-500 bg-emerald-50/70 ring-2 ring-emerald-500/20'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center gap-2 font-semibold text-slate-900 mb-1">
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
                <span>Pengguna</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Mengelola pemasukan, pengeluaran, anggaran, target tabungan, dan laporan pribadi.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setRole('parent')}
              className={`rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                role === 'parent'
                  ? 'border-sky-500 bg-sky-50/70 ring-2 ring-sky-500/20'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center gap-2 font-semibold text-slate-900 mb-1">
                <Users className="w-5 h-5 text-sky-600" />
                <span>Orang Tua</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Hanya membaca ringkasan, transaksi, dan grafik anak yang telah memberi izin email.
              </p>
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors disabled:opacity-60 cursor-pointer"
        >
          {saving ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <>
              <span>Simpan &amp; Mulai Menggunakan SmartMoney</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>
    </div>
  )
}
