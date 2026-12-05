import { Suspense } from 'react'
import { requireActiveProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import type {
  AdminAccountSummary,
  AdminAuditLogRow,
  CategoryRow,
  SavingTipRow,
  WebActivityPoint,
} from '@/lib/database.types'
import AppShell from '@/components/layout/AppShell'
import PageSkeleton from '@/components/layout/PageSkeleton'
import AdminDashboardClient, { type AdminTabKey } from '@/components/admin/AdminDashboardClient'

function parseTab(raw: string | undefined): AdminTabKey {
  if (raw === 'users' || raw === 'content' || raw === 'audit') {
    return raw
  }
  return 'overview'
}

async function AdminContent({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>
}) {
  const [profile, resolvedSearch] = await Promise.all([
    requireActiveProfile({ allowedRoles: ['admin'] }),
    searchParams,
  ])

  const activeTab = parseTab(resolvedSearch.tab)
  const supabase = await createClient()

  const [accRes, catRes, tipsRes, auditRes, activityRes] = await Promise.all([
    supabase.rpc('admin_get_accounts_summary'),
    supabase.from('categories').select('*').order('type').order('name'),
    supabase.from('saving_tips').select('*').order('created_at', { ascending: false }),
    supabase
      .from('admin_audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50),
    supabase.rpc('admin_get_web_activity_stats'),
  ])

  const schemaMissingExtras = Boolean(
    tipsRes.error || auditRes.error || activityRes.error
  )

  return (
    <AppShell
      profile={profile}
      activeAdminTab={activeTab}
      title="Pusat Manajemen Web"
      subtitle="Kelola pengguna, peran, kategori, tips hemat, dan log aktivitas situs."
    >
      <AdminDashboardClient
        currentAdminId={profile.id}
        currentAdminEmail={profile.email}
        activeTab={activeTab}
        initialAccounts={(accRes.data ?? []) as AdminAccountSummary[]}
        initialCategories={(catRes.data ?? []) as CategoryRow[]}
        initialTips={(tipsRes.data ?? []) as SavingTipRow[]}
        initialAuditLogs={(auditRes.data ?? []) as AdminAuditLogRow[]}
        activityStats={(activityRes.data ?? []) as WebActivityPoint[]}
        schemaMissingExtras={schemaMissingExtras}
      />
    </AppShell>
  )
}

export default function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>
}) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AdminContent searchParams={searchParams} />
    </Suspense>
  )
}
