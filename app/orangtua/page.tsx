import { Suspense } from 'react'
import { requireActiveProfile } from '@/lib/auth'
import { fetchAuthorizedChildren, fetchUserFinanceBundle } from '@/lib/queries'
import { getCurrentMonthKey, getTodayIsoDate } from '@/lib/format'
import { createClient } from '@/lib/supabase/server'
import type { CategoryRow } from '@/lib/database.types'
import AppShell from '@/components/layout/AppShell'
import PageSkeleton from '@/components/layout/PageSkeleton'
import ParentDashboardClient, { type ChildBundle } from '@/components/parent/ParentDashboardClient'

async function OrangTuaContent() {
  const profile = await requireActiveProfile({
    allowedRoles: ['parent'],
  })
  const supabase = await createClient()

  const [children, catRes] = await Promise.all([
    fetchAuthorizedChildren(),
    supabase
      .from('categories')
      .select('*')
      .eq('is_archived', false)
      .order('type')
      .order('name'),
  ])

  const bundles: ChildBundle[] = await Promise.all(
    children.map(async (child) => {
      const childData = await fetchUserFinanceBundle(child.id)
      return {
        child,
        transactions: childData.transactions,
        budgets: childData.budgets,
        savingsGoals: childData.savingsGoals,
      }
    })
  )

  return (
    <AppShell
      profile={profile}
      title="Pantauan Laporan Anak"
      subtitle="Akses hanya-baca untuk memantau perkembangan pemasukan, anggaran, dan tabungan anak."
    >
      <ParentDashboardClient
        parentEmail={profile.email}
        bundles={bundles}
        categories={(catRes.data ?? []) as CategoryRow[]}
        referenceDateIso={getTodayIsoDate()}
        currentMonthKey={getCurrentMonthKey()}
      />
    </AppShell>
  )
}

export default function OrangTuaPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <OrangTuaContent />
    </Suspense>
  )
}
