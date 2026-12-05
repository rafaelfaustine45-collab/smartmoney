import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

function getExternalBaseUrl(request: Request): string {
  const { origin } = new URL(request.url)
  const forwardedHost = request.headers.get('x-forwarded-host')
  const forwardedProto = request.headers.get('x-forwarded-proto') ?? 'https'
  const isLocalEnv = process.env.NODE_ENV === 'development'

  if (!isLocalEnv && forwardedHost) {
    return `${forwardedProto}://${forwardedHost}`
  }
  return origin
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const code = searchParams.get('code')
  let next = searchParams.get('next') ?? '/'

  if (!next.startsWith('/') || next.startsWith('//')) {
    next = '/'
  }

  const baseUrl = getExternalBaseUrl(request)

  if (code) {
    const supabase = await createClient()
    const { data, error } = await supabase.auth.exchangeCodeForSession(code)

    if (!error) {
      if (next === '/' && data?.user?.id) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('role, onboarding_completed')
          .eq('id', data.user.id)
          .maybeSingle()

        if (profile) {
          if (!profile.onboarding_completed) {
            next = '/onboarding'
          } else if (profile.role === 'admin') {
            next = '/admin'
          } else if (profile.role === 'parent') {
            next = '/orangtua'
          }
        }
      }

      return NextResponse.redirect(`${baseUrl}${next}`)
    }
  }

  return NextResponse.redirect(`${baseUrl}/auth/error`)
}
