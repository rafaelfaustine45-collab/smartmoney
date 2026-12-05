'use client'

import { useMemo, useState } from 'react'
import { Download, Printer } from 'lucide-react'
import type { TransactionRow } from '@/lib/database.types'
import {
  buildDailySeries,
  buildExpenseCategoryBreakdown,
  buildMonthlySeries,
  buildWeeklySeries,
  computeFinancialSummary,
} from '@/lib/finance'
import {
  escapeHtml,
  formatDateId,
  formatRupiah,
  parseIsoDateLocal,
  sanitizeSpreadsheetCell,
} from '@/lib/format'
import CashflowChart from '@/components/charts/CashflowChart'
import CategoryBreakdownCard from '@/components/charts/CategoryBreakdownCard'

type PeriodMode = 'daily' | 'weekly' | 'monthly'

export default function ReportDashboard({
  ownerName,
  transactions,
  referenceDateIso,
  currentMonthKey,
}: {
  ownerName: string
  transactions: TransactionRow[]
  referenceDateIso: string
  currentMonthKey: string
}) {
  const [period, setPeriod] = useState<PeriodMode>('daily')
  const referenceDate = useMemo(() => parseIsoDateLocal(referenceDateIso), [referenceDateIso])

  const summary = useMemo(
    () => computeFinancialSummary(transactions, currentMonthKey),
    [transactions, currentMonthKey]
  )

  const series = useMemo(() => {
    if (period === 'weekly') return buildWeeklySeries(transactions, referenceDate)
    if (period === 'monthly') return buildMonthlySeries(transactions, referenceDate)
    return buildDailySeries(transactions, referenceDate)
  }, [transactions, period, referenceDate])

  const breakdown = useMemo(
    () => buildExpenseCategoryBreakdown(transactions),
    [transactions]
  )

  const periodTitle =
    period === 'daily'
      ? 'Harian (14 Hari Terakhir)'
      : period === 'weekly'
        ? 'Mingguan (8 Minggu Terakhir, Senin–Minggu)'
        : 'Bulanan (6 Bulan Terakhir)'

  function handleDownloadExcel() {
    const activeRows = transactions.filter((t) => !t.is_archived)

    const periodRowsHtml = series
      .map(
        (p) => `
        <tr>
          <td>${escapeHtml(sanitizeSpreadsheetCell(p.label))}</td>
          <td style="text-align:right;">${p.income}</td>
          <td style="text-align:right;">${p.expense}</td>
          <td style="text-align:right;">${p.net}</td>
        </tr>`
      )
      .join('')

    const txRowsHtml = activeRows
      .map(
        (tx) => `
        <tr>
          <td>${escapeHtml(sanitizeSpreadsheetCell(tx.tx_date))}</td>
          <td>${tx.type === 'income' ? 'Pemasukan' : 'Pengeluaran'}</td>
          <td>${escapeHtml(sanitizeSpreadsheetCell(tx.category_name))}</td>
          <td>${escapeHtml(sanitizeSpreadsheetCell(tx.note || '-'))}</td>
          <td style="text-align:right;">${tx.amount}</td>
        </tr>`
      )
      .join('')

    const html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
<head>
<meta charset="UTF-8" />
<style>
  table { border-collapse: collapse; font-family: Arial, sans-serif; font-size: 12px; }
  th, td { border: 1px solid #cbd5e1; padding: 6px 10px; }
  th { background-color: #ecfdf5; font-weight: bold; }
</style>
</head>
<body>
  <h2>Laporan Keuangan SmartMoney - ${escapeHtml(sanitizeSpreadsheetCell(ownerName))}</h2>
  <p>Periode Grafik: ${escapeHtml(periodTitle)} | Saldo Akhir: ${summary.balance}</p>

  <h3>Ringkasan Periode</h3>
  <table>
    <thead>
      <tr>
        <th>Periode</th>
        <th>Pemasukan (Rp)</th>
        <th>Pengeluaran (Rp)</th>
        <th>Selisih (Rp)</th>
      </tr>
    </thead>
    <tbody>${periodRowsHtml}</tbody>
  </table>

  <br/>
  <h3>Rincian Transaksi Aktif</h3>
  <table>
    <thead>
      <tr>
        <th>Tanggal</th>
        <th>Jenis</th>
        <th>Kategori</th>
        <th>Keterangan</th>
        <th>Nominal (Rp)</th>
      </tr>
    </thead>
    <tbody>${txRowsHtml}</tbody>
  </table>
</body>
</html>`

    const blob = new Blob(['\ufeff', html], {
      type: 'application/vnd.ms-excel;charset=utf-8;',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `SmartMoney-Laporan-${ownerName.replace(/[^a-zA-Z0-9_-]/g, '_')}.xls`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  function handlePrintPdf() {
    window.print()
  }

  return (
    <div className="space-y-6">
      {/* Print-only title */}
      <div className="hidden print-only border-b border-slate-300 pb-4">
        <h2 className="text-xl font-bold text-slate-900">Laporan Keuangan SmartMoney</h2>
        <p className="text-sm text-slate-600">
          Pemilik Akun: {ownerName} &bull; Periode: {periodTitle}
        </p>
      </div>

      {/* Controls */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
        <div className="inline-flex flex-wrap rounded-xl bg-slate-100 p-1">
          {(
            [
              ['daily', 'Harian (14 Hari)'],
              ['weekly', 'Mingguan (8 Minggu)'],
              ['monthly', 'Bulanan (6 Bulan)'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setPeriod(key)}
              className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                period === key
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleDownloadExcel}
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs sm:text-sm font-semibold text-emerald-700 hover:bg-emerald-100 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Unduh Excel</span>
          </button>

          <button
            type="button"
            onClick={handlePrintPdf}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Unduh PDF</span>
          </button>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white print-surface rounded-2xl border border-slate-200/80 shadow-xs p-5">
          <p className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">Total Pemasukan</p>
          <p className="text-2xl font-bold text-emerald-600 tabular-nums mt-2">
            {formatRupiah(summary.totalIncome)}
          </p>
        </div>
        <div className="bg-white print-surface rounded-2xl border border-slate-200/80 shadow-xs p-5">
          <p className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">Total Pengeluaran</p>
          <p className="text-2xl font-bold text-rose-600 tabular-nums mt-2">
            {formatRupiah(summary.totalExpense)}
          </p>
        </div>
        <div className="bg-white print-surface rounded-2xl border border-slate-200/80 shadow-xs p-5">
          <p className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">Saldo Bersih</p>
          <p
            className={`text-2xl font-bold tabular-nums mt-2 ${
              summary.balance >= 0 ? 'text-slate-900' : 'text-rose-600'
            }`}
          >
            {formatRupiah(summary.balance)}
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white print-surface rounded-2xl border border-slate-200/80 shadow-xs p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 mb-1">
              Arus Kas &mdash; {periodTitle}
            </h2>
            <p className="text-xs text-slate-500 mb-4">
              Perbandingan pemasukan dan pengeluaran tiap rentang waktu
            </p>
          </div>
          <CashflowChart data={series} />
        </div>

        <div className="lg:col-span-5 bg-white print-surface rounded-2xl border border-slate-200/80 shadow-xs p-6 flex flex-col">
          <h2 className="text-base font-bold text-slate-900 mb-1">Pengeluaran per Kategori</h2>
          <p className="text-xs text-slate-500 mb-4">Distribusi seluruh pengeluaran aktif</p>
          <CategoryBreakdownCard items={breakdown} />
        </div>
      </div>

      {/* Period Breakdown Table */}
      <div className="bg-white print-surface rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h3 className="text-base font-bold text-slate-900">Tabel Ringkasan {periodTitle}</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
                <th className="py-3 px-6">Periode</th>
                <th className="py-3 px-4 text-right">Pemasukan</th>
                <th className="py-3 px-4 text-right">Pengeluaran</th>
                <th className="py-3 px-6 text-right">Selisih Bersih</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {series.map((row) => (
                <tr key={row.key}>
                  <td className="py-3 px-6 font-medium text-slate-800">{row.label}</td>
                  <td className="py-3 px-4 text-right text-emerald-600 font-semibold">
                    {formatRupiah(row.income)}
                  </td>
                  <td className="py-3 px-4 text-right text-rose-600 font-semibold">
                    {formatRupiah(row.expense)}
                  </td>
                  <td
                    className={`py-3 px-6 text-right font-bold ${
                      row.net >= 0 ? 'text-slate-900' : 'text-rose-600'
                    }`}
                  >
                    {formatRupiah(row.net)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Print Transaction Appendix */}
      {transactions.length > 0 && (
        <div className="hidden print-only bg-white rounded-2xl border border-slate-200 overflow-hidden mt-4">
          <div className="px-6 py-3 border-b border-slate-200">
            <h3 className="text-sm font-bold text-slate-900">Daftar Transaksi Terbaru</h3>
          </div>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="py-2 px-4">Tanggal</th>
                <th className="py-2 px-4">Jenis</th>
                <th className="py-2 px-4">Kategori</th>
                <th className="py-2 px-4">Keterangan</th>
                <th className="py-2 px-4 text-right">Nominal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {transactions.slice(0, 40).map((tx) => (
                <tr key={tx.id}>
                  <td className="py-2 px-4">{formatDateId(tx.tx_date)}</td>
                  <td className="py-2 px-4">{tx.type === 'income' ? 'Pemasukan' : 'Pengeluaran'}</td>
                  <td className="py-2 px-4">{tx.category_name}</td>
                  <td className="py-2 px-4">{tx.note || '-'}</td>
                  <td className="py-2 px-4 text-right tabular-nums">{formatRupiah(tx.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
