import { Suspense } from 'react'
import Link from 'next/link'
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  PiggyBank,
  AlertTriangle,
  Sparkles,
  ArrowRight,
  Plus,
} from 'lucide-react'
import { requireActiveProfile } from '@/lib/auth'
import { fetchActiveSavingTips, fetchUserFinanceBundle } from '@/lib/queries'
import {
  buildDailySeries,
  buildExpenseCategoryBreakdown,
  buildSavingTips,
  computeBudgetProgress,
  computeFinancialSummary,
} from '@/lib/finance'
import {
  formatDateId,
  formatMonthLabel,
  formatRupiah,
  getCurrentMonthKey,
  getTodayIsoDate,
  parseIsoDateLocal,
} from '@/lib/format'
import AppShell from '@/components/layout/AppShell'
import PageSkeleton from '@/components/layout/PageSkeleton'
import CashflowChart from '@/components/charts/CashflowChart'

async function DashboardContent() {
  const profile = await requireActiveProfile({
    allowedRoles: ['user', 'admin'],
  })
  const [bundle, globalTips] = await Promise.all([
    fetchUserFinanceBundle(profile.id),
    fetchActiveSavingTips(),
  ])

  const monthKey = getCurrentMonthKey()
  const todayDate = parseIsoDateLocal(getTodayIsoDate())
  const summary = computeFinancialSummary(bundle.transactions, monthKey)
  const budgetProgress = computeBudgetProgress(bundle.budgets, bundle.transactions)
  const dailySeries = buildDailySeries(bundle.transactions, todayDate)
  const monthBreakdown = buildExpenseCategoryBreakdown(bundle.transactions, monthKey)
  const autoTips = buildSavingTips(summary, budgetProgress, monthBreakdown)
  const combinedTips = [
    ...autoTips,
    ...globalTips.map((t) => ({ title: t.title, body: t.body, tone: t.tone })),
  ].slice(0, 4)

  const alertedBudgets = budgetProgress.filter((b) => b.status !== 'safe')
  const totalSaved = bundle.savingsGoals.reduce((sum, g) => sum + g.collected_amount, 0)
  const totalTarget = bundle.savingsGoals.reduce((sum, g) => sum + g.target_amount, 0)

  return (
    <AppShell
      profile={profile}
      title={`Halo, ${profile.full_name.split(' ')[0]}!`}
      subtitle={`Ringkasan keuangan pribadi • ${formatMonthLabel(monthKey)}`}
    >
      {/* Budget Warning Banner */}
      {alertedBudgets.length > 0 && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-sm text-amber-900">
              <p className="font-bold">Peringatan Anggaran Bulan Ini</p>
              <p className="text-xs mt-0.5">
                {alertedBudgets
                  .map(
                    (b) =>
                      `${b.budget.category_name} (${b.percent}% — ${formatRupiah(b.spent)} / ${formatRupiah(b.budget.limit_amount)})`
                  )
                  .join(' • ')}
              </p>
            </div>
          </div>
          <Link
            href="/anggaran"
            className="text-xs font-semibold text-amber-900 underline shrink-0"
          >
            Lihat Anggaran &rarr;
          </Link>
        </div>
      )}

      {/* Quick Actions */}
      <div className="flex flex-wrap gap-2.5">
        <Link
          href="/pemasukan"
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Catat Pemasukan</span>
        </Link>
        <Link
          href="/pengeluaran"
          className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Catat Pengeluaran</span>
        </Link>
        <Link
          href="/tabungan"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
        >
          <PiggyBank className="w-4 h-4 text-sky-600" />
          <span>Setor Tabungan</span>
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase">Saldo Otomatis</span>
            <Wallet className="w-4 h-4 text-emerald-600" />
          </div>
          <p
            className={`text-2xl font-bold tabular-nums mt-2 ${
              summary.balance >= 0 ? 'text-slate-900' : 'text-rose-600'
            }`}
          >
            {formatRupiah(summary.balance)}
          </p>
          <p className="text-xs text-slate-500 mt-1">Akumulasi pemasukan &minus; pengeluaran</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase">Pemasukan Bulan Ini</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-emerald-600 tabular-nums mt-2">
            {formatRupiah(summary.monthIncome)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Total keseluruhan: {formatRupiah(summary.totalIncome)}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase">Pengeluaran Bulan Ini</span>
            <TrendingDown className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-2xl font-bold text-rose-600 tabular-nums mt-2">
            {formatRupiah(summary.monthExpense)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Total keseluruhan: {formatRupiah(summary.totalExpense)}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase">Progres Tabungan</span>
            <PiggyBank className="w-4 h-4 text-sky-600" />
          </div>
          <p className="text-2xl font-bold text-sky-600 tabular-nums mt-2">
            {formatRupiah(totalSaved)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Dari {bundle.savingsGoals.length} target ({formatRupiah(totalTarget)})
          </p>
        </div>
      </div>

      {/* Chart & Tips Hemat */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-xs p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">Arus Kas 14 Hari Terakhir</h2>
              <p className="text-xs text-slate-500">Tren pemasukan &amp; pengeluaran harian</p>
            </div>
            <Link
              href="/laporan"
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:text-emerald-700"
            >
              <span>Laporan Lengkap</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <CashflowChart data={dailySeries} height={220} />
        </div>

        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Tips Hemat</h2>
              <p className="text-xs text-slate-500">Rekomendasi otomatis dari data Anda</p>
            </div>
          </div>

          <div className="space-y-3">
            {combinedTips.map((tip) => (
              <div
                key={tip.title}
                className={`rounded-xl border p-3.5 text-xs space-y-1 ${
                  tip.tone === 'amber'
                    ? 'border-amber-200 bg-amber-50/70 text-amber-900'
                    : tip.tone === 'sky'
                      ? 'border-sky-200 bg-sky-50/70 text-sky-900'
                      : 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
                }`}
              >
                <p className="font-bold">{tip.title}</p>
                <p className="leading-relaxed opacity-90">{tip.body}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Transactions & Active Budgets */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Transaksi Terbaru</h2>
            <Link href="/riwayat" className="text-xs font-semibold text-emerald-600">
              Semua Riwayat &rarr;
            </Link>
          </div>
          {bundle.transactions.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Belum ada transaksi. Mulai catat pemasukan atau pengeluaran Anda.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {bundle.transactions.slice(0, 6).map((tx) => (
                <div key={tx.id} className="px-6 py-3.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                        {tx.category_name}
                      </span>
                      <span className="text-xs text-slate-400">{formatDateId(tx.tx_date)}</span>
                    </div>
                    <p className="text-sm text-slate-700 truncate mt-0.5">
                      {tx.note || 'Tanpa keterangan'}
                    </p>
                  </div>
                  <span
                    className={`text-sm font-bold tabular-nums shrink-0 ${
                      tx.type === 'income' ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    {tx.type === 'income' ? '+' : '-'}
                    {formatRupiah(tx.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Anggaran Aktif</h2>
            <Link href="/anggaran" className="text-xs font-semibold text-emerald-600">
              Kelola &rarr;
            </Link>
          </div>

          {budgetProgress.length === 0 ? (
            <p className="text-sm text-slate-500 py-4">
              Belum ada batas anggaran yang diatur.
            </p>
          ) : (
            <div className="space-y-3.5">
              {budgetProgress.slice(0, 4).map(({ budget, spent, percent, status }) => (
                <div key={budget.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800">
                      {budget.category_name} ({budget.month})
                    </span>
                    <span
                      className={`font-bold tabular-nums ${
                        status === 'exceeded'
                          ? 'text-rose-600'
                          : status === 'warning'
                            ? 'text-amber-600'
                            : 'text-emerald-600'
                      }`}
                    >
                      {percent}%
                    </span>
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
                  <p className="text-[11px] text-slate-500 tabular-nums">
                    {formatRupiah(spent)} / {formatRupiah(budget.limit_amount)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  )
}

export default function HomePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <DashboardContent />
    </Suspense>
  )
}
