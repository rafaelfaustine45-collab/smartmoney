'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Search, Pencil, Trash2, X, Loader2, Filter } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import type { CategoryRow, TransactionRow, TransactionType } from '@/lib/database.types'
import { formatDateId, formatRupiah, parseIntegerRupiah } from '@/lib/format'

export default function TransactionHistoryManager({
  categories,
  initialTransactions,
  readOnly = false,
}: {
  categories: CategoryRow[]
  initialTransactions: TransactionRow[]
  readOnly?: boolean
}) {
  const router = useRouter()

  const [transactions, setTransactions] = useState<TransactionRow[]>(initialTransactions)
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  const [editingTx, setEditingTx] = useState<TransactionRow | null>(null)
  const [editDate, setEditDate] = useState('')
  const [editType, setEditType] = useState<TransactionType>('expense')
  const [editCategoryName, setEditCategoryName] = useState('')
  const [editAmountRaw, setEditAmountRaw] = useState('')
  const [editNote, setEditNote] = useState('')
  const [savingEdit, setSavingEdit] = useState(false)

  const [confirmArchiveTx, setConfirmArchiveTx] = useState<TransactionRow | null>(null)
  const [archiving, setArchiving] = useState(false)

  const allCategoryNames = useMemo(() => {
    const set = new Set<string>()
    for (const c of categories) set.add(c.name)
    for (const tx of transactions) set.add(tx.category_name)
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'))
  }, [categories, transactions])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return transactions.filter((tx) => {
      if (tx.is_archived) return false
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false
      if (categoryFilter !== 'all' && tx.category_name !== categoryFilter) return false
      if (dateFrom && tx.tx_date < dateFrom) return false
      if (dateTo && tx.tx_date > dateTo) return false
      if (q) {
        const hay = `${tx.category_name} ${tx.note} ${tx.amount}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [transactions, typeFilter, categoryFilter, dateFrom, dateTo, search])

  function openEdit(tx: TransactionRow) {
    setEditingTx(tx)
    setEditDate(tx.tx_date)
    setEditType(tx.type)
    setEditCategoryName(tx.category_name)
    setEditAmountRaw(tx.amount.toLocaleString('id-ID'))
    setEditNote(tx.note)
  }

  async function handleSaveEdit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!editingTx) return
    const parsedAmount = parseIntegerRupiah(editAmountRaw)
    if (parsedAmount <= 0) return

    setSavingEdit(true)
    const supabase = createClient()
    const matchedCat = categories.find(
      (c) => c.type === editType && c.name === editCategoryName
    )

    const { data, error } = await supabase
      .from('transactions')
      .update({
        tx_date: editDate,
        type: editType,
        amount: parsedAmount,
        category_id: matchedCat?.id ?? null,
        category_name: editCategoryName,
        note: editNote.trim(),
      })
      .eq('id', editingTx.id)
      .select('*')
      .single()

    if (!error && data) {
      setTransactions(transactions.map((t) => (t.id === editingTx.id ? (data as TransactionRow) : t)))
      setEditingTx(null)
      router.refresh()
    }
    setSavingEdit(false)
  }

  async function handleArchiveConfirm() {
    if (!confirmArchiveTx) return
    setArchiving(true)
    const supabase = createClient()
    const { error } = await supabase
      .from('transactions')
      .update({ is_archived: true })
      .eq('id', confirmArchiveTx.id)

    if (!error) {
      setTransactions(transactions.filter((t) => t.id !== confirmArchiveTx.id))
      setConfirmArchiveTx(null)
      router.refresh()
    }
    setArchiving(false)
  }

  return (
    <div className="space-y-5">
      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
            <Filter className="w-3.5 h-3.5" />
            <span>Cari &amp; Filter Transaksi</span>
          </div>
          {(search || typeFilter !== 'all' || categoryFilter !== 'all' || dateFrom || dateTo) && (
            <button
              type="button"
              onClick={() => {
                setSearch('')
                setTypeFilter('all')
                setCategoryFilter('all')
                setDateFrom('')
                setDateTo('')
              }}
              className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 cursor-pointer"
            >
              Reset Filter
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
          <div className="relative sm:col-span-2 lg:col-span-4">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari keterangan, kategori, nominal..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <select
            aria-label="Filter jenis transaksi"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'all' | TransactionType)}
            className="lg:col-span-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          >
            <option value="all">Semua Jenis</option>
            <option value="income">Pemasukan</option>
            <option value="expense">Pengeluaran</option>
          </select>

          <select
            aria-label="Filter kategori"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="lg:col-span-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          >
            <option value="all">Semua Kategori</option>
            {allCategoryNames.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>

          <input
            type="date"
            aria-label="Dari tanggal"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="lg:col-span-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-xs sm:text-sm text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          />
          <input
            type="date"
            aria-label="Sampai tanggal"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="lg:col-span-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-xs sm:text-sm text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">
            Riwayat Transaksi ({filtered.length})
          </h2>
          {(search || typeFilter !== 'all' || categoryFilter !== 'all' || dateFrom || dateTo) && (
            <button
              type="button"
              onClick={() => {
                setSearch('')
                setTypeFilter('all')
                setCategoryFilter('all')
                setDateFrom('')
                setDateTo('')
              }}
              className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 cursor-pointer"
            >
              Reset Filter
            </button>
          )}
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Tidak ada transaksi yang sesuai filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-3 px-5">Tanggal</th>
                  <th className="py-3 px-4">Jenis</th>
                  <th className="py-3 px-4">Kategori</th>
                  <th className="py-3 px-4">Keterangan</th>
                  <th className="py-3 px-4 text-right">Nominal</th>
                  {!readOnly && <th className="py-3 px-5 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/60">
                    <td className="py-3.5 px-5 text-slate-600 whitespace-nowrap">
                      {formatDateId(tx.tx_date)}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          tx.type === 'income'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {tx.type === 'income' ? 'Pemasukan' : 'Pengeluaran'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-medium text-slate-800 whitespace-nowrap">
                      {tx.category_name}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 max-w-xs truncate">
                      {tx.note || '-'}
                    </td>
                    <td
                      className={`py-3.5 px-4 text-right font-bold tabular-nums whitespace-nowrap ${
                        tx.type === 'income' ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatRupiah(tx.amount)}
                    </td>
                    {!readOnly && (
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(tx)}
                            title="Ubah"
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmArchiveTx(tx)}
                            title="Hapus (Arsipkan)"
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:text-rose-600 hover:border-rose-200 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Edit Modal */}
      {editingTx && !readOnly && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 shadow-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Ubah Transaksi</h3>
              <button
                type="button"
                onClick={() => setEditingTx(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Tanggal</label>
                  <input
                    type="date"
                    required
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Jenis</label>
                  <select
                    value={editType}
                    onChange={(e) => {
                      const nextType = e.target.value as TransactionType
                      setEditType(nextType)
                      const firstCat = categories.find((c) => c.type === nextType)
                      if (firstCat) setEditCategoryName(firstCat.name)
                    }}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  >
                    <option value="income">Pemasukan</option>
                    <option value="expense">Pengeluaran</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Kategori</label>
                <select
                  value={editCategoryName}
                  onChange={(e) => setEditCategoryName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                >
                  {categories
                    .filter((c) => c.type === editType)
                    .map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nominal (Rp)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  value={editAmountRaw}
                  onChange={(e) => {
                    const num = parseIntegerRupiah(e.target.value)
                    setEditAmountRaw(num > 0 ? num.toLocaleString('id-ID') : '')
                  }}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Keterangan</label>
                <input
                  type="text"
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingTx(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
                >
                  {savingEdit && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Simpan Perubahan</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Archive Confirmation Modal */}
      {confirmArchiveTx && !readOnly && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="max-w-sm w-full bg-white rounded-3xl border border-slate-200 shadow-xl p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-900">Arsipkan Transaksi?</h3>
            <p className="text-sm text-slate-600">
              Transaksi <strong>{confirmArchiveTx.category_name}</strong> sebesar{' '}
              <strong>{formatRupiah(confirmArchiveTx.amount)}</strong> pada{' '}
              {formatDateId(confirmArchiveTx.tx_date)} akan diarsipkan (tidak muncul di laporan
              dan saldo).
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmArchiveTx(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleArchiveConfirm}
                disabled={archiving}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60 cursor-pointer"
              >
                {archiving && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Ya, Hapus</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
