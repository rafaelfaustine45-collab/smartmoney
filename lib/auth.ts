import 'server-only'
import { io } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import type { ProfileRow } from '@/lib/database.types'

export type AuthSessionResult =
  | { status: 'unauthenticated' }
  | { status: 'schema_missing'; userId: string; email: string; errorMessage: string }
  | { status: 'inactive'; profile: ProfileRow }
  | { status: 'needs_onboarding'; profile: ProfileRow }
  | { status: 'ready'; profile: ProfileRow }

export function getDefaultLandingPath(role: ProfileRow['role']): string {
  if (role === 'admin') return '/admin'
  if (role === 'parent') return '/orangtua'
  return '/'
}

export async function getAuthSession(): Promise<AuthSessionResult> {
  await io()
  const supabase = await createClient()
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims()

  const sub = claimsData?.claims?.sub
  const claimEmail =
    typeof claimsData?.claims?.email === 'string' ? claimsData.claims.email : ''

  if (claimsError || !sub) {
    return { status: 'unauthenticated' }
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', sub)
    .maybeSingle()

  if (profileError) {
    const code = profileError.code ?? ''
    if (code === '42P01' || code === 'PGRST205' || profileError.message.includes('profiles')) {
      return {
        status: 'schema_missing',
        userId: sub,
        email: claimEmail,
        errorMessage: profileError.message,
      }
    }
    throw new Error(`Gagal memuat profil pengguna: ${profileError.message}`)
  }

  if (!profile) {
    const { data: userData } = await supabase.auth.getUser()
    if (!userData?.user) {
      return { status: 'unauthenticated' }
    }
    return {
      status: 'schema_missing',
      userId: userData.user.id,
      email: userData.user.email ?? claimEmail,
      errorMessage:
        'Profil akun belum terbentuk. Pastikan migrasi SQL SmartMoney sudah dijalankan di Supabase.',
    }
  }

  if (!profile.is_active || profile.is_archived) {
    return { status: 'inactive', profile }
  }

  if (!profile.onboarding_completed) {
    return { status: 'needs_onboarding', profile }
  }

  const lastActiveMs = new Date(profile.last_active_at).getTime()
  if (Number.isNaN(lastActiveMs) || Date.now() - lastActiveMs > 5 * 60 * 1000) {
    await supabase
      .from('profiles')
      .update({ last_active_at: new Date().toISOString() })
      .eq('id', profile.id)
  }

  return { status: 'ready', profile }
}

export async function requireActiveProfile(options?: {
  allowedRoles?: ProfileRow['role'][]
}): Promise<ProfileRow> {
  const session = await getAuthSession()

  if (session.status === 'unauthenticated') {
    redirect('/login')
  }
  if (session.status === 'schema_missing') {
    redirect('/setup-database')
  }
  if (session.status === 'inactive') {
    redirect('/nonaktif')
  }
  if (session.status === 'needs_onboarding') {
    redirect('/onboarding')
  }

  const { profile } = session

  if (options?.allowedRoles && !options.allowedRoles.includes(profile.role)) {
    redirect(getDefaultLandingPath(profile.role))
  }

  return profile
}
