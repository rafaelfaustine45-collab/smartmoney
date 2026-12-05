import { Suspense } from 'react'
import { requireActiveProfile } from '@/lib/auth'
import { fetchUserFinanceBundle } from '@/lib/queries'
import AppShell from '@/components/layout/AppShell'
import PageSkeleton from '@/components/layout/PageSkeleton'
import ProfileAndPermissionsManager from '@/components/profile/ProfileAndPermissionsManager'

async function ProfilContent() {
  const profile = await requireActiveProfile()
  const bundle =
    profile.role !== 'parent'
      ? await fetchUserFinanceBundle(profile.id)
      : { parentPermissions: [] }

  return (
    <AppShell
      profile={profile}
      title={profile.role !== 'parent' ? 'Profil & Izin Orang Tua' : 'Profil Akun'}
      subtitle="Kelola informasi akun, keamanan kata sandi, dan hak pantau orang tua."
    >
      <ProfileAndPermissionsManager
        profile={profile}
        initialPermissions={bundle.parentPermissions}
      />
    </AppShell>
  )
}

export default function ProfilPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProfilContent />
    </Suspense>
  )
}
