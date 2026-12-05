import { type EmailOtpType } from '@supabase/supabase-js'
import { type NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const token_hash = searchParams.get('token_hash')
  const type = searchParams.get('type') as EmailOtpType | null
  let next = searchParams.get('next') ?? '/'

  if (!next.startsWith('/') || next.startsWith('//')) {
    next = '/'
  }

  const redirectTo = request.nextUrl.clone()
  redirectTo.searchParams.delete('token_hash')
  redirectTo.searchParams.delete('type')
  redirectTo.searchParams.delete('next')

  if (token_hash && type) {
    const supabase = await createClient()
    const { data, error } = await supabase.auth.verifyOtp({
      type,
      token_hash,
    })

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

      const forwardedHost = request.headers.get('x-forwarded-host')
      const forwardedProto = request.headers.get('x-forwarded-proto') ?? 'https'
      if (process.env.NODE_ENV !== 'development' && forwardedHost) {
        return NextResponse.redirect(`${forwardedProto}://${forwardedHost}${next}`)
      }

      redirectTo.pathname = next
      return NextResponse.redirect(redirectTo)
    }
  }

  redirectTo.pathname = '/auth/error'
  return NextResponse.redirect(redirectTo)
}
