import type { CategoryBreakdown } from '@/lib/finance'
import { formatRupiah } from '@/lib/format'

const PALETTE = [
  'bg-emerald-500',
  'bg-sky-500',
  'bg-amber-500',
  'bg-rose-500',
  'bg-indigo-500',
  'bg-teal-500',
  'bg-orange-500',
  'bg-slate-500',
]

export default function CategoryBreakdownCard({
  items,
  emptyLabel = 'Belum ada pengeluaran pada periode ini.',
}: {
  items: CategoryBreakdown[]
  emptyLabel?: string
}) {
  if (items.length === 0) {
    return (
      <div className="py-10 text-center text-sm text-slate-500">
        {emptyLabel}
      </div>
    )
  }

  return (
    <div className="space-y-3.5">
      {items.map((item, idx) => {
        const color = PALETTE[idx % PALETTE.length]
        return (
          <div key={item.category} className="space-y-1.5">
            <div className="flex items-center justify-between text-xs sm:text-sm">
              <div className="flex items-center gap-2 min-w-0">
                <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${color}`} />
                <span className="font-medium text-slate-800 truncate">{item.category}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0 tabular-nums">
                <span className="text-slate-500 text-xs">{item.percentage}%</span>
                <span className="font-semibold text-slate-900">{formatRupiah(item.total)}</span>
              </div>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                className={`h-full rounded-full ${color}`}
                style={{ width: `${Math.max(item.percentage, 2)}%` }}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}
