'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Target,
  PlusCircle,
  AlertTriangle,
  Archive,
  CheckCircle2,
  Loader2,
  AlertCircle,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import type { BudgetRow, CategoryRow, TransactionRow } from '@/lib/database.types'
import { computeBudgetProgress } from '@/lib/finance'
import {
  formatMonthLabel,
  formatRupiah,
  parseIntegerRupiah,
} from '@/lib/format'

export default function BudgetManager({
  userId,
  categories,
  initialBudgets,
  transactions,
  initialMonth,
}: {
  userId: string
  categories: CategoryRow[]
  initialBudgets: BudgetRow[]
  transactions: TransactionRow[]
  initialMonth: string
}) {
  const router = useRouter()
  const expenseCategories = categories.filter((c) => c.type === 'expense' && !c.is_archived)

  const [budgets, setBudgets] = useState<BudgetRow[]>(initialBudgets)
  const [month, setMonth] = useState(initialMonth)
  const [categoryName, setCategoryName] = useState('Semua pengeluaran')
  const [limitRaw, setLimitRaw] = useState('')
  const [saving, setSaving] = useState(false)
  const [archivingId, setArchivingId] = useState<number | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const progressList = computeBudgetProgress(budgets, transactions)

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setErrorMsg(null)
    setSuccessMsg(null)

    const limitAmount = parseIntegerRupiah(limitRaw)
    if (limitAmount <= 0) {
      setErrorMsg('Batas anggaran harus lebih dari Rp0.')
      return
    }

    setSaving(true)
    const supabase = createClient()

    const existing = budgets.find(
      (b) =>
        !b.is_archived &&
        b.month === month &&
        b.category_name.toLowerCase() === categoryName.toLowerCase()
    )

    if (existing) {
      const { data, error } = await supabase
        .from('budgets')
        .update({ limit_amount: limitAmount })
        .eq('id', existing.id)
        .select('*')
        .single()

      if (error || !data) {
        setErrorMsg(error?.message ?? 'Gagal memperbarui anggaran.')
        setSaving(false)
        return
      }
      setBudgets(budgets.map((b) => (b.id === existing.id ? (data as BudgetRow) : b)))
      setSuccessMsg(`Batas anggaran "${categoryName}" bulan ${formatMonthLabel(month)} diperbarui.`)
    } else {
      const { data, error } = await supabase
        .from('budgets')
        .insert({
          user_id: userId,
          month,
          category_name: categoryName,
          limit_amount: limitAmount,
        })
        .select('*')
        .single()

      if (error || !data) {
        setErrorMsg(error?.message ?? 'Gagal menyimpan anggaran.')
        setSaving(false)
        return
      }
      setBudgets([data as BudgetRow, ...budgets])
      setSuccessMsg(`Anggaran "${categoryName}" untuk ${formatMonthLabel(month)} berhasil dibuat.`)
    }

    setLimitRaw('')
    setSaving(false)
    router.refresh()
  }

  async function handleArchive(budgetId: number) {
    setArchivingId(budgetId)
    const supabase = createClient()
    const { error } = await supabase
      .from('budgets')
      .update({ is_archived: true })
      .eq('id', budgetId)

    if (!error) {
      setBudgets(budgets.filter((b) => b.id !== budgetId))
      router.refresh()
    }
    setArchivingId(null)
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-5 lg:sticky lg:top-6">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Target className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Atur Batas Anggaran</h2>
              <p className="text-xs text-slate-500">
                Peringatan otomatis muncul di 80% dan 100% pemakaian
              </p>
            </div>
          </div>

          {errorMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label htmlFor="budgetMonth" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Bulan
              </label>
              <input
                id="budgetMonth"
                type="month"
                required
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <div>
              <label htmlFor="budgetCategory" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Kategori Pengeluaran
              </label>
              <select
                id="budgetCategory"
                value={categoryName}
                onChange={(e) => setCategoryName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              >
                <option value="Semua pengeluaran">Semua pengeluaran</option>
                {expenseCategories.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="budgetLimit" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Batas Maksimal (Rp)
              </label>
              <input
                id="budgetLimit"
                type="text"
                inputMode="numeric"
                required
                value={limitRaw}
                onChange={(e) => {
                  const num = parseIntegerRupiah(e.target.value)
                  setLimitRaw(num > 0 ? num.toLocaleString('id-ID') : '')
                }}
                placeholder="Contoh: 300.000"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-semibold tabular-nums text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors disabled:opacity-60 cursor-pointer"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <PlusCircle className="w-4 h-4" />
                  <span>Simpan Anggaran</span>
                </>
              )}
            </button>
          </form>
        </div>
      </div>

      <div className="lg:col-span-7 space-y-4">
        {progressList.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
            Belum ada anggaran bulanan. Buat batas anggaran pertama Anda di panel kiri.
          </div>
        ) : (
          progressList.map(({ budget, spent, percent, status }) => {
            const barColor =
              status === 'exceeded'
                ? 'bg-rose-500'
                : status === 'warning'
                  ? 'bg-amber-500'
                  : 'bg-emerald-500'
            const remaining = budget.limit_amount - spent

            return (
              <div
                key={budget.id}
                className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-3.5"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-slate-900">{budget.category_name}</h3>
                      <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                        {formatMonthLabel(budget.month)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1 tabular-nums">
                      Terpakai <strong>{formatRupiah(spent)}</strong> dari{' '}
                      <strong>{formatRupiah(budget.limit_amount)}</strong>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleArchive(budget.id)}
                    disabled={archivingId === budget.id}
                    title="Arsipkan anggaran"
                    className="rounded-lg border border-slate-200 p-2 text-slate-400 hover:text-rose-600 hover:border-rose-200 transition-colors cursor-pointer"
                  >
                    <Archive className="w-4 h-4" />
                  </button>
                </div>

                <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${barColor}`}
                    style={{ width: `${Math.min(percent, 100)}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span
                    className={`font-semibold tabular-nums ${
                      status === 'exceeded'
                        ? 'text-rose-600'
                        : status === 'warning'
                          ? 'text-amber-600'
                          : 'text-emerald-600'
                    }`}
                  >
                    {percent}% terpakai
                  </span>
                  <span className="text-slate-600 tabular-nums">
                    {remaining >= 0
                      ? `Sisa ${formatRupiah(remaining)}`
                      : `Melebihi ${formatRupiah(Math.abs(remaining))}`}
                  </span>
                </div>

                {status !== 'safe' && (
                  <div
                    className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium ${
                      status === 'exceeded'
                        ? 'bg-rose-50 text-rose-700 border border-rose-200'
                        : 'bg-amber-50 text-amber-800 border border-amber-200'
                    }`}
                  >
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>
                      {status === 'exceeded'
                        ? 'Anggaran sudah mencapai atau melewati 100% batas!'
                        : 'Pengeluaran sudah melewati 80% batas anggaran.'}
                    </span>
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
