import { Suspense } from 'react'
import { requireActiveProfile } from '@/lib/auth'
import { fetchUserFinanceBundle } from '@/lib/queries'
import { getTodayIsoDate } from '@/lib/format'
import AppShell from '@/components/layout/AppShell'
import PageSkeleton from '@/components/layout/PageSkeleton'
import TransactionEntryPanel from '@/components/transactions/TransactionEntryPanel'

async function PengeluaranContent() {
  const profile = await requireActiveProfile({
    allowedRoles: ['user', 'admin'],
  })
  const bundle = await fetchUserFinanceBundle(profile.id)

  return (
    <AppShell
      profile={profile}
      title="Pengeluaran"
      subtitle="Catat belanja, makanan, pendidikan, atau transportasi dengan cek anggaran otomatis."
    >
      <TransactionEntryPanel
        userId={profile.id}
        type="expense"
        categories={bundle.categories}
        initialTransactions={bundle.transactions}
        budgets={bundle.budgets}
        initialDate={getTodayIsoDate()}
      />
    </AppShell>
  )
}

export default function PengeluaranPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PengeluaranContent />
    </Suspense>
  )
}
