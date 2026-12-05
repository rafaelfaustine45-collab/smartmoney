'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ShieldCheck,
  Users,
  ReceiptText,
  Tags,
  PlusCircle,
  Archive,
  RotateCcw,
  UserCheck,
  UserX,
  Loader2,
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Sparkles,
  Search,
  UserPlus,
  Pencil,
  Trash2,
  X,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import type {
  AdminAccountSummary,
  AdminAuditLogRow,
  CategoryRow,
  SavingTipRow,
  TipTone,
  TransactionType,
  UserRole,
  WebActivityPoint,
} from '@/lib/database.types'
import { formatDateId, formatDateTimeId } from '@/lib/format'

export type AdminTabKey = 'overview' | 'users' | 'content' | 'audit'

const TABS: { key: AdminTabKey; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: 'overview', label: 'Ringkasan Web', icon: ShieldCheck },
  { key: 'users', label: 'Manajemen Anggota', icon: Users },
  { key: 'content', label: 'Kategori & Tips', icon: Tags },
  { key: 'audit', label: 'Log Aktivitas', icon: ClipboardList },
]

export default function AdminDashboardClient({
  currentAdminId,
  currentAdminEmail,
  activeTab,
  initialAccounts,
  initialCategories,
  initialTips,
  initialAuditLogs,
  activityStats,
  schemaMissingExtras,
}: {
  currentAdminId: string
  currentAdminEmail: string
  activeTab: AdminTabKey
  initialAccounts: AdminAccountSummary[]
  initialCategories: CategoryRow[]
  initialTips: SavingTipRow[]
  initialAuditLogs: AdminAuditLogRow[]
  activityStats: WebActivityPoint[]
  schemaMissingExtras: boolean
}) {
  const router = useRouter()

  const [accounts, setAccounts] = useState<AdminAccountSummary[]>(initialAccounts)
  const [categories, setCategories] = useState<CategoryRow[]>(initialCategories)
  const [tips, setTips] = useState<SavingTipRow[]>(initialTips)
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogRow[]>(initialAuditLogs)

  const [userSearch, setUserSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all')
  const [statusFilter, setStatusFilter] = useState<
    'not_archived' | 'all' | 'active' | 'inactive' | 'archived'
  >('not_archived')
  const [busyUserId, setBusyUserId] = useState<string | null>(null)
  const [userMsg, setUserMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  // CRUD Modal States for Members
  const [createOpen, setCreateOpen] = useState(false)
  const [newFullName, setNewFullName] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [newRole, setNewRole] = useState<UserRole>('user')
  const [creatingMember, setCreatingMember] = useState(false)
  const [createErr, setCreateErr] = useState<string | null>(null)

  const [editMember, setEditMember] = useState<AdminAccountSummary | null>(null)
  const [editFullName, setEditFullName] = useState('')
  const [editRole, setEditRole] = useState<UserRole>('user')
  const [editIsActive, setEditIsActive] = useState(true)
  const [savingEdit, setSavingEdit] = useState(false)
  const [editErr, setEditErr] = useState<string | null>(null)

  const [deleteMember, setDeleteMember] = useState<AdminAccountSummary | null>(null)
  const [deletingMode, setDeletingMode] = useState<'archive' | 'permanent' | null>(null)
  const [deleteErr, setDeleteErr] = useState<string | null>(null)

  const [catName, setCatName] = useState('')
  const [catType, setCatType] = useState<TransactionType>('expense')
  const [addingCat, setAddingCat] = useState(false)
  const [catMsg, setCatMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  const [tipTitle, setTipTitle] = useState('')
  const [tipBody, setTipBody] = useState('')
  const [tipTone, setTipTone] = useState<TipTone>('emerald')
  const [addingTip, setAddingTip] = useState(false)
  const [tipMsg, setTipMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  const totalAccounts = accounts.length
  const activeAccounts = accounts.filter((a) => a.is_active && !a.is_archived).length
  const totalTransactions = accounts.reduce((sum, a) => sum + Number(a.total_transactions || 0), 0)

  const roleCounts = useMemo(() => {
    let user = 0
    let parent = 0
    let admin = 0
    for (const a of accounts) {
      if (a.is_archived) continue
      if (a.role === 'admin') admin++
      else if (a.role === 'parent') parent++
      else user++
    }
    return { user, parent, admin, activeNonArchived: Math.max(1, user + parent + admin) }
  }, [accounts])

  const filteredAccounts = useMemo(() => {
    const q = userSearch.trim().toLowerCase()
    return accounts.filter((acc) => {
      if (roleFilter !== 'all' && acc.role !== roleFilter) return false
      if (statusFilter === 'not_archived' && acc.is_archived) return false
      if (statusFilter === 'active' && (!acc.is_active || acc.is_archived)) return false
      if (statusFilter === 'inactive' && (acc.is_active || acc.is_archived)) return false
      if (statusFilter === 'archived' && !acc.is_archived) return false
      if (q) {
        const hay = `${acc.full_name} ${acc.email}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [accounts, userSearch, roleFilter, statusFilter])

  async function refreshAuditLogs() {
    const supabase = createClient()
    const { data } = await supabase
      .from('admin_audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50)
    if (data) setAuditLogs(data as AdminAuditLogRow[])
  }

  async function logAudit(action: string, targetLabel: string) {
    const supabase = createClient()
    await supabase.from('admin_audit_logs').insert({
      actor_id: currentAdminId,
      actor_email: currentAdminEmail,
      action,
      target_label: targetLabel,
    })
    await refreshAuditLogs()
  }

  async function handleToggleAccount(
    acc: AdminAccountSummary,
    nextActive: boolean,
    nextArchived: boolean
  ) {
    const supabase = createClient()
    setBusyUserId(acc.id)
    setUserMsg(null)
    const { data, error } = await supabase.rpc('admin_set_account_status', {
      p_target_user_id: acc.id,
      p_is_active: nextActive,
      p_is_archived: nextArchived,
    })

    if (error || !data) {
      setUserMsg({ type: 'err', text: error?.message ?? 'Gagal memperbarui status akun.' })
    } else {
      setAccounts(
        accounts.map((item) =>
          item.id === acc.id
            ? { ...item, is_active: data.is_active, is_archived: data.is_archived }
            : item
        )
      )
      setUserMsg({ type: 'ok', text: `Status akun ${acc.email} berhasil diperbarui.` })
      await refreshAuditLogs()
      router.refresh()
    }
    setBusyUserId(null)
  }

  async function handleRoleChange(acc: AdminAccountSummary, newRole: UserRole) {
    if (acc.role === newRole) return
    const supabase = createClient()
    setBusyUserId(acc.id)
    setUserMsg(null)

    const { data, error } = await supabase.rpc('admin_set_user_role', {
      p_target_user_id: acc.id,
      p_new_role: newRole,
    })

    if (error || !data) {
      setUserMsg({
        type: 'err',
        text:
          error?.message ??
          'Gagal mengubah peran. Pastikan patch SQL 0003 sudah dijalankan di Supabase.',
      })
    } else {
      setAccounts(
        accounts.map((item) => (item.id === acc.id ? { ...item, role: data.role } : item))
      )
      setUserMsg({ type: 'ok', text: `Peran ${acc.email} diubah menjadi ${newRole}.` })
      await refreshAuditLogs()
      router.refresh()
    }
    setBusyUserId(null)
  }

  async function handleCreateMember(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setCreateErr(null)
    setUserMsg(null)

    if (newFullName.trim().length < 2) {
      setCreateErr('Nama lengkap minimal 2 karakter.')
      return
    }
    if (!newEmail.trim().includes('@')) {
      setCreateErr('Masukkan alamat email yang valid.')
      return
    }
    if (newPassword.length < 6) {
      setCreateErr('Kata sandi minimal 6 karakter.')
      return
    }

    setCreatingMember(true)
    try {
      const res = await fetch('/api/admin/members', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: newFullName.trim(),
          email: newEmail.trim().toLowerCase(),
          password: newPassword,
          role: newRole,
        }),
      })
      const json = await res.json()
      if (!res.ok) {
        setCreateErr(json.error ?? 'Gagal menambahkan anggota baru.')
        setCreatingMember(false)
        return
      }

      if (json.member) {
        setAccounts((prev) => [...prev, json.member as AdminAccountSummary])
      } else {
        const supabase = createClient()
        const { data: fresh } = await supabase.rpc('admin_get_accounts_summary')
        if (fresh) setAccounts(fresh as AdminAccountSummary[])
      }

      setUserMsg({
        type: 'ok',
        text: json.needsEmailConfirmation
          ? `Anggota ${newEmail.trim()} dibuat. Tautan verifikasi email dikirim jika konfirmasi email aktif di Supabase.`
          : `Anggota ${newEmail.trim()} berhasil ditambahkan dan langsung aktif!`,
      })
      setCreateOpen(false)
      setNewFullName('')
      setNewEmail('')
      setNewPassword('')
      setNewRole('user')
      await refreshAuditLogs()
      router.refresh()
    } catch {
      setCreateErr('Terjadi kesalahan jaringan saat membuat anggota.')
    } finally {
      setCreatingMember(false)
    }
  }

  function openEditModal(acc: AdminAccountSummary) {
    setEditMember(acc)
    setEditFullName(acc.full_name)
    setEditRole(acc.role)
    setEditIsActive(acc.is_active)
    setEditErr(null)
  }

  async function handleSaveEditMember(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!editMember) return
    setEditErr(null)
    setUserMsg(null)

    if (editFullName.trim().length < 2) {
      setEditErr('Nama lengkap minimal 2 karakter.')
      return
    }

    setSavingEdit(true)
    const supabase = createClient()
    const { data, error } = await supabase.rpc('admin_update_member', {
      p_target_user_id: editMember.id,
      p_full_name: editFullName.trim(),
      p_role: editRole,
      p_is_active: editIsActive,
      p_is_archived: editMember.is_archived,
    })

    if (error || !data) {
      setEditErr(
        error?.message ??
          'Gagal memperbarui data anggota. Pastikan SQL patch 0003/0004 sudah dijalankan.'
      )
      setSavingEdit(false)
      return
    }

    setAccounts(
      accounts.map((item) =>
        item.id === editMember.id
          ? {
              ...item,
              full_name: data.full_name,
              role: data.role,
              is_active: data.is_active,
              is_archived: data.is_archived,
            }
          : item
      )
    )
    setUserMsg({ type: 'ok', text: `Data anggota ${editMember.email} berhasil diperbarui.` })
    setEditMember(null)
    setSavingEdit(false)
    await refreshAuditLogs()
    router.refresh()
  }

  async function handleDeleteMember(permanent: boolean) {
    if (!deleteMember) return
    setDeleteErr(null)
    setUserMsg(null)
    setDeletingMode(permanent ? 'permanent' : 'archive')

    try {
      const res = await fetch(
        `/api/admin/members?id=${encodeURIComponent(deleteMember.id)}&permanent=${permanent ? 'true' : 'false'}`,
        { method: 'DELETE' }
      )
      const json = await res.json()
      if (!res.ok) {
        setDeleteErr(json.error ?? 'Gagal menghapus anggota.')
        setDeletingMode(null)
        return
      }

      if (json.mode === 'deleted') {
        setAccounts(accounts.filter((a) => a.id !== deleteMember.id))
        setUserMsg({
          type: 'ok',
          text: `Anggota ${deleteMember.email} telah dihapus permanen.`,
        })
      } else {
        setAccounts(
          accounts.map((a) =>
            a.id === deleteMember.id ? { ...a, is_active: false, is_archived: true } : a
          )
        )
        setUserMsg({
          type: 'ok',
          text: `Anggota ${deleteMember.email} diarsipkan & dinonaktifkan (dapat dipulihkan via filter Diarsipkan).`,
        })
      }

      setDeleteMember(null)
      await refreshAuditLogs()
      router.refresh()
    } catch {
      setDeleteErr('Terjadi kesalahan jaringan saat menghapus anggota.')
    } finally {
      setDeletingMode(null)
    }
  }

  async function handleAddCategory(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setCatMsg(null)
    const cleaned = catName.trim()
    if (cleaned.length < 2) {
      setCatMsg({ type: 'err', text: 'Nama kategori minimal 2 karakter.' })
      return
    }

    setAddingCat(true)
    const supabase = createClient()
    const { data, error } = await supabase
      .from('categories')
      .insert({
        name: cleaned,
        type: catType,
        created_by: currentAdminId,
      })
      .select('*')
      .single()

    if (error || !data) {
      setCatMsg({
        type: 'err',
        text: error?.message ?? 'Kategori gagal ditambahkan (mungkin sudah ada).',
      })
      setAddingCat(false)
      return
    }

    setCategories([...categories, data as CategoryRow])
    setCatName('')
    setCatMsg({ type: 'ok', text: `Kategori "${cleaned}" ditambahkan.` })
    await logAudit(`Tambah kategori (${catType})`, cleaned)
    setAddingCat(false)
    router.refresh()
  }

  async function handleToggleCategoryArchive(cat: CategoryRow) {
    const supabase = createClient()
    const { data, error } = await supabase
      .from('categories')
      .update({ is_archived: !cat.is_archived })
      .eq('id', cat.id)
      .select('*')
      .single()

    if (!error && data) {
      setCategories(categories.map((c) => (c.id === cat.id ? (data as CategoryRow) : c)))
      await logAudit(cat.is_archived ? 'Pulihkan kategori' : 'Arsipkan kategori', cat.name)
      router.refresh()
    }
  }

  async function handleAddTip(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setTipMsg(null)
    if (tipTitle.trim().length < 3 || tipBody.trim().length < 5) {
      setTipMsg({ type: 'err', text: 'Judul dan isi tips harus diisi dengan lengkap.' })
      return
    }

    setAddingTip(true)
    const supabase = createClient()
    const { data, error } = await supabase
      .from('saving_tips')
      .insert({
        title: tipTitle.trim(),
        body: tipBody.trim(),
        tone: tipTone,
        is_active: true,
        created_by: currentAdminId,
      })
      .select('*')
      .single()

    if (error || !data) {
      setTipMsg({
        type: 'err',
        text: error?.message ?? 'Gagal menyimpan tips. Pastikan SQL patch 0003 sudah dijalankan.',
      })
      setAddingTip(false)
      return
    }

    setTips([data as SavingTipRow, ...tips])
    setTipTitle('')
    setTipBody('')
    setTipMsg({ type: 'ok', text: 'Tips hemat global berhasil dipublikasikan ke Dashboard pengguna.' })
    await logAudit('Tambah tips hemat global', (data as SavingTipRow).title)
    setAddingTip(false)
    router.refresh()
  }

  async function handleToggleTip(tip: SavingTipRow) {
    const supabase = createClient()
    const { data, error } = await supabase
      .from('saving_tips')
      .update({ is_active: !tip.is_active })
      .eq('id', tip.id)
      .select('*')
      .single()

    if (!error && data) {
      setTips(tips.map((t) => (t.id === tip.id ? (data as SavingTipRow) : t)))
      await logAudit(tip.is_active ? 'Nonaktifkan tips' : 'Aktifkan tips', tip.title)
      router.refresh()
    }
  }

  const maxActivity = Math.max(
    1,
    ...activityStats.map((p) => Math.max(p.tx_count, p.new_users))
  )

  return (
    <div className="space-y-6">
      {schemaMissingExtras && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs sm:text-sm text-amber-900">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-amber-600" />
          <div>
            <p className="font-bold">Patch SQL Manajemen Web (0003) Belum Dijalankan</p>
            <p className="mt-0.5">
              Untuk mengaktifkan fitur <strong>Ubah Peran</strong>,{' '}
              <strong>Tips Hemat Global</strong>, <strong>Grafik Aktivitas 14 Hari</strong>, dan{' '}
              <strong>Log Aktivitas</strong>, jalankan file{' '}
              <code>supabase/migrations/20261205000003_admin_web_management.sql</code> di SQL
              Editor Supabase.
            </p>
          </div>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="inline-flex flex-wrap gap-1.5 bg-white rounded-2xl border border-slate-200/80 p-1.5 shadow-xs max-w-full">
        {TABS.map((t) => {
          const Icon = t.icon
          const active = activeTab === t.key
          const href = t.key === 'overview' ? '/admin' : `/admin?tab=${t.key}`
          return (
            <Link
              key={t.key}
              href={href}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all ${
                active
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{t.label}</span>
            </Link>
          )
        })}
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Total Akun
                </span>
                <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                  <Users className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-bold text-slate-900 mt-3 tabular-nums">{totalAccounts}</p>
              <p className="text-xs text-slate-500 mt-1.5">
                {activeAccounts} aktif &bull; {totalAccounts - activeAccounts} nonaktif/arsip
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Akun Aktif
                </span>
                <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-bold text-emerald-600 mt-3 tabular-nums">
                {activeAccounts}
              </p>
              <p className="text-xs text-slate-500 mt-1.5">Siap menggunakan aplikasi</p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Total Transaksi Web
                </span>
                <div className="w-8 h-8 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
                  <ReceiptText className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-bold text-slate-900 mt-3 tabular-nums">
                {totalTransactions}
              </p>
              <p className="text-xs text-slate-500 mt-1.5">Agregat seluruh akun (tanpa nominal)</p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Kategori &amp; Tips
                </span>
                <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                  <Tags className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-bold text-slate-900 mt-3 tabular-nums">
                {categories.filter((c) => !c.is_archived).length} /{' '}
                {tips.filter((t) => t.is_active).length}
              </p>
              <p className="text-xs text-slate-500 mt-1.5">Kategori aktif &bull; Tips hemat aktif</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 flex flex-col justify-between">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Aktivitas Web 14 Hari Terakhir
                  </h2>
                  <p className="text-xs text-slate-500">
                    Jumlah transaksi masuk &amp; pendaftar baru harian (data agregat)
                  </p>
                </div>
                <div className="flex items-center gap-4 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
                    <span className="w-2.5 h-2.5 rounded-sm bg-indigo-500 inline-block" />
                    Transaksi Baru
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
                    <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" />
                    Akun Baru
                  </span>
                </div>
              </div>

              {activityStats.length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-500">
                  Data statistik belum tersedia (jalankan SQL patch 0003 untuk melihat grafik).
                </div>
              ) : (
                <div className="w-full overflow-x-auto">
                  <svg viewBox="0 0 640 210" className="w-full min-w-[440px] h-auto">
                    {[0, 0.5, 1].map((r) => {
                      const y = 16 + 152 * (1 - r)
                      return (
                        <g key={r}>
                          <line
                            x1={34}
                            y1={y}
                            x2={628}
                            y2={y}
                            stroke="#e2e8f0"
                            strokeDasharray={r === 0 ? undefined : '3 3'}
                          />
                          <text x={28} y={y + 4} textAnchor="end" fontSize="10" fill="#64748b">
                            {Math.round(maxActivity * r)}
                          </text>
                        </g>
                      )
                    })}

                    {activityStats.map((pt, idx) => {
                      const slot = (628 - 34) / activityStats.length
                      const cx = 34 + slot * idx + slot / 2
                      const txH = (pt.tx_count / maxActivity) * 152
                      const usrH = (pt.new_users / maxActivity) * 152
                      const barW = 9
                      return (
                        <g key={pt.day}>
                          <rect
                            x={cx - barW - 1}
                            y={16 + 152 - txH}
                            width={barW}
                            height={Math.max(txH, pt.tx_count > 0 ? 3 : 0)}
                            rx={3}
                            fill="#6366f1"
                          />
                          <rect
                            x={cx + 1}
                            y={16 + 152 - usrH}
                            width={barW}
                            height={Math.max(usrH, pt.new_users > 0 ? 3 : 0)}
                            rx={3}
                            fill="#10b981"
                          />
                          <text x={cx} y={192} textAnchor="middle" fontSize="9" fill="#64748b">
                            {pt.day.slice(5)}
                          </text>
                        </g>
                      )
                    })}
                  </svg>
                </div>
              )}
            </div>

            <div className="lg:col-span-4 space-y-6">
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 space-y-4">
                <h2 className="text-base font-bold text-slate-900">Distribusi Peran Akun</h2>
                {[
                  { label: 'Pengguna', count: roleCounts.user, color: 'bg-emerald-500' },
                  { label: 'Orang Tua', count: roleCounts.parent, color: 'bg-sky-500' },
                  { label: 'Admin Web', count: roleCounts.admin, color: 'bg-indigo-500' },
                ].map((item) => {
                  const pct = Math.round((item.count / roleCounts.activeNonArchived) * 100)
                  return (
                    <div key={item.label} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-semibold text-slate-700">{item.label}</span>
                        <span className="tabular-nums text-slate-600">
                          {item.count} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${item.color}`}
                          style={{ width: `${Math.max(pct, item.count > 0 ? 4 : 0)}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>

              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900">Aktivitas Admin Terbaru</h3>
                  <Link
                    href="/admin?tab=audit"
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                  >
                    Semua &rarr;
                  </Link>
                </div>
                {auditLogs.length === 0 ? (
                  <p className="text-xs text-slate-500">Belum ada aktivitas tercatat.</p>
                ) : (
                  <div className="space-y-2.5">
                    {auditLogs.slice(0, 4).map((log) => (
                      <div key={log.id} className="text-xs border-b border-slate-100 pb-2 last:border-none last:pb-0">
                        <p className="font-semibold text-slate-800 truncate">{log.action}</p>
                        <p className="text-slate-500 truncate">
                          {log.target_label || log.actor_email}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: USERS & ROLES */}
      {activeTab === 'users' && (
        <div className="space-y-4">
          {userMsg && (
            <div
              className={`flex items-start gap-2 rounded-xl border p-3.5 text-xs sm:text-sm ${
                userMsg.type === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-rose-200 bg-rose-50 text-rose-700'
              }`}
            >
              {userMsg.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{userMsg.text}</span>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Cari nama atau email..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value as 'all' | UserRole)}
                className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="all">Semua Peran</option>
                <option value="user">Pengguna</option>
                <option value="parent">Orang Tua</option>
                <option value="admin">Admin Web</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(
                    e.target.value as 'not_archived' | 'all' | 'active' | 'inactive' | 'archived'
                  )
                }
                className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="not_archived">Aktif &amp; Nonaktif</option>
                <option value="active">Aktif Saja</option>
                <option value="inactive">Nonaktif Saja</option>
                <option value="archived">Diarsipkan</option>
                <option value="all">Semua Status</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => {
                setCreateErr(null)
                setCreateOpen(true)
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 transition-colors shrink-0 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>Tambah Anggota</span>
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900">
                Manajemen Anggota ({filteredAccounts.length})
              </h2>
              <p className="text-xs text-slate-500">
                Tambah anggota baru, ubah nama dan peran, aktifkan/nonaktifkan, atau hapus anggota.
              </p>
            </div>

            {filteredAccounts.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                Tidak ada anggota yang sesuai dengan filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
                      <th className="py-3 px-6">Nama &amp; Email</th>
                      <th className="py-3 px-4">Peran</th>
                      <th className="py-3 px-4 text-right">Total Transaksi</th>
                      <th className="py-3 px-4">Terdaftar</th>
                      <th className="py-3 px-4">Aktivitas Terakhir</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-6 text-right">Aksi CRUD</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredAccounts.map((acc) => {
                      const isSelf = acc.id === currentAdminId
                      const busy = busyUserId === acc.id

                      return (
                        <tr key={acc.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3.5 px-6">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-700 font-bold text-xs flex items-center justify-center shrink-0">
                                {acc.full_name.trim().charAt(0).toUpperCase() || 'U'}
                              </div>
                              <div className="min-w-0">
                                <p className="font-semibold text-slate-900 truncate">{acc.full_name}</p>
                                <p className="text-xs text-slate-500 truncate">{acc.email}</p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            {isSelf ? (
                              <span className="inline-flex rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                                Admin Web
                              </span>
                            ) : (
                              <select
                                aria-label={`Ubah peran ${acc.email}`}
                                value={acc.role}
                                disabled={busy}
                                onChange={(e) => handleRoleChange(acc, e.target.value as UserRole)}
                                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 focus:border-indigo-500 focus:outline-none"
                              >
                                <option value="user">Pengguna</option>
                                <option value="parent">Orang Tua</option>
                                <option value="admin">Admin Web</option>
                              </select>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right font-semibold tabular-nums text-slate-800">
                            {acc.total_transactions}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-slate-500 whitespace-nowrap">
                            {formatDateId(acc.created_at)}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-slate-500 whitespace-nowrap">
                            {formatDateTimeId(acc.last_active_at)}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            {acc.is_archived ? (
                              <span className="inline-flex rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                                Diarsipkan
                              </span>
                            ) : acc.is_active ? (
                              <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                                Aktif
                              </span>
                            ) : (
                              <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                                Nonaktif
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-6 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => openEditModal(acc)}
                                title="Ubah data anggota"
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                <span>Ubah</span>
                              </button>

                              {!isSelf && (
                                <>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() =>
                                      handleToggleAccount(acc, !acc.is_active, acc.is_archived)
                                    }
                                    title={acc.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                                      acc.is_active
                                        ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                                        : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                    }`}
                                  >
                                    {acc.is_active ? (
                                      <UserX className="w-3.5 h-3.5" />
                                    ) : (
                                      <UserCheck className="w-3.5 h-3.5" />
                                    )}
                                  </button>

                                  {acc.is_archived ? (
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => handleToggleAccount(acc, true, false)}
                                      title="Pulihkan anggota"
                                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                                    >
                                      <RotateCcw className="w-3.5 h-3.5" />
                                      <span>Pulihkan</span>
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => {
                                        setDeleteErr(null)
                                        setDeleteMember(acc)
                                      }}
                                      title="Hapus anggota"
                                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                      <span>Hapus</span>
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: CONTENT (CATEGORIES & SAVING TIPS) */}
      {activeTab === 'content' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 lg:sticky lg:top-6">
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <Tags className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-slate-900">Tambah Kategori</h2>
                    <p className="text-xs text-slate-500">Berlaku untuk seluruh pengguna web</p>
                  </div>
                </div>

                {catMsg && (
                  <div
                    className={`flex items-start gap-2 rounded-xl border p-3 text-xs ${
                      catMsg.type === 'ok'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : 'border-rose-200 bg-rose-50 text-rose-700'
                    }`}
                  >
                    {catMsg.type === 'ok' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    )}
                    <span>{catMsg.text}</span>
                  </div>
                )}

                <form onSubmit={handleAddCategory} className="space-y-4">
                  <div>
                    <label htmlFor="catName" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Nama Kategori
                    </label>
                    <input
                      id="catName"
                      type="text"
                      required
                      value={catName}
                      onChange={(e) => setCatName(e.target.value)}
                      placeholder="Contoh: Investasi / Buku"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="catType" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Jenis
                    </label>
                    <select
                      id="catType"
                      value={catType}
                      onChange={(e) => setCatType(e.target.value as TransactionType)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900"
                    >
                      <option value="expense">Pengeluaran</option>
                      <option value="income">Pemasukan</option>
                    </select>
                  </div>

                  <button
                    type="submit"
                    disabled={addingCat}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
                  >
                    {addingCat ? <Loader2 className="w-4 h-4 animate-spin" /> : <PlusCircle className="w-4 h-4" />}
                    <span>Tambah Kategori</span>
                  </button>
                </form>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100">
                  <h3 className="text-base font-bold text-slate-900">
                    Daftar Kategori ({categories.length})
                  </h3>
                </div>
                <div className="divide-y divide-slate-100 max-h-[380px] overflow-y-auto">
                  {categories.map((cat) => (
                    <div key={cat.id} className="px-6 py-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            cat.type === 'income'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {cat.type === 'income' ? 'Pemasukan' : 'Pengeluaran'}
                        </span>
                        <span
                          className={`text-sm font-medium truncate ${
                            cat.is_archived ? 'line-through text-slate-400' : 'text-slate-800'
                          }`}
                        >
                          {cat.name}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleToggleCategoryArchive(cat)}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                          cat.is_archived
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border-slate-200 text-slate-600 hover:text-rose-600 hover:border-rose-200'
                        }`}
                      >
                        {cat.is_archived ? (
                          <>
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Pulihkan</span>
                          </>
                        ) : (
                          <>
                            <Archive className="w-3.5 h-3.5" />
                            <span>Arsipkan</span>
                          </>
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 lg:sticky lg:top-6">
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-slate-900">Tambah Tips Hemat Global</h2>
                    <p className="text-xs text-slate-500">Tampil di Dashboard seluruh Pengguna</p>
                  </div>
                </div>

                {tipMsg && (
                  <div
                    className={`flex items-start gap-2 rounded-xl border p-3 text-xs ${
                      tipMsg.type === 'ok'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : 'border-rose-200 bg-rose-50 text-rose-700'
                    }`}
                  >
                    {tipMsg.type === 'ok' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    )}
                    <span>{tipMsg.text}</span>
                  </div>
                )}

                <form onSubmit={handleAddTip} className="space-y-4">
                  <div>
                    <label htmlFor="tipTitle" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Judul Tips
                    </label>
                    <input
                      id="tipTitle"
                      type="text"
                      required
                      value={tipTitle}
                      onChange={(e) => setTipTitle(e.target.value)}
                      placeholder="Contoh: Bawa botol minum sendiri"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="tipBody" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Penjelasan Singkat
                    </label>
                    <textarea
                      id="tipBody"
                      rows={2}
                      required
                      value={tipBody}
                      onChange={(e) => setTipBody(e.target.value)}
                      placeholder="Menghemat Rp10.000/hari sama dengan Rp300.000/bulan..."
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="tipTone" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Warna Kartu
                    </label>
                    <select
                      id="tipTone"
                      value={tipTone}
                      onChange={(e) => setTipTone(e.target.value as TipTone)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900"
                    >
                      <option value="emerald">Hijau (Hemat)</option>
                      <option value="sky">Biru (Info)</option>
                      <option value="amber">Kuning (Pengingat)</option>
                    </select>
                  </div>

                  <button
                    type="submit"
                    disabled={addingTip}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
                  >
                    {addingTip ? <Loader2 className="w-4 h-4 animate-spin" /> : <PlusCircle className="w-4 h-4" />}
                    <span>Publikasikan Tips</span>
                  </button>
                </form>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100">
                  <h3 className="text-base font-bold text-slate-900">
                    Daftar Tips Hemat Global ({tips.length})
                  </h3>
                </div>
                {tips.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-500">
                    Belum ada tips kustom.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 max-h-[380px] overflow-y-auto">
                    {tips.map((tip) => (
                      <div key={tip.id} className="px-6 py-4 flex items-start justify-between gap-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <p
                              className={`text-sm font-bold ${
                                tip.is_active ? 'text-slate-900' : 'text-slate-400 line-through'
                              }`}
                            >
                              {tip.title}
                            </p>
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                              {tip.is_active ? 'Tampil' : 'Disembunyikan'}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600">{tip.body}</p>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleToggleTip(tip)}
                          className="shrink-0 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                        >
                          {tip.is_active ? 'Sembunyikan' : 'Tampilkan'}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: AUDIT LOGS */}
      {activeTab === 'audit' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900">
              Log Aktivitas Manajemen Web ({auditLogs.length})
            </h2>
            <p className="text-xs text-slate-500">
              Catatan perubahan peran, status akun, kategori, dan tips hemat oleh Admin.
            </p>
          </div>
          {auditLogs.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Belum ada catatan aktivitas admin.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm hover:bg-slate-50/70 transition-colors"
                >
                  <div>
                    <p className="font-semibold text-slate-900">
                      {log.action}{' '}
                      {log.target_label && (
                        <span className="font-normal text-slate-600">&mdash; {log.target_label}</span>
                      )}
                    </p>
                    <p className="text-xs text-slate-500">Oleh: {log.actor_email}</p>
                  </div>
                  <span className="text-xs text-slate-400 whitespace-nowrap">
                    {formatDateTimeId(log.created_at)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* MODAL CREATE MEMBER */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 shadow-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Tambah Anggota Baru</h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {createErr && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                {createErr}
              </div>
            )}

            <form onSubmit={handleCreateMember} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                  placeholder="Contoh: Kisa Pratama"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="anggota@email.com"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Kata Sandi Awal
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Peran Anggota
                </label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as UserRole)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                >
                  <option value="user">Pengguna</option>
                  <option value="parent">Orang Tua</option>
                  <option value="admin">Admin Web</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={creatingMember}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
                >
                  {creatingMember && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Simpan Anggota</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL EDIT MEMBER */}
      {editMember && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 shadow-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Ubah Data Anggota</h3>
              <button
                type="button"
                onClick={() => setEditMember(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {editErr && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                {editErr}
              </div>
            )}

            <form onSubmit={handleSaveEditMember} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  value={editMember.email}
                  disabled
                  className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2 text-sm text-slate-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Peran</label>
                <select
                  value={editRole}
                  disabled={editMember.id === currentAdminId}
                  onChange={(e) => setEditRole(e.target.value as UserRole)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm disabled:bg-slate-100 disabled:text-slate-500"
                >
                  <option value="user">Pengguna</option>
                  <option value="parent">Orang Tua</option>
                  <option value="admin">Admin Web</option>
                </select>
              </div>

              {editMember.id !== currentAdminId && (
                <label className="flex items-center gap-2.5 text-sm text-slate-700 pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editIsActive}
                    onChange={(e) => setEditIsActive(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                  />
                  <span>Akun Aktif (dapat login ke SmartMoney)</span>
                </label>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditMember(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
                >
                  {savingEdit && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Simpan Perubahan</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DELETE MEMBER */}
      {deleteMember && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 shadow-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Hapus Anggota?</h3>
              <button
                type="button"
                onClick={() => setDeleteMember(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-slate-600">
              Pilih cara penghapusan untuk akun{' '}
              <strong className="text-slate-900">{deleteMember.full_name}</strong> (
              {deleteMember.email}):
            </p>

            {deleteErr && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                {deleteErr}
              </div>
            )}

            <div className="space-y-2.5">
              <button
                type="button"
                disabled={deletingMode !== null}
                onClick={() => handleDeleteMember(false)}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-60 cursor-pointer"
              >
                {deletingMode === 'archive' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Archive className="w-4 h-4" />
                )}
                <span>Arsipkan &amp; Nonaktifkan (Disarankan)</span>
              </button>

              <button
                type="button"
                disabled={deletingMode !== null}
                onClick={() => handleDeleteMember(true)}
                className="w-full flex items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-60 cursor-pointer"
              >
                {deletingMode === 'permanent' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Trash2 className="w-4 h-4" />
                )}
                <span>Hapus Permanen dari Supabase Auth</span>
              </button>

              <button
                type="button"
                disabled={deletingMode !== null}
                onClick={() => setDeleteMember(null)}
                className="w-full rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
