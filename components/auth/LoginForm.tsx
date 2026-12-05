'use client'

import { useState } from 'react'
import Image from 'next/image'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  Mail,
  Lock,
  User,
  ShieldCheck,
  Users,
  ArrowRight,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import smartMoneyLogo from '@/public/logo.png'

type AuthMode = 'login' | 'register' | 'reset'

function mapAuthError(message: string): string {
  const lower = message.toLowerCase()
  if (lower.includes('invalid login credentials')) {
    return 'Email atau kata sandi tidak cocok.'
  }
  if (lower.includes('email not confirmed')) {
    return 'Email belum dikonfirmasi. Silakan klik tautan verifikasi di kotak masuk email Anda.'
  }
  if (lower.includes('user already registered')) {
    return 'Email ini sudah terdaftar. Silakan masuk menggunakan email tersebut.'
  }
  if (lower.includes('password should be at least')) {
    return 'Kata sandi minimal harus 6 karakter.'
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.'
  }
  if (lower.includes('provider is not enabled') || lower.includes('unsupported provider')) {
    return 'Provider Google OAuth belum diaktifkan di Supabase Dashboard (Authentication → Providers → Google).'
  }
  return message
}

export default function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const nextPath = searchParams.get('next')
  const safeNext = nextPath && nextPath.startsWith('/') && !nextPath.startsWith('//') ? nextPath : '/'

  const [mode, setMode] = useState<AuthMode>('login')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [requestedRole, setRequestedRole] = useState<'user' | 'parent'>('user')

  const [loading, setLoading] = useState(false)
  const [oauthLoading, setOauthLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  async function handleGoogleLogin() {
    const supabase = createClient()
    setErrorMsg(null)
    setSuccessMsg(null)
    setOauthLoading(true)
    try {
      const origin = window.location.origin
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(safeNext)}`,
          queryParams: {
            prompt: 'select_account',
          },
        },
      })
      if (error) {
        setErrorMsg(mapAuthError(error.message))
        setOauthLoading(false)
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? mapAuthError(err.message) : 'Gagal memulai login Google.')
      setOauthLoading(false)
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const supabase = createClient()
    setErrorMsg(null)
    setSuccessMsg(null)
    setLoading(true)

    try {
      if (mode === 'login') {
        const { data: loginData, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        })
        if (error) {
          setErrorMsg(mapAuthError(error.message))
          setLoading(false)
          return
        }

        let targetRoute = safeNext
        if (safeNext === '/' && loginData.user?.id) {
          const { data: prof } = await supabase
            .from('profiles')
            .select('role')
            .eq('id', loginData.user.id)
            .maybeSingle()
          if (prof?.role === 'admin') targetRoute = '/admin'
          else if (prof?.role === 'parent') targetRoute = '/orangtua'
        }

        router.push(targetRoute)
        router.refresh()
        return
      }

      if (mode === 'register') {
        if (fullName.trim().length < 2) {
          setErrorMsg('Nama lengkap minimal 2 karakter.')
          setLoading(false)
          return
        }
        if (password.length < 6) {
          setErrorMsg('Kata sandi minimal 6 karakter.')
          setLoading(false)
          return
        }

        const origin = window.location.origin
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${origin}/auth/callback?next=/`,
            data: {
              full_name: fullName.trim(),
              requested_role: requestedRole,
            },
          },
        })

        if (error) {
          setErrorMsg(mapAuthError(error.message))
          setLoading(false)
          return
        }

        if (data.session) {
          let targetRoute = '/'
          if (data.user?.id) {
            const { data: prof } = await supabase
              .from('profiles')
              .select('role')
              .eq('id', data.user.id)
              .maybeSingle()
            if (prof?.role === 'admin') targetRoute = '/admin'
            else if (prof?.role === 'parent') targetRoute = '/orangtua'
          }
          router.push(targetRoute)
          router.refresh()
          return
        }

        setSuccessMsg(
          'Pendaftaran berhasil! Tautan verifikasi telah dikirim ke email Anda. Silakan cek kotak masuk (atau folder spam) untuk mengaktifkan akun.'
        )
        setMode('login')
        setPassword('')
        setLoading(false)
        return
      }

      if (mode === 'reset') {
        const origin = window.location.origin
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${origin}/auth/callback?next=/profil`,
        })
        if (error) {
          setErrorMsg(mapAuthError(error.message))
          setLoading(false)
          return
        }
        setSuccessMsg(
          'Tautan atur ulang kata sandi telah dikirim ke email Anda jika akun terdaftar.'
        )
        setLoading(false)
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? mapAuthError(err.message) : 'Terjadi kesalahan sistem.')
      setLoading(false)
    }
  }

  return (
    <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-lg shadow-slate-200/50 p-7 sm:p-8">
      <div className="flex items-center gap-3 mb-6">
        <Image
          src={smartMoneyLogo}
          alt="Logo SmartMoney"
          width={44}
          height={44}
          className="w-11 h-11 shrink-0 object-contain drop-shadow-xs"
          priority
        />
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">SmartMoney</h1>
          <p className="text-xs text-slate-500">Cloud Finance &bull; Supabase Auth &amp; Postgres</p>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 mb-5">
        <button
          type="button"
          onClick={() => {
            setMode('login')
            setErrorMsg(null)
            setSuccessMsg(null)
          }}
          className={`py-2 text-sm font-medium rounded-lg transition-all cursor-pointer ${
            mode === 'login' || mode === 'reset'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Masuk
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('register')
            setErrorMsg(null)
            setSuccessMsg(null)
          }}
          className={`py-2 text-sm font-medium rounded-lg transition-all cursor-pointer ${
            mode === 'register'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Daftar Akun
        </button>
      </div>

      {errorMsg && (
        <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-700">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {mode !== 'reset' && (
        <>
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={oauthLoading || loading}
            className="w-full flex items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 active:bg-slate-100 transition-colors disabled:opacity-60 cursor-pointer"
          >
            {oauthLoading ? (
              <Loader2 className="w-4 h-4 animate-spin text-slate-500" />
            ) : (
              <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.09.74-2.49 1.18-4.22 1.18-3.24 0-5.99-2.19-6.97-5.14H1.03v3.14C3.05 21.18 7.21 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.03 14.03a7.17 7.17 0 0 1 0-4.06V6.83H1.03a11.99 11.99 0 0 0 0 10.34l4-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.83c1.8 0 3.41.62 4.68 1.83l3.5-3.5C18.07 1.19 15.3 0 12 0 7.21 0 3.05 2.82 1.03 6.83l4 3.14c.98-2.95 3.73-5.14 6.97-5.14Z"
                />
              </svg>
            )}
            <span>Lanjutkan dengan Google (Cloud)</span>
          </button>

          <div className="relative my-5">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-white px-3 text-slate-400 font-medium">atau dengan email</span>
            </div>
          </div>
        </>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === 'register' && (
          <div>
            <label htmlFor="fullName" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Nama Lengkap
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="fullName"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Contoh: Kisa Pratama"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
          </div>
        )}

        <div>
          <label htmlFor="email" className="block text-xs font-semibold text-slate-700 mb-1.5">
            Alamat Email
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@email.com"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>
        </div>

        {mode !== 'reset' && (
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="password" className="block text-xs font-semibold text-slate-700">
                Kata Sandi
              </label>
              {mode === 'login' && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('reset')
                    setErrorMsg(null)
                    setSuccessMsg(null)
                  }}
                  className="text-xs font-medium text-emerald-600 hover:text-emerald-700 cursor-pointer"
                >
                  Lupa kata sandi?
                </button>
              )}
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="password"
                type="password"
                required
                minLength={6}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
          </div>
        )}

        {mode === 'register' && (
          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-2">
              Jenis Akun
            </span>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setRequestedRole('user')}
                className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-all cursor-pointer ${
                  requestedRole === 'user'
                    ? 'border-emerald-500 bg-emerald-50/70 ring-2 ring-emerald-500/20'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>Pengguna</span>
                </div>
                <span className="text-[11px] leading-snug text-slate-500">
                  Catat uang, anggaran &amp; tabungan
                </span>
              </button>

              <button
                type="button"
                onClick={() => setRequestedRole('parent')}
                className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-all cursor-pointer ${
                  requestedRole === 'parent'
                    ? 'border-sky-500 bg-sky-50/70 ring-2 ring-sky-500/20'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                  <Users className="w-4 h-4 text-sky-600" />
                  <span>Orang Tua</span>
                </div>
                <span className="text-[11px] leading-snug text-slate-500">
                  Pantau laporan anak (hanya baca)
                </span>
              </button>
            </div>
            <p className="mt-2 text-[11px] text-slate-500">
              Catatan: Akun pertama yang mendaftar di SmartMoney otomatis menjadi{' '}
              <strong className="text-slate-700">Admin</strong> sistem.
            </p>
          </div>
        )}

        <button
          type="submit"
          disabled={loading || oauthLoading}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 active:bg-emerald-800 transition-colors disabled:opacity-60 cursor-pointer"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <>
              <span>
                {mode === 'login'
                  ? 'Masuk ke SmartMoney'
                  : mode === 'register'
                    ? 'Daftar Sekarang'
                    : 'Kirim Tautan Reset'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>

        {mode === 'reset' && (
          <button
            type="button"
            onClick={() => {
              setMode('login')
              setErrorMsg(null)
              setSuccessMsg(null)
            }}
            className="w-full text-center text-xs font-medium text-slate-500 hover:text-slate-700 py-1 cursor-pointer"
          >
            Kembali ke formulir masuk
          </button>
        )}
      </form>
    </div>
  )
}
