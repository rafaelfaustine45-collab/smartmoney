import { Suspense } from 'react'
import { requireActiveProfile } from '@/lib/auth'
import { fetchUserFinanceBundle } from '@/lib/queries'
import { getCurrentMonthKey, getTodayIsoDate } from '@/lib/format'
import AppShell from '@/components/layout/AppShell'
import PageSkeleton from '@/components/layout/PageSkeleton'
import ReportDashboard from '@/components/reports/ReportDashboard'

async function LaporanContent() {
  const profile = await requireActiveProfile({
    allowedRoles: ['user', 'admin'],
  })
  const bundle = await fetchUserFinanceBundle(profile.id)

  return (
    <AppShell
      profile={profile}
      title="Laporan & Grafik"
      subtitle="Analisis arus kas harian (14 hari), mingguan (8 minggu), dan bulanan (6 bulan) serta ekspor Excel/PDF."
    >
      <ReportDashboard
        ownerName={profile.full_name}
        transactions={bundle.transactions}
        referenceDateIso={getTodayIsoDate()}
        currentMonthKey={getCurrentMonthKey()}
      />
    </AppShell>
  )
}

export default function LaporanPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <LaporanContent />
    </Suspense>
  )
}
