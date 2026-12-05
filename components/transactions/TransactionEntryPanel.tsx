'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  PlusCircle,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  AlertCircle,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import type {
  BudgetRow,
  CategoryRow,
  TransactionRow,
  TransactionType,
} from '@/lib/database.types'
import { formatDateId, formatRupiah, parseIntegerRupiah } from '@/lib/format'

export default function TransactionEntryPanel({
  userId,
  type,
  categories,
  initialTransactions,
  budgets,
  initialDate,
}: {
  userId: string
  type: TransactionType
  categories: CategoryRow[]
  initialTransactions: TransactionRow[]
  budgets: BudgetRow[]
  initialDate: string
}) {
  const router = useRouter()
  const filteredCategories = categories.filter((c) => c.type === type && !c.is_archived)

  const [transactions, setTransactions] = useState<TransactionRow[]>(initialTransactions)
  const [txDate, setTxDate] = useState(initialDate)
  const [amountRaw, setAmountRaw] = useState('')
  const [categoryId, setCategoryId] = useState<string>(
    filteredCategories[0] ? String(filteredCategories[0].id) : ''
  )
  const [note, setNote] = useState('')

  const [saving, setSaving] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [budgetAlert, setBudgetAlert] = useState<{
    level: 'warning' | 'exceeded'
    message: string
  } | null>(null)

  const isIncome = type === 'income'
  const label = isIncome ? 'Pemasukan' : 'Pengeluaran'

  const parsedAmount = parseIntegerRupiah(amountRaw)
  const visibleRows = transactions.filter((t) => t.type === type && !t.is_archived)
  const totalAmount = visibleRows.reduce((sum, t) => sum + t.amount, 0)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setErrorMsg(null)
    setSuccessMsg(null)
    setBudgetAlert(null)

    if (parsedAmount <= 0) {
      setErrorMsg('Nominal harus bilangan bulat Rupiah lebih dari Rp0.')
      return
    }

    const chosenCategory = filteredCategories.find((c) => String(c.id) === categoryId)
    const categoryName = chosenCategory?.name ?? 'Lainnya'

    setSaving(true)
    const supabase = createClient()

    const { data, error } = await supabase
      .from('transactions')
      .insert({
        user_id: userId,
        tx_date: txDate,
        type,
        amount: parsedAmount,
        category_id: chosenCategory ? chosenCategory.id : null,
        category_name: categoryName,
        note: note.trim(),
      })
      .select('*')
      .single()

    if (error || !data) {
      setErrorMsg(error?.message ?? 'Data belum tersimpan. Coba lagi.')
      setSaving(false)
      return
    }

    const updatedList = [data as TransactionRow, ...transactions]
    setTransactions(updatedList)
    setAmountRaw('')
    setNote('')
    setSuccessMsg(`${label} sebesar ${formatRupiah(parsedAmount)} berhasil dicatat.`)

    // Check budget thresholds when logging an expense
    if (type === 'expense') {
      const monthKey = txDate.slice(0, 7)
      const matchingBudgets = budgets.filter(
        (b) =>
          !b.is_archived &&
          b.month === monthKey &&
          (b.category_name.toLowerCase() === 'semua pengeluaran' ||
            b.category_name.toLowerCase() === categoryName.toLowerCase())
      )

      for (const b of matchingBudgets) {
        const isAll = b.category_name.toLowerCase() === 'semua pengeluaran'
        const spent = updatedList
          .filter(
            (tx) =>
              !tx.is_archived &&
              tx.type === 'expense' &&
              tx.tx_date.slice(0, 7) === monthKey &&
              (isAll || tx.category_name.toLowerCase() === b.category_name.toLowerCase())
          )
          .reduce((acc, tx) => acc + tx.amount, 0)

        const pct = Math.round((spent / b.limit_amount) * 100)
        if (pct >= 100) {
          setBudgetAlert({
            level: 'exceeded',
            message: `Peringatan Anggaran: Pengeluaran "${b.category_name}" bulan ${monthKey} sudah mencapai ${pct}% (${formatRupiah(spent)} / ${formatRupiah(b.limit_amount)})!`,
          })
          break
        } else if (pct >= 80) {
          setBudgetAlert({
            level: 'warning',
            message: `Perhatian Anggaran: Pengeluaran "${b.category_name}" bulan ${monthKey} telah terpakai ${pct}% (${formatRupiah(spent)} / ${formatRupiah(b.limit_amount)}).`,
          })
        }
      }
    }

    setSaving(false)
    router.refresh()
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Form card */}
      <div className="lg:col-span-5 lg:sticky lg:top-6">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 space-y-5">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                isIncome ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'
              }`}
            >
              {isIncome ? <TrendingUp className="w-5 h-5" /> : <TrendingDown className="w-5 h-5" />}
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Catat {label}</h2>
              <p className="text-xs text-slate-500">Nominal bilangan bulat Rupiah</p>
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

          {budgetAlert && (
            <div
              className={`flex items-start gap-2 rounded-xl border p-3 text-xs font-medium ${
                budgetAlert.level === 'exceeded'
                  ? 'border-rose-300 bg-rose-50 text-rose-800'
                  : 'border-amber-300 bg-amber-50 text-amber-800'
              }`}
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{budgetAlert.message}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="txDate" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Tanggal
              </label>
              <input
                id="txDate"
                type="date"
                required
                value={txDate}
                onChange={(e) => setTxDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <div>
              <label htmlFor="txAmount" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Nominal (Rp)
              </label>
              <input
                id="txAmount"
                type="text"
                inputMode="numeric"
                required
                value={amountRaw}
                onChange={(e) => {
                  const num = parseIntegerRupiah(e.target.value)
                  setAmountRaw(num > 0 ? num.toLocaleString('id-ID') : '')
                }}
                placeholder="Contoh: 50.000"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-semibold tabular-nums text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="txCategory"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Kategori
              </label>
              <select
                id="txCategory"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              >
                {filteredCategories.length === 0 ? (
                  <option value="">Lainnya</option>
                ) : (
                  filteredCategories.map((cat) => (
                    <option key={cat.id} value={String(cat.id)}>
                      {cat.name}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label htmlFor="txNote" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Keterangan
              </label>
              <textarea
                id="txNote"
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={
                  isIncome
                    ? 'Contoh: Uang saku mingguan'
                    : 'Contoh: Beli makan siang atau alat tulis'
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className={`w-full flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition-colors disabled:opacity-60 cursor-pointer ${
                isIncome
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-rose-600 hover:bg-rose-700'
              }`}
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <PlusCircle className="w-4 h-4" />
                  <span>Simpan {label}</span>
                </>
              )}
            </button>
          </form>
        </div>
      </div>

      {/* Recent list */}
      <div className="lg:col-span-7">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Daftar {label}</h3>
              <p className="text-xs text-slate-500">{visibleRows.length} transaksi tercatat</p>
            </div>
            <div className="text-right">
              <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                Total {label}
              </p>
              <p
                className={`text-base font-bold tabular-nums ${
                  isIncome ? 'text-emerald-600' : 'text-rose-600'
                }`}
              >
                {formatRupiah(totalAmount)}
              </p>
            </div>
          </div>

          {visibleRows.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Belum ada catatan {label.toLowerCase()}. Mulai isi formulir di samping.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[520px] overflow-y-auto">
              {visibleRows.slice(0, 30).map((tx) => (
                <div
                  key={tx.id}
                  className="px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                        {tx.category_name}
                      </span>
                      <span className="text-xs text-slate-400">{formatDateId(tx.tx_date)}</span>
                    </div>
                    <p className="text-sm text-slate-800 truncate mt-1">
                      {tx.note || 'Tanpa keterangan'}
                    </p>
                  </div>
                  <div
                    className={`text-sm font-bold tabular-nums shrink-0 ${
                      isIncome ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    {isIncome ? '+' : '-'}
                    {formatRupiah(tx.amount)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
