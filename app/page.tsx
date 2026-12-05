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
      headerAction={
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/pemasukan"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Pemasukan</span>
          </Link>
          <Link
            href="/pengeluaran"
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-rose-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Pengeluaran</span>
          </Link>
          <Link
            href="/tabungan"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-700 shadow-xs hover:bg-slate-50 transition-colors"
          >
            <PiggyBank className="w-4 h-4 text-sky-600" />
            <span>Tabungan</span>
          </Link>
        </div>
      }
    >
      {/* Budget Warning Banner */}
      {alertedBudgets.length > 0 && (
        <div className="rounded-2xl border border-amber-300/90 bg-amber-50/90 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div className="text-sm text-amber-950">
              <p className="font-bold">Peringatan Anggaran Bulan Ini</p>
              <p className="text-xs text-amber-900/90 mt-0.5 leading-relaxed">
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
            className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100/60 transition-colors shrink-0"
          >
            <span>Lihat Anggaran</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-emerald-200/80 ring-1 ring-emerald-500/10 shadow-xs p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Saldo Otomatis
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <p
            className={`text-2xl font-bold tabular-nums mt-3 ${
              summary.balance >= 0 ? 'text-slate-900' : 'text-rose-600'
            }`}
          >
            {formatRupiah(summary.balance)}
          </p>
          <p className="text-xs text-slate-500 mt-1.5">Akumulasi pemasukan &minus; pengeluaran</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Pemasukan Bulan Ini
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-emerald-600 tabular-nums mt-3">
            {formatRupiah(summary.monthIncome)}
          </p>
          <p className="text-xs text-slate-500 mt-1.5">
            Total keseluruhan: {formatRupiah(summary.totalIncome)}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Pengeluaran Bulan Ini
            </span>
            <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
              <TrendingDown className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-rose-600 tabular-nums mt-3">
            {formatRupiah(summary.monthExpense)}
          </p>
          <p className="text-xs text-slate-500 mt-1.5">
            Total keseluruhan: {formatRupiah(summary.totalExpense)}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Progres Tabungan
            </span>
            <div className="w-8 h-8 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
              <PiggyBank className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-sky-600 tabular-nums mt-3">
            {formatRupiah(totalSaved)}
          </p>
          <p className="text-xs text-slate-500 mt-1.5">
            Dari {bundle.savingsGoals.length} target ({formatRupiah(totalTarget)})
          </p>
        </div>
      </div>

      {/* Chart & Tips Hemat */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">Arus Kas 14 Hari Terakhir</h2>
              <p className="text-xs text-slate-500 mt-0.5">Tren pemasukan &amp; pengeluaran harian</p>
            </div>
            <Link
              href="/laporan"
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 transition-colors shrink-0"
            >
              <span>Laporan Lengkap</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <CashflowChart data={dailySeries} height={225} />
        </div>

        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 flex flex-col">
          <div className="flex items-center gap-2.5 mb-4">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Tips Hemat</h2>
              <p className="text-xs text-slate-500">Rekomendasi otomatis dari data Anda</p>
            </div>
          </div>

          <div className="space-y-3 flex-1">
            {combinedTips.map((tip) => (
              <div
                key={tip.title}
                className={`rounded-xl border p-3.5 text-xs space-y-1 ${
                  tip.tone === 'amber'
                    ? 'border-amber-200/90 bg-amber-50/70 text-amber-950'
                    : tip.tone === 'sky'
                      ? 'border-sky-200/90 bg-sky-50/70 text-sky-950'
                      : 'border-emerald-200/90 bg-emerald-50/70 text-emerald-950'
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
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">Transaksi Terbaru</h2>
              <p className="text-xs text-slate-500 mt-0.5">6 catatan terakhir Anda</p>
            </div>
            <Link
              href="/riwayat"
              className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200/70 transition-colors shrink-0"
            >
              <span>Semua Riwayat</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {bundle.transactions.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500 my-auto">
              Belum ada transaksi. Mulai catat pemasukan atau pengeluaran Anda.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {bundle.transactions.slice(0, 6).map((tx) => (
                <div
                  key={tx.id}
                  className="px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        tx.type === 'income'
                          ? 'bg-emerald-50 text-emerald-600'
                          : 'bg-rose-50 text-rose-600'
                      }`}
                    >
                      {tx.type === 'income' ? (
                        <TrendingUp className="w-4 h-4" />
                      ) : (
                        <TrendingDown className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                          {tx.category_name}
                        </span>
                        <span className="text-xs text-slate-400">{formatDateId(tx.tx_date)}</span>
                      </div>
                      <p className="text-sm font-medium text-slate-800 truncate mt-0.5">
                        {tx.note || 'Tanpa keterangan'}
                      </p>
                    </div>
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

        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 flex flex-col">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-base font-bold text-slate-900">Anggaran Aktif</h2>
              <p className="text-xs text-slate-500 mt-0.5">Pemantauan batas bulan berjalan</p>
            </div>
            <Link
              href="/anggaran"
              className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200/70 transition-colors shrink-0"
            >
              <span>Kelola</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {budgetProgress.length === 0 ? (
            <p className="text-sm text-slate-500 py-10 text-center my-auto">
              Belum ada batas anggaran yang diatur.
            </p>
          ) : (
            <div className="space-y-4 pt-4">
              {budgetProgress.slice(0, 4).map(({ budget, spent, percent, status }) => (
                <div
                  key={budget.id}
                  className="rounded-xl bg-slate-50/70 border border-slate-200/60 p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800 truncate pr-2">
                      {budget.category_name} &bull; {budget.month}
                    </span>
                    <span
                      className={`font-bold tabular-nums shrink-0 ${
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
                  <div className="w-full h-2 rounded-full bg-slate-200/70 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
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
