'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  PiggyBank,
  PlusCircle,
  Coins,
  Archive,
  CheckCircle2,
  Loader2,
  AlertCircle,
  Info,
  X,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import type { SavingsDepositRow, SavingsGoalRow } from '@/lib/database.types'
import { formatDateId, formatDateTimeId, formatRupiah, parseIntegerRupiah } from '@/lib/format'

export default function SavingsManager({
  userId,
  initialGoals,
  initialDeposits,
}: {
  userId: string
  initialGoals: SavingsGoalRow[]
  initialDeposits: SavingsDepositRow[]
}) {
  const router = useRouter()

  const [goals, setGoals] = useState<SavingsGoalRow[]>(initialGoals)
  const [deposits, setDeposits] = useState<SavingsDepositRow[]>(initialDeposits)

  const [goalName, setGoalName] = useState('')
  const [targetRaw, setTargetRaw] = useState('')
  const [targetDate, setTargetDate] = useState('')
  const [creating, setCreating] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const [depositGoal, setDepositGoal] = useState<SavingsGoalRow | null>(null)
  const [depositRaw, setDepositRaw] = useState('')
  const [depositNote, setDepositNote] = useState('')
  const [depositing, setDepositing] = useState(false)
  const [depositErr, setDepositErr] = useState<string | null>(null)

  async function handleCreateGoal(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setErrorMsg(null)
    setSuccessMsg(null)

    const targetAmount = parseIntegerRupiah(targetRaw)
    if (goalName.trim().length < 2) {
      setErrorMsg('Nama target minimal 2 karakter.')
      return
    }
    if (targetAmount <= 0) {
      setErrorMsg('Nominal target harus lebih dari Rp0.')
      return
    }

    setCreating(true)
    const supabase = createClient()
    const { data, error } = await supabase
      .from('savings_goals')
      .insert({
        user_id: userId,
        goal_name: goalName.trim(),
        target_amount: targetAmount,
        target_date: targetDate || null,
      })
      .select('*')
      .single()

    if (error || !data) {
      setErrorMsg(error?.message ?? 'Gagal menyimpan target tabungan.')
      setCreating(false)
      return
    }

    setGoals([data as SavingsGoalRow, ...goals])
    setGoalName('')
    setTargetRaw('')
    setTargetDate('')
    setSuccessMsg(`Target tabungan "${(data as SavingsGoalRow).goal_name}" berhasil dibuat.`)
    setCreating(false)
    router.refresh()
  }

  async function handleDepositSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!depositGoal) return
    setDepositErr(null)

    const amount = parseIntegerRupiah(depositRaw)
    if (amount <= 0) {
      setDepositErr('Nominal setoran harus lebih dari Rp0.')
      return
    }

    setDepositing(true)
    const supabase = createClient()
    const { data, error } = await supabase.rpc('deposit_savings', {
      p_goal_id: depositGoal.id,
      p_amount: amount,
      p_note: depositNote.trim(),
    })

    if (error || !data) {
      setDepositErr(error?.message ?? 'Setoran gagal disimpan.')
      setDepositing(false)
      return
    }

    const updatedGoal = data as SavingsGoalRow
    setGoals(goals.map((g) => (g.id === updatedGoal.id ? updatedGoal : g)))

    const { data: latestDeposits } = await supabase
      .from('savings_deposits')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(100)

    if (latestDeposits) {
      setDeposits(latestDeposits as SavingsDepositRow[])
    }
    setSuccessMsg(
      `Berhasil menyetor ${formatRupiah(amount)} ke "${updatedGoal.goal_name}" (${updatedGoal.status}).`
    )
    setDepositGoal(null)
    setDepositRaw('')
    setDepositNote('')
    setDepositing(false)
    router.refresh()
  }

  async function handleArchiveGoal(goalId: number) {
    const supabase = createClient()
    const { error } = await supabase
      .from('savings_goals')
      .update({ is_archived: true })
      .eq('id', goalId)

    if (!error) {
      setGoals(goals.filter((g) => g.id !== goalId))
      router.refresh()
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-2.5 rounded-2xl border border-sky-200 bg-sky-50/70 p-4 text-xs sm:text-sm text-sky-900">
        <Info className="w-4 h-4 shrink-0 mt-0.5 text-sky-600" />
        <span>
          <strong>Catatan SmartMoney:</strong> Setoran tabungan dicatat khusus pada progres target
          tabungan dan <strong>tidak otomatis mengurangi/menjadi pengeluaran</strong> di daftar
          transaksi.
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 lg:sticky lg:top-6">
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                <PiggyBank className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">Target Tabungan Baru</h2>
                <p className="text-xs text-slate-500">Tetapkan tujuan &amp; mulai menabung</p>
              </div>
            </div>

            {errorMsg && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{successMsg}</span>
              </div>
            )}

            <form onSubmit={handleCreateGoal} className="space-y-4">
              <div>
                <label htmlFor="goalName" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Nama Target
                </label>
                <input
                  id="goalName"
                  type="text"
                  required
                  value={goalName}
                  onChange={(e) => setGoalName(e.target.value)}
                  placeholder="Contoh: Sepatu Baru / Dana Darurat"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div>
                <label htmlFor="goalTarget" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Target Nominal (Rp)
                </label>
                <input
                  id="goalTarget"
                  type="text"
                  inputMode="numeric"
                  required
                  value={targetRaw}
                  onChange={(e) => {
                    const num = parseIntegerRupiah(e.target.value)
                    setTargetRaw(num > 0 ? num.toLocaleString('id-ID') : '')
                  }}
                  placeholder="Contoh: 200.000"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-semibold tabular-nums text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div>
                <label htmlFor="goalDate" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Tanggal Target (Opsional)
                </label>
                <input
                  id="goalDate"
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <button
                type="submit"
                disabled={creating}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors disabled:opacity-60 cursor-pointer"
              >
                {creating ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <PlusCircle className="w-4 h-4" />
                    <span>Buat Target Tabungan</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-4">
          {goals.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
              Belum ada target tabungan aktif. Buat target pertama Anda di sebelah kiri.
            </div>
          ) : (
            goals.map((goal) => {
              const pct =
                goal.target_amount > 0
                  ? Math.min(100, Math.round((goal.collected_amount / goal.target_amount) * 100))
                  : 0
              const achieved = goal.status === 'Tercapai'

              return (
                <div
                  key={goal.id}
                  className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-3.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900">{goal.goal_name}</h3>
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            achieved
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-sky-50 text-sky-700 border border-sky-200'
                          }`}
                        >
                          {goal.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        {goal.target_date
                          ? `Target tanggal: ${formatDateId(goal.target_date)}`
                          : 'Tanpa tenggat waktu'}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setDepositGoal(goal)
                          setDepositErr(null)
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors cursor-pointer"
                      >
                        <Coins className="w-3.5 h-3.5" />
                        <span>Setor</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleArchiveGoal(goal.id)}
                        title="Arsipkan target"
                        className="rounded-xl border border-slate-200 p-2 text-slate-400 hover:text-rose-600 hover:border-rose-200 transition-colors cursor-pointer"
                      >
                        <Archive className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        achieved ? 'bg-emerald-500' : 'bg-sky-500'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="text-slate-700">
                      Terkumpul <strong>{formatRupiah(goal.collected_amount)}</strong> /{' '}
                      {formatRupiah(goal.target_amount)}
                    </span>
                    <span className="font-semibold text-slate-900">{pct}%</span>
                  </div>
                </div>
              )
            })
          )}

          {deposits.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-900">Riwayat Setoran Terakhir</h3>
              </div>
              <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
                {deposits.slice(0, 15).map((dep) => {
                  const target = goals.find((g) => g.id === dep.goal_id)
                  return (
                    <div
                      key={dep.id}
                      className="px-5 py-3 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-800 truncate">
                          {target?.goal_name ?? `Target #${dep.goal_id}`}
                        </p>
                        <p className="text-slate-500 truncate">
                          {formatDateTimeId(dep.created_at)}
                          {dep.note ? ` • ${dep.note}` : ''}
                        </p>
                      </div>
                      <span className="font-bold text-emerald-600 tabular-nums shrink-0">
                        +{formatRupiah(dep.amount)}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal Setor */}
      {depositGoal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 shadow-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Setor ke Tabungan</h3>
              <button
                type="button"
                onClick={() => setDepositGoal(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-slate-600">
              Target: <strong className="text-slate-900">{depositGoal.goal_name}</strong> (
              {formatRupiah(depositGoal.collected_amount)} /{' '}
              {formatRupiah(depositGoal.target_amount)})
            </p>

            {depositErr && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                {depositErr}
              </div>
            )}

            <form onSubmit={handleDepositSubmit} className="space-y-4">
              <div>
                <label htmlFor="depositAmount" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Nominal Setoran (Rp)
                </label>
                <input
                  id="depositAmount"
                  type="text"
                  inputMode="numeric"
                  required
                  value={depositRaw}
                  onChange={(e) => {
                    const num = parseIntegerRupiah(e.target.value)
                    setDepositRaw(num > 0 ? num.toLocaleString('id-ID') : '')
                  }}
                  placeholder="Contoh: 50.000"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold tabular-nums focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div>
                <label htmlFor="depositNote" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Catatan (Opsional)
                </label>
                <input
                  id="depositNote"
                  type="text"
                  value={depositNote}
                  onChange={(e) => setDepositNote(e.target.value)}
                  placeholder="Contoh: Sisihkan uang saku"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDepositGoal(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={depositing}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
                >
                  {depositing ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  <span>Konfirmasi Setor</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
