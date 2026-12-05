'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  User,
  Lock,
  Users,
  PlusCircle,
  ShieldX,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Mail,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import type { ParentPermissionRow, ProfileRow } from '@/lib/database.types'
import { formatDateTimeId } from '@/lib/format'

export default function ProfileAndPermissionsManager({
  profile,
  initialPermissions,
}: {
  profile: ProfileRow
  initialPermissions: ParentPermissionRow[]
}) {
  const router = useRouter()

  const [fullName, setFullName] = useState(profile.full_name)
  const [savingProfile, setSavingProfile] = useState(false)
  const [profileMsg, setProfileMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  const [newPassword, setNewPassword] = useState('')
  const [savingPw, setSavingPw] = useState(false)
  const [pwMsg, setPwMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  const [permissions, setPermissions] = useState<ParentPermissionRow[]>(initialPermissions)
  const [parentEmail, setParentEmail] = useState('')
  const [addingPerm, setAddingPerm] = useState(false)
  const [permMsg, setPermMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  async function handleSaveProfile(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setProfileMsg(null)
    if (fullName.trim().length < 2) {
      setProfileMsg({ type: 'err', text: 'Nama lengkap minimal 2 karakter.' })
      return
    }

    setSavingProfile(true)
    const supabase = createClient()
    const { error } = await supabase
      .from('profiles')
      .update({ full_name: fullName.trim() })
      .eq('id', profile.id)

    if (error) {
      setProfileMsg({ type: 'err', text: error.message })
    } else {
      setProfileMsg({ type: 'ok', text: 'Profil berhasil diperbarui.' })
      router.refresh()
    }
    setSavingProfile(false)
  }

  async function handleChangePassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setPwMsg(null)
    if (newPassword.length < 6) {
      setPwMsg({ type: 'err', text: 'Kata sandi baru minimal 6 karakter.' })
      return
    }

    setSavingPw(true)
    const supabase = createClient()
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    if (error) {
      setPwMsg({ type: 'err', text: error.message })
    } else {
      setNewPassword('')
      setPwMsg({ type: 'ok', text: 'Kata sandi berhasil diperbarui di Supabase Auth.' })
    }
    setSavingPw(false)
  }

  async function handleGrantParent(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setPermMsg(null)
    const cleaned = parentEmail.trim().toLowerCase()
    if (!cleaned || !cleaned.includes('@')) {
      setPermMsg({ type: 'err', text: 'Masukkan alamat email orang tua yang valid.' })
      return
    }
    if (cleaned === profile.email.toLowerCase()) {
      setPermMsg({ type: 'err', text: 'Tidak dapat memberi izin ke email Anda sendiri.' })
      return
    }
    if (permissions.some((p) => !p.is_archived && p.parent_email.toLowerCase() === cleaned)) {
      setPermMsg({ type: 'err', text: 'Email orang tua ini sudah memiliki izin aktif.' })
      return
    }

    setAddingPerm(true)
    const supabase = createClient()
    const { data, error } = await supabase
      .from('parent_permissions')
      .insert({
        child_id: profile.id,
        parent_email: cleaned,
      })
      .select('*')
      .single()

    if (error || !data) {
      setPermMsg({ type: 'err', text: error?.message ?? 'Gagal menambahkan izin orang tua.' })
      setAddingPerm(false)
      return
    }

    setPermissions([data as ParentPermissionRow, ...permissions])
    setParentEmail('')
    setPermMsg({
      type: 'ok',
      text: `Izin baca diberikan kepada ${cleaned}. Akun Orang Tua dengan email tersebut kini dapat memantau laporan Anda.`,
    })
    setAddingPerm(false)
    router.refresh()
  }

  async function handleRevokeParent(permId: number) {
    const supabase = createClient()
    const { error } = await supabase
      .from('parent_permissions')
      .update({ is_archived: true })
      .eq('id', permId)

    if (!error) {
      setPermissions(permissions.filter((p) => p.id !== permId))
      router.refresh()
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Profile & Password */}
      <div className="lg:col-span-6 space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Informasi Akun</h2>
              <p className="text-xs text-slate-500">Peran akun: {profile.role.toUpperCase()}</p>
            </div>
          </div>

          {profileMsg && (
            <div
              className={`flex items-start gap-2 rounded-xl border p-3 text-xs ${
                profileMsg.type === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-rose-200 bg-rose-50 text-rose-700'
              }`}
            >
              {profileMsg.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{profileMsg.text}</span>
            </div>
          )}

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email</label>
              <input
                type="email"
                value={profile.email}
                disabled
                className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm text-slate-500"
              />
            </div>

            <div>
              <label htmlFor="profileName" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Nama Lengkap
              </label>
              <input
                id="profileName"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
            >
              {savingProfile && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Simpan Profil</span>
            </button>
          </form>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Keamanan &amp; Kata Sandi</h2>
              <p className="text-xs text-slate-500">Atur atau perbarui kata sandi Supabase Auth</p>
            </div>
          </div>

          {pwMsg && (
            <div
              className={`flex items-start gap-2 rounded-xl border p-3 text-xs ${
                pwMsg.type === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-rose-200 bg-rose-50 text-rose-700'
              }`}
            >
              {pwMsg.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{pwMsg.text}</span>
            </div>
          )}

          <form onSubmit={handleChangePassword} className="space-y-4">
            <div>
              <label htmlFor="newPw" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Kata Sandi Baru
              </label>
              <input
                id="newPw"
                type="password"
                minLength={6}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <button
              type="submit"
              disabled={savingPw}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
            >
              {savingPw && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Perbarui Kata Sandi</span>
            </button>
          </form>
        </div>
      </div>

      {/* Parent Permissions (Users & Admin personal finance) */}
      <div className="lg:col-span-6">
        {profile.role !== 'parent' ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">Izin Akses Orang Tua</h2>
                <p className="text-xs text-slate-500">
                  Orang tua hanya dapat melihat laporan (hanya baca) dan izin dapat dicabut kapan saja.
                </p>
              </div>
            </div>

            {permMsg && (
              <div
                className={`flex items-start gap-2 rounded-xl border p-3 text-xs ${
                  permMsg.type === 'ok'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-rose-200 bg-rose-50 text-rose-700'
                }`}
              >
                {permMsg.type === 'ok' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{permMsg.text}</span>
              </div>
            )}

            <form onSubmit={handleGrantParent} className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={parentEmail}
                  onChange={(e) => setParentEmail(e.target.value)}
                  placeholder="email.orangtua@contoh.com"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                />
              </div>
              <button
                type="submit"
                disabled={addingPerm}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-60 shrink-0 cursor-pointer"
              >
                {addingPerm ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <PlusCircle className="w-4 h-4" />
                )}
                <span>Beri Izin</span>
              </button>
            </form>

            <div className="border-t border-slate-100 pt-4 space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Daftar Email Orang Tua Berizin ({permissions.length})
              </h3>

              {permissions.length === 0 ? (
                <p className="text-sm text-slate-500 py-4">
                  Belum ada email orang tua yang diberi izin memantau akun Anda.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 overflow-hidden">
                  {permissions.map((perm) => (
                    <div
                      key={perm.id}
                      className="px-4 py-3 flex items-center justify-between gap-3 bg-white"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-800 truncate">
                          {perm.parent_email}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          Diizinkan pada {formatDateTimeId(perm.created_at)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRevokeParent(perm.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                      >
                        <ShieldX className="w-3.5 h-3.5" />
                        <span>Cabut</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-2">
            <h2 className="text-base font-bold text-slate-900">Informasi Hak Akses</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {profile.role === 'parent'
                ? 'Anda masuk sebagai Orang Tua (hanya baca). Untuk melihat laporan anak, pastikan anak menambahkan alamat email Anda di menu Profil & Izin miliknya.'
                : 'Anda masuk sebagai Admin sistem SmartMoney. Anda mengelola status akun dan daftar kategori tanpa mengakses rincian transaksi pribadi pengguna.'}
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
