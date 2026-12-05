'use client'

import { useState } from 'react'
import { Users, Eye, Target, PiggyBank } from 'lucide-react'
import type {
  BudgetRow,
  CategoryRow,
  ProfileRow,
  SavingsGoalRow,
  TransactionRow,
} from '@/lib/database.types'
import { computeBudgetProgress } from '@/lib/finance'
import { formatDateId, formatMonthLabel, formatRupiah } from '@/lib/format'
import ReportDashboard from '@/components/reports/ReportDashboard'
import TransactionHistoryManager from '@/components/transactions/TransactionHistoryManager'

export interface ChildBundle {
  child: ProfileRow
  transactions: TransactionRow[]
  budgets: BudgetRow[]
  savingsGoals: SavingsGoalRow[]
}

export default function ParentDashboardClient({
  parentEmail,
  bundles,
  categories,
  referenceDateIso,
  currentMonthKey,
}: {
  parentEmail: string
  bundles: ChildBundle[]
  categories: CategoryRow[]
  referenceDateIso: string
  currentMonthKey: string
}) {
  const [selectedChildId, setSelectedChildId] = useState<string>(
    bundles[0]?.child.id ?? ''
  )
  const [tab, setTab] = useState<'laporan' | 'riwayat' | 'anggaran'>('laporan')

  if (bundles.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-10 text-center max-w-xl mx-auto space-y-3">
        <div className="mx-auto w-12 h-12 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center">
          <Users className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-slate-900">Belum Ada Anak yang Memberi Izin</h2>
        <p className="text-sm text-slate-600 leading-relaxed">
          Minta akun anak (peran <strong>Pengguna</strong>) membuka menu{' '}
          <strong>Profil &amp; Izin</strong> dan menambahkan email Anda:{' '}
          <span className="font-semibold text-slate-900">{parentEmail}</span>.
        </p>
      </div>
    )
  }

  const activeBundle = bundles.find((b) => b.child.id === selectedChildId) ?? bundles[0]
  const budgetProgress = computeBudgetProgress(activeBundle.budgets, activeBundle.transactions)

  return (
    <div className="space-y-6">
      {/* Banner & Child Switcher */}
      <div className="no-print bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
            <Eye className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">Mode Pantau Orang Tua (Hanya Baca)</p>
            <p className="text-xs text-slate-500">
              Anda melihat data keuangan milik{' '}
              <strong className="text-slate-800">{activeBundle.child.full_name}</strong> (
              {activeBundle.child.email})
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {bundles.length > 1 && (
            <select
              value={activeBundle.child.id}
              onChange={(e) => setSelectedChildId(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-semibold text-slate-800"
            >
              {bundles.map((b) => (
                <option key={b.child.id} value={b.child.id}>
                  {b.child.full_name}
                </option>
              ))}
            </select>
          )}

          <div className="inline-flex flex-wrap rounded-xl bg-slate-100 p-1">
            {(
              [
                ['laporan', 'Laporan & Grafik'],
                ['riwayat', 'Riwayat Transaksi'],
                ['anggaran', 'Anggaran & Tabungan'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  tab === key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {tab === 'laporan' && (
        <ReportDashboard
          ownerName={activeBundle.child.full_name}
          transactions={activeBundle.transactions}
          referenceDateIso={referenceDateIso}
          currentMonthKey={currentMonthKey}
        />
      )}

      {tab === 'riwayat' && (
        <TransactionHistoryManager
          categories={categories}
          initialTransactions={activeBundle.transactions}
          readOnly
        />
      )}

      {tab === 'anggaran' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <Target className="w-5 h-5 text-amber-600" />
              <h3 className="text-base font-bold text-slate-900">Anggaran Anak</h3>
            </div>
            {budgetProgress.length === 0 ? (
              <p className="text-sm text-slate-500">Anak belum membuat batas anggaran.</p>
            ) : (
              <div className="space-y-3">
                {budgetProgress.map(({ budget, spent, percent, status }) => (
                  <div key={budget.id} className="rounded-xl border border-slate-200 p-4 space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-semibold text-slate-900">
                        {budget.category_name} ({formatMonthLabel(budget.month)})
                      </span>
                      <span className="font-bold tabular-nums">{percent}%</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          status === 'exceeded'
                            ? 'bg-rose-500'
                            : status === 'warning'
                              ? 'bg-amber-500'
                              : 'bg-emerald-500'
                        }`}
                        style={{ width: `${Math.min(percent, 100)}%` }}
                      />
                    </div>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {formatRupiah(spent)} / {formatRupiah(budget.limit_amount)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <PiggyBank className="w-5 h-5 text-sky-600" />
              <h3 className="text-base font-bold text-slate-900">Target Tabungan Anak</h3>
            </div>
            {activeBundle.savingsGoals.length === 0 ? (
              <p className="text-sm text-slate-500">Anak belum membuat target tabungan.</p>
            ) : (
              <div className="space-y-3">
                {activeBundle.savingsGoals.map((goal) => {
                  const pct =
                    goal.target_amount > 0
                      ? Math.min(100, Math.round((goal.collected_amount / goal.target_amount) * 100))
                      : 0
                  return (
                    <div key={goal.id} className="rounded-xl border border-slate-200 p-4 space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-semibold text-slate-900">{goal.goal_name}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                            goal.status === 'Tercapai'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-sky-50 text-sky-700'
                          }`}
                        >
                          {goal.status}
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-sky-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-xs text-slate-500 tabular-nums">
                        <span>
                          {formatRupiah(goal.collected_amount)} / {formatRupiah(goal.target_amount)}
                        </span>
                        <span>
                          {goal.target_date ? `Target ${formatDateId(goal.target_date)}` : `${pct}%`}
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
