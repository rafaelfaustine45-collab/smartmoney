import { Suspense } from 'react'
import { requireActiveProfile } from '@/lib/auth'
import { fetchUserFinanceBundle } from '@/lib/queries'
import { getCurrentMonthKey } from '@/lib/format'
import AppShell from '@/components/layout/AppShell'
import PageSkeleton from '@/components/layout/PageSkeleton'
import BudgetManager from '@/components/budgets/BudgetManager'

async function AnggaranContent() {
  const profile = await requireActiveProfile({
    allowedRoles: ['user', 'admin'],
  })
  const bundle = await fetchUserFinanceBundle(profile.id)

  return (
    <AppShell
      profile={profile}
      title="Anggaran Bulanan"
      subtitle="Tetapkan batas pengeluaran per bulan & kategori dengan notifikasi 80% dan 100%."
    >
      <BudgetManager
        userId={profile.id}
        categories={bundle.categories}
        initialBudgets={bundle.budgets}
        transactions={bundle.transactions}
        initialMonth={getCurrentMonthKey()}
      />
    </AppShell>
  )
}

export default function AnggaranPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AnggaranContent />
    </Suspense>
  )
}
