import { Suspense } from 'react'
import { requireActiveProfile } from '@/lib/auth'
import { fetchUserFinanceBundle } from '@/lib/queries'
import { getTodayIsoDate } from '@/lib/format'
import AppShell from '@/components/layout/AppShell'
import PageSkeleton from '@/components/layout/PageSkeleton'
import TransactionEntryPanel from '@/components/transactions/TransactionEntryPanel'

async function PemasukanContent() {
  const profile = await requireActiveProfile({
    allowedRoles: ['user', 'admin'],
  })
  const bundle = await fetchUserFinanceBundle(profile.id)

  return (
    <AppShell
      profile={profile}
      title="Pemasukan"
      subtitle="Catat uang saku, gaji, bonus, atau pemasukan lainnya secara otomatis ke saldo."
    >
      <TransactionEntryPanel
        userId={profile.id}
        type="income"
        categories={bundle.categories}
        initialTransactions={bundle.transactions}
        budgets={bundle.budgets}
        initialDate={getTodayIsoDate()}
      />
    </AppShell>
  )
}

export default function PemasukanPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PemasukanContent />
    </Suspense>
  )
}
