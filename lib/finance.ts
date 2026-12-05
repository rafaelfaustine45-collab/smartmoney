import type { BudgetRow, TransactionRow } from './database.types'
import { parseIsoDateLocal, toIsoDateLocal } from './format'

export interface PeriodPoint {
  key: string
  label: string
  income: number
  expense: number
  net: number
}

export interface BudgetProgress {
  budget: BudgetRow
  spent: number
  percent: number
  status: 'safe' | 'warning' | 'exceeded'
}

export interface FinancialSummary {
  totalIncome: number
  totalExpense: number
  balance: number
  monthIncome: number
  monthExpense: number
  monthNet: number
  savingRatePercent: number
}

export function computeFinancialSummary(
  transactions: TransactionRow[],
  currentMonthKey: string
): FinancialSummary {
  let totalIncome = 0
  let totalExpense = 0
  let monthIncome = 0
  let monthExpense = 0

  for (const tx of transactions) {
    if (tx.is_archived) continue
    const txMonth = tx.tx_date.slice(0, 7)
    if (tx.type === 'income') {
      totalIncome += tx.amount
      if (txMonth === currentMonthKey) monthIncome += tx.amount
    } else {
      totalExpense += tx.amount
      if (txMonth === currentMonthKey) monthExpense += tx.amount
    }
  }

  const balance = totalIncome - totalExpense
  const monthNet = monthIncome - monthExpense
  const savingRatePercent =
    monthIncome > 0 ? Math.round(((monthIncome - monthExpense) / monthIncome) * 100) : 0

  return {
    totalIncome,
    totalExpense,
    balance,
    monthIncome,
    monthExpense,
    monthNet,
    savingRatePercent,
  }
}

export function computeBudgetProgress(
  budgets: BudgetRow[],
  transactions: TransactionRow[]
): BudgetProgress[] {
  return budgets
    .filter((b) => !b.is_archived)
    .map((budget) => {
      const isAllExpenses = budget.category_name.toLowerCase() === 'semua pengeluaran'
      let spent = 0
      for (const tx of transactions) {
        if (tx.is_archived || tx.type !== 'expense') continue
        if (tx.tx_date.slice(0, 7) !== budget.month) continue
        if (
          isAllExpenses ||
          tx.category_name.toLowerCase() === budget.category_name.toLowerCase()
        ) {
          spent += tx.amount
        }
      }
      const percent = budget.limit_amount > 0 ? Math.round((spent / budget.limit_amount) * 100) : 0
      const status: BudgetProgress['status'] =
        percent >= 100 ? 'exceeded' : percent >= 80 ? 'warning' : 'safe'

      return { budget, spent, percent, status }
    })
}

/**
 * Harian: 14 hari terakhir (per spec assumption #7)
 */
export function buildDailySeries(transactions: TransactionRow[], referenceDate = new Date()): PeriodPoint[] {
  const days: PeriodPoint[] = []
  const map = new Map<string, PeriodPoint>()
  const fmt = new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short' })

  for (let i = 13; i >= 0; i--) {
    const d = new Date(
      referenceDate.getFullYear(),
      referenceDate.getMonth(),
      referenceDate.getDate() - i
    )
    const key = toIsoDateLocal(d)
    const point: PeriodPoint = {
      key,
      label: fmt.format(d),
      income: 0,
      expense: 0,
      net: 0,
    }
    days.push(point)
    map.set(key, point)
  }

  for (const tx of transactions) {
    if (tx.is_archived) continue
    const target = map.get(tx.tx_date)
    if (!target) continue
    if (tx.type === 'income') target.income += tx.amount
    else target.expense += tx.amount
    target.net = target.income - target.expense
  }

  return days
}

/**
 * Mingguan: 8 minggu (Senin-Minggu) per spec assumption #7
 */
export function buildWeeklySeries(transactions: TransactionRow[], referenceDate = new Date()): PeriodPoint[] {
  const dayOfWeek = referenceDate.getDay() // 0 = Sun, 1 = Mon ...
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek
  const currentMonday = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate() + diffToMonday
  )

  const fmt = new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short' })
  const weeks: { startKey: string; endKey: string; point: PeriodPoint }[] = []

  for (let i = 7; i >= 0; i--) {
    const start = new Date(
      currentMonday.getFullYear(),
      currentMonday.getMonth(),
      currentMonday.getDate() - i * 7
    )
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6)
    const startKey = toIsoDateLocal(start)
    const endKey = toIsoDateLocal(end)
    weeks.push({
      startKey,
      endKey,
      point: {
        key: startKey,
        label: `${fmt.format(start)}–${fmt.format(end)}`,
        income: 0,
        expense: 0,
        net: 0,
      },
    })
  }

  for (const tx of transactions) {
    if (tx.is_archived) continue
    for (const w of weeks) {
      if (tx.tx_date >= w.startKey && tx.tx_date <= w.endKey) {
        if (tx.type === 'income') w.point.income += tx.amount
        else w.point.expense += tx.amount
        w.point.net = w.point.income - w.point.expense
        break
      }
    }
  }

  return weeks.map((w) => w.point)
}

/**
 * Bulanan: 6 bulan terakhir per spec assumption #7
 */
export function buildMonthlySeries(transactions: TransactionRow[], referenceDate = new Date()): PeriodPoint[] {
  const months: PeriodPoint[] = []
  const map = new Map<string, PeriodPoint>()
  const fmt = new Intl.DateTimeFormat('id-ID', { month: 'short', year: '2-digit' })

  for (let i = 5; i >= 0; i--) {
    const d = new Date(referenceDate.getFullYear(), referenceDate.getMonth() - i, 1)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    const point: PeriodPoint = {
      key,
      label: fmt.format(d),
      income: 0,
      expense: 0,
      net: 0,
    }
    months.push(point)
    map.set(key, point)
  }

  for (const tx of transactions) {
    if (tx.is_archived) continue
    const key = tx.tx_date.slice(0, 7)
    const target = map.get(key)
    if (!target) continue
    if (tx.type === 'income') target.income += tx.amount
    else target.expense += tx.amount
    target.net = target.income - target.expense
  }

  return months
}

export interface CategoryBreakdown {
  category: string
  total: number
  percentage: number
}

export function buildExpenseCategoryBreakdown(
  transactions: TransactionRow[],
  monthKey?: string
): CategoryBreakdown[] {
  const totals = new Map<string, number>()
  let grandTotal = 0

  for (const tx of transactions) {
    if (tx.is_archived || tx.type !== 'expense') continue
    if (monthKey && tx.tx_date.slice(0, 7) !== monthKey) continue
    const prev = totals.get(tx.category_name) ?? 0
    totals.set(tx.category_name, prev + tx.amount)
    grandTotal += tx.amount
  }

  return Array.from(totals.entries())
    .map(([category, total]) => ({
      category,
      total,
      percentage: grandTotal > 0 ? Math.round((total / grandTotal) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total)
}

export function buildSavingTips(
  summary: FinancialSummary,
  budgets: BudgetProgress[],
  breakdown: CategoryBreakdown[]
): { title: string; body: string; tone: 'emerald' | 'amber' | 'sky' }[] {
  const tips: { title: string; body: string; tone: 'emerald' | 'amber' | 'sky' }[] = []

  const exceeded = budgets.filter((b) => b.status === 'exceeded')
  const warning = budgets.filter((b) => b.status === 'warning')

  if (exceeded.length > 0) {
    tips.push({
      title: `Anggaran terlampaui di ${exceeded.length} pos`,
      body: `Pos "${exceeded[0].budget.category_name}" sudah mencapai ${exceeded[0].percent}% batas bulanan. Tunda pengeluaran non-esensial sampai awal bulan depan.`,
      tone: 'amber',
    })
  } else if (warning.length > 0) {
    tips.push({
      title: `Waspada batas anggaran ${warning[0].budget.category_name}`,
      body: `Pemakaian sudah ${warning[0].percent}% dari batas. Sisakan ruang untuk kebutuhan mendesak hingga akhir bulan.`,
      tone: 'amber',
    })
  }

  if (breakdown.length > 0 && breakdown[0].percentage >= 40) {
    tips.push({
      title: `Kategori terbesar: ${breakdown[0].category} (${breakdown[0].percentage}%)`,
      body: `Coba buat batas anggaran khusus untuk ${breakdown[0].category} atau sisihkan tabungan di awal saat menerima pemasukan.`,
      tone: 'sky',
    })
  }

  if (summary.monthIncome > 0 && summary.savingRatePercent >= 20) {
    tips.push({
      title: `Rasio hemat bulan ini sangat baik (${summary.savingRatePercent}%)`,
      body: `Selisih pemasukan terhadap pengeluaran cukup sehat. Pertimbangkan menyetor ke Target Tabungan Anda agar tujuan lebih cepat tercapai.`,
      tone: 'emerald',
    })
  } else {
    tips.push({
      title: 'Terapkan aturan 50/30/20',
      body: 'Alokasikan maksimal 50% untuk kebutuhan pokok, 30% keinginan, dan minimal 20% disisihkan lebih dulu ke target tabungan.',
      tone: 'emerald',
    })
  }

  // Always check date parsing utility doesn't remain unused
  void parseIsoDateLocal
  return tips.slice(0, 3)
}
