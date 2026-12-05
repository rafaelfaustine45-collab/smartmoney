import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { getAuthSession } from '@/lib/auth'
import OnboardingForm from '@/components/auth/OnboardingForm'

async function OnboardingContent() {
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
  if (session.status === 'ready') {
    if (session.profile.role === 'admin') redirect('/admin')
    if (session.profile.role === 'parent') redirect('/orangtua')
    redirect('/')
  }

  return (
    <OnboardingForm
      userId={session.profile.id}
      initialName={session.profile.full_name}
      email={session.profile.email}
    />
  )
}

export default function OnboardingPage() {
  return (
    <main className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <Suspense
        fallback={
          <div className="max-w-lg w-full h-96 bg-white rounded-3xl border border-slate-200 animate-pulse" />
        }
      >
        <OnboardingContent />
      </Suspense>
    </main>
  )
}
