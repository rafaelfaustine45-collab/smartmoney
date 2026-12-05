import { Suspense } from 'react'
import { requireActiveProfile } from '@/lib/auth'
import { fetchUserFinanceBundle } from '@/lib/queries'
import AppShell from '@/components/layout/AppShell'
import PageSkeleton from '@/components/layout/PageSkeleton'
import TransactionHistoryManager from '@/components/transactions/TransactionHistoryManager'

async function RiwayatContent() {
  const profile = await requireActiveProfile({
    allowedRoles: ['user', 'admin'],
  })
  const bundle = await fetchUserFinanceBundle(profile.id)

  return (
    <AppShell
      profile={profile}
      title="Riwayat Transaksi"
      subtitle="Cari, filter tanggal/kategori, ubah, atau arsipkan catatan transaksi."
    >
      <TransactionHistoryManager
        categories={bundle.categories}
        initialTransactions={bundle.transactions}
      />
    </AppShell>
  )
}

export default function RiwayatPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <RiwayatContent />
    </Suspense>
  )
}
