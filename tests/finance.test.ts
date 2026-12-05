import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  buildDailySeries,
  buildMonthlySeries,
  buildWeeklySeries,
  computeBudgetProgress,
  computeFinancialSummary,
} from '../lib/finance'
import { formatRupiah, parseIntegerRupiah, sanitizeSpreadsheetCell } from '../lib/format'
import type { BudgetRow, TransactionRow } from '../lib/database.types'

const makeTx = (overrides: Partial<TransactionRow>): TransactionRow => ({
  id: 1,
  user_id: 'u1',
  tx_date: '2026-12-05',
  type: 'expense',
  amount: 50000,
  category_id: 1,
  category_name: 'Makanan & Minuman',
  note: 'Makan siang',
  is_archived: false,
  archived_at: null,
  created_at: '2026-12-05T00:00:00Z',
  updated_at: '2026-12-05T00:00:00Z',
  ...overrides,
})

describe('SmartMoney Finance & Security Helpers', () => {
  it('computes balance and monthly totals accurately while ignoring archived rows', () => {
    const txs: TransactionRow[] = [
      makeTx({ id: 1, type: 'income', amount: 500000, tx_date: '2026-12-01' }),
      makeTx({ id: 2, type: 'expense', amount: 120000, tx_date: '2026-12-02' }),
      makeTx({ id: 3, type: 'expense', amount: 80000, tx_date: '2026-11-15' }),
      makeTx({ id: 4, type: 'expense', amount: 999999, tx_date: '2026-12-03', is_archived: true }),
    ]

    const summary = computeFinancialSummary(txs, '2026-12')
    assert.equal(summary.totalIncome, 500000)
    assert.equal(summary.totalExpense, 200000)
    assert.equal(summary.balance, 300000)
    assert.equal(summary.monthIncome, 500000)
    assert.equal(summary.monthExpense, 120000)
    assert.equal(summary.monthNet, 380000)
    assert.equal(summary.savingRatePercent, 76)
  })

  it('triggers warning at 80% and exceeded at 100% including Semua pengeluaran', () => {
    const budgets: BudgetRow[] = [
      {
        id: 1,
        user_id: 'u1',
        month: '2026-12',
        category_name: 'Semua pengeluaran',
        limit_amount: 300000,
        is_archived: false,
        created_at: '2026-12-01T00:00:00Z',
        updated_at: '2026-12-01T00:00:00Z',
      },
      {
        id: 2,
        user_id: 'u1',
        month: '2026-12',
        category_name: 'Transportasi',
        limit_amount: 100000,
        is_archived: false,
        created_at: '2026-12-01T00:00:00Z',
        updated_at: '2026-12-01T00:00:00Z',
      },
    ]

    const txs: TransactionRow[] = [
      makeTx({ id: 1, category_name: 'Makanan & Minuman', amount: 150000, tx_date: '2026-12-02' }),
      makeTx({ id: 2, category_name: 'Transportasi', amount: 100000, tx_date: '2026-12-03' }),
    ]

    const progress = computeBudgetProgress(budgets, txs)
    assert.equal(progress[0].spent, 250000)
    assert.equal(progress[0].percent, 83)
    assert.equal(progress[0].status, 'warning')

    assert.equal(progress[1].spent, 100000)
    assert.equal(progress[1].percent, 100)
    assert.equal(progress[1].status, 'exceeded')
  })

  it('builds 14 daily, 8 weekly, and 6 monthly buckets', () => {
    const ref = new Date(2026, 11, 5) // 2026-12-05
    const txs = [makeTx({ type: 'income', amount: 250000, tx_date: '2026-12-05' })]

    const daily = buildDailySeries(txs, ref)
    assert.equal(daily.length, 14)
    assert.equal(daily[13].key, '2026-12-05')
    assert.equal(daily[13].income, 250000)

    const weekly = buildWeeklySeries(txs, ref)
    assert.equal(weekly.length, 8)
    assert.equal(weekly[7].income, 250000)

    const monthly = buildMonthlySeries(txs, ref)
    assert.equal(monthly.length, 6)
    assert.equal(monthly[5].key, '2026-12')
    assert.equal(monthly[5].income, 250000)
  })

  it('neutralizes spreadsheet formula injection prefixes and formats Rupiah', () => {
    assert.equal(sanitizeSpreadsheetCell('=CMD()'), "'=CMD()")
    assert.equal(sanitizeSpreadsheetCell('+123'), "'+123")
    assert.equal(sanitizeSpreadsheetCell('-123'), "'-123")
    assert.equal(sanitizeSpreadsheetCell('@SUM(A1)'), "'@SUM(A1)")
    assert.equal(sanitizeSpreadsheetCell('Makan siang'), 'Makan siang')

    assert.equal(parseIntegerRupiah('Rp 500.000'), 500000)
    assert.match(formatRupiah(500000), /500\.000/)
  })
})
