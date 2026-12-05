'use client'

import { useState } from 'react'
import type { PeriodPoint } from '@/lib/finance'
import { formatCompactRupiah, formatRupiah } from '@/lib/format'

export default function CashflowChart({
  data,
  height = 240,
}: {
  data: PeriodPoint[]
  height?: number
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null)

  const maxVal = Math.max(
    1,
    ...data.map((d) => Math.max(d.income, d.expense))
  )

  const chartWidth = 680
  const paddingLeft = 64
  const paddingRight = 16
  const paddingTop = 18
  const paddingBottom = 38
  const innerWidth = chartWidth - paddingLeft - paddingRight
  const innerHeight = height - paddingTop - paddingBottom
  const slotWidth = data.length > 0 ? innerWidth / data.length : innerWidth
  const barWidth = Math.max(6, Math.min(20, slotWidth * 0.3))

  const ticks = [0, 0.25, 0.5, 0.75, 1]
  const hoveredPoint = hoveredIdx !== null ? data[hoveredIdx] : null

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" />
            Pemasukan
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
            <span className="w-2.5 h-2.5 rounded-sm bg-rose-500 inline-block" />
            Pengeluaran
          </span>
        </div>

        <div className="text-slate-600 tabular-nums min-h-[18px]">
          {hoveredPoint ? (
            <span>
              <strong>{hoveredPoint.label}:</strong>{' '}
              <span className="text-emerald-700">+{formatRupiah(hoveredPoint.income)}</span>{' '}
              &bull;{' '}
              <span className="text-rose-600">-{formatRupiah(hoveredPoint.expense)}</span>
            </span>
          ) : (
            <span className="text-slate-400">Arahkan kursor ke batang untuk detail nominal</span>
          )}
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${chartWidth} ${height}`}
          className="w-full min-w-[460px] h-auto select-none"
          role="img"
          aria-label="Grafik Pemasukan dan Pengeluaran"
        >
          {ticks.map((ratio) => {
            const y = paddingTop + innerHeight * (1 - ratio)
            const tickValue = maxVal * ratio
            return (
              <g key={ratio}>
                <line
                  x1={paddingLeft}
                  y1={y}
                  x2={chartWidth - paddingRight}
                  y2={y}
                  stroke="#e2e8f0"
                  strokeDasharray={ratio === 0 ? undefined : '3 3'}
                />
                <text
                  x={paddingLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="10"
                  fill="#64748b"
                >
                  {formatCompactRupiah(tickValue)}
                </text>
              </g>
            )
          })}

          {data.map((point, index) => {
            const xCenter = paddingLeft + slotWidth * index + slotWidth / 2
            const incomeHeight = (point.income / maxVal) * innerHeight
            const expenseHeight = (point.expense / maxVal) * innerHeight
            const incomeY = paddingTop + innerHeight - incomeHeight
            const expenseY = paddingTop + innerHeight - expenseHeight
            const isHovered = hoveredIdx === index

            return (
              <g
                key={point.key}
                onMouseEnter={() => setHoveredIdx(index)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                <rect
                  x={paddingLeft + slotWidth * index}
                  y={paddingTop}
                  width={slotWidth}
                  height={innerHeight}
                  fill={isHovered ? '#f1f5f9' : 'transparent'}
                  rx={6}
                />

                <rect
                  x={xCenter - barWidth - 1.5}
                  y={incomeY}
                  width={barWidth}
                  height={Math.max(incomeHeight, point.income > 0 ? 2 : 0)}
                  rx={3}
                  fill="#10b981"
                />

                <rect
                  x={xCenter + 1.5}
                  y={expenseY}
                  width={barWidth}
                  height={Math.max(expenseHeight, point.expense > 0 ? 2 : 0)}
                  rx={3}
                  fill="#f43f5e"
                />

                <text
                  x={xCenter}
                  y={height - 12}
                  textAnchor="middle"
                  fontSize="10"
                  fill={isHovered ? '#0f172a' : '#64748b'}
                  fontWeight={isHovered ? 600 : 400}
                >
                  {point.label}
                </text>
              </g>
            )
          })}
        </svg>
      </div>
    </div>
  )
}
