import { Suspense } from 'react'
import { requireActiveProfile } from '@/lib/auth'
import { fetchUserFinanceBundle } from '@/lib/queries'
import AppShell from '@/components/layout/AppShell'
import PageSkeleton from '@/components/layout/PageSkeleton'
import SavingsManager from '@/components/savings/SavingsManager'

async function TabunganContent() {
  const profile = await requireActiveProfile({
    allowedRoles: ['user', 'admin'],
  })
  const bundle = await fetchUserFinanceBundle(profile.id)

  return (
    <AppShell
      profile={profile}
      title="Target Tabungan"
      subtitle="Buat target impian, setor tabungan secara berkala, dan pantau status Berjalan/Tercapai."
    >
      <SavingsManager
        userId={profile.id}
        initialGoals={bundle.savingsGoals}
        initialDeposits={bundle.savingsDeposits}
      />
    </AppShell>
  )
}

export default function TabunganPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TabunganContent />
    </Suspense>
  )
}
