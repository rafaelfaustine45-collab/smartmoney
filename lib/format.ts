const RUPIAH_FORMATTER = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
})

const DATE_ID_FORMATTER = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
})

const DATETIME_ID_FORMATTER = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Jakarta',
})

const JAKARTA_ISO_DATE_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  timeZone: 'Asia/Jakarta',
})

export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0
  return RUPIAH_FORMATTER.format(safe)
}

export function formatCompactRupiah(amount: number): string {
  const abs = Math.abs(amount)
  const sign = amount < 0 ? '-' : ''
  if (abs >= 1_000_000_000) {
    return `${sign}Rp${(abs / 1_000_000_000).toFixed(1).replace(/\.0$/, '')}M`
  }
  if (abs >= 1_000_000) {
    return `${sign}Rp${(abs / 1_000_000).toFixed(1).replace(/\.0$/, '')}jt`
  }
  if (abs >= 1_000) {
    return `${sign}Rp${Math.round(abs / 1_000)}rb`
  }
  return `${sign}Rp${Math.round(abs)}`
}

export function formatDateId(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return '-'
  const date = typeof dateInput === 'string' ? parseIsoDateLocal(dateInput) : dateInput
  if (Number.isNaN(date.getTime())) return '-'
  return DATE_ID_FORMATTER.format(date)
}

export function formatDateTimeId(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return '-'
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput
  if (Number.isNaN(date.getTime())) return '-'
  return DATETIME_ID_FORMATTER.format(date)
}

export function parseIsoDateLocal(dateStr: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim())
  if (match) {
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  }
  return new Date(dateStr)
}

export function toIsoDateLocal(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function getTodayIsoDate(): string {
  return JAKARTA_ISO_DATE_FORMATTER.format(new Date())
}

export function getCurrentMonthKey(): string {
  return getTodayIsoDate().slice(0, 7)
}

export function formatMonthLabel(monthKey: string): string {
  const [yearStr, monthStr] = monthKey.split('-')
  const year = Number(yearStr)
  const month = Number(monthStr)
  if (!year || !month) return monthKey
  const d = new Date(year, month - 1, 1)
  return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(d)
}

/**
 * Neutralize spreadsheet formula injection characters (=, +, -, @) per SmartMoney spec.
 */
export function sanitizeSpreadsheetCell(value: string): string {
  const text = String(value ?? '')
  if (/^[=+\-@]/.test(text)) {
    return `'${text}`
  }
  return text
}

export function escapeHtml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function parseIntegerRupiah(raw: string): number {
  const digits = raw.replace(/[^\d]/g, '')
  if (!digits) return 0
  const parsed = Number.parseInt(digits, 10)
  return Number.isSafeInteger(parsed) ? parsed : 0
}
