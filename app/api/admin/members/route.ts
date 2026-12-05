import { NextResponse } from 'next/server'
import { createClient as createSupabaseJsClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import type { Database, UserRole } from '@/lib/database.types'

async function verifyActiveAdmin() {
  const supabase = await createClient()
  const { data: claimsData, error: claimsErr } = await supabase.auth.getClaims()
  const adminId = claimsData?.claims?.sub

  if (claimsErr || !adminId) {
    return { error: NextResponse.json({ error: 'Tidak terautentikasi.' }, { status: 401 }) }
  }

  const { data: adminProfile } = await supabase
    .from('profiles')
    .select('id, email, role, is_active, is_archived')
    .eq('id', adminId)
    .maybeSingle()

  if (
    !adminProfile ||
    adminProfile.role !== 'admin' ||
    !adminProfile.is_active ||
    adminProfile.is_archived
  ) {
    return {
      error: NextResponse.json(
        { error: 'Akses ditolak: hanya Admin aktif yang dapat mengelola anggota.' },
        { status: 403 }
      ),
    }
  }

  return { supabase, adminProfile }
}

function getSecretKey(): string | null {
  const key =
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    ''
  return key.length > 0 ? key : null
}

export async function POST(request: Request) {
  const authCheck = await verifyActiveAdmin()
  if ('error' in authCheck) return authCheck.error
  const { supabase, adminProfile } = authCheck

  let body: {
    fullName?: string
    email?: string
    password?: string
    role?: UserRole
  }

  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Format data tidak valid.' }, { status: 400 })
  }

  const fullName = String(body.fullName ?? '').trim()
  const email = String(body.email ?? '').trim().toLowerCase()
  const password = String(body.password ?? '')
  const role: UserRole =
    body.role === 'admin' || body.role === 'parent' ? body.role : 'user'

  if (fullName.length < 2) {
    return NextResponse.json({ error: 'Nama lengkap minimal 2 karakter.' }, { status: 400 })
  }
  if (!email || !email.includes('@')) {
    return NextResponse.json({ error: 'Alamat email tidak valid.' }, { status: 400 })
  }
  if (password.length < 6) {
    return NextResponse.json({ error: 'Kata sandi minimal 6 karakter.' }, { status: 400 })
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
  const secretKey = getSecretKey()

  let createdUserId: string | null = null
  let needsEmailConfirmation = false

  if (secretKey) {
    const adminClient = createSupabaseJsClient<Database>(url, secretKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    const { data, error } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: fullName,
        requested_role: role === 'parent' ? 'parent' : 'user',
      },
    })

    if (error || !data.user) {
      return NextResponse.json(
        { error: error?.message ?? 'Gagal membuat akun anggota.' },
        { status: 400 }
      )
    }

    createdUserId = data.user.id
  } else {
    const statelessClient = createSupabaseJsClient<Database>(url, publishableKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    const { origin } = new URL(request.url)
    const forwardedHost = request.headers.get('x-forwarded-host')
    const forwardedProto = request.headers.get('x-forwarded-proto') ?? 'https'
    const baseUrl =
      process.env.NODE_ENV !== 'development' && forwardedHost
        ? `${forwardedProto}://${forwardedHost}`
        : origin

    const { data, error } = await statelessClient.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${baseUrl}/auth/callback`,
        data: {
          full_name: fullName,
          requested_role: role === 'parent' ? 'parent' : 'user',
        },
      },
    })

    if (error || !data.user) {
      return NextResponse.json(
        { error: error?.message ?? 'Gagal mendaftarkan anggota baru.' },
        { status: 400 }
      )
    }

    if (Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      return NextResponse.json(
        { error: 'Email tersebut sudah terdaftar sebelumnya.' },
        { status: 409 }
      )
    }

    createdUserId = data.user.id
    needsEmailConfirmation = !data.session
  }

  if (createdUserId && role === 'admin') {
    await supabase.rpc('admin_set_user_role', {
      p_target_user_id: createdUserId,
      p_new_role: 'admin',
    })
  }

  await supabase.from('admin_audit_logs').insert({
    actor_id: adminProfile.id,
    actor_email: adminProfile.email,
    action: `Tambah anggota baru (${role})`,
    target_label: email,
  })

  const { data: accounts } = await supabase.rpc('admin_get_accounts_summary')
  const createdSummary =
    (accounts ?? []).find((a) => a.id === createdUserId) ?? null

  return NextResponse.json({
    member: createdSummary,
    needsEmailConfirmation,
  })
}

export async function DELETE(request: Request) {
  const authCheck = await verifyActiveAdmin()
  if ('error' in authCheck) return authCheck.error
  const { supabase, adminProfile } = authCheck

  const { searchParams } = new URL(request.url)
  const targetUserId = searchParams.get('id') ?? ''
  const permanent = searchParams.get('permanent') === 'true'

  if (!targetUserId) {
    return NextResponse.json({ error: 'ID anggota wajib diisi.' }, { status: 400 })
  }
  if (targetUserId === adminProfile.id) {
    return NextResponse.json(
      { error: 'Admin tidak dapat menghapus akun miliknya sendiri.' },
      { status: 400 }
    )
  }

  const { data: targetProfile } = await supabase
    .from('profiles')
    .select('id, email')
    .eq('id', targetUserId)
    .maybeSingle()

  if (!targetProfile) {
    return NextResponse.json({ error: 'Anggota tidak ditemukan.' }, { status: 404 })
  }

  if (permanent) {
    const secretKey = getSecretKey()
    if (!secretKey) {
      return NextResponse.json(
        {
          error:
            'Hapus permanen dari Supabase Auth membutuhkan SUPABASE_SECRET_KEY di .env.local. Gunakan "Arsipkan Anggota" untuk menghapus dari daftar aktif tanpa kehilangan integritas data.',
        },
        { status: 400 }
      )
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
    const adminClient = createSupabaseJsClient<Database>(url, secretKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    const { error: deleteErr } = await adminClient.auth.admin.deleteUser(targetUserId)
    if (deleteErr) {
      return NextResponse.json({ error: deleteErr.message }, { status: 400 })
    }

    await supabase.from('admin_audit_logs').insert({
      actor_id: adminProfile.id,
      actor_email: adminProfile.email,
      action: 'Hapus anggota permanen',
      target_label: targetProfile.email,
    })

    return NextResponse.json({ mode: 'deleted' })
  }

  const { data, error } = await supabase.rpc('admin_set_account_status', {
    p_target_user_id: targetUserId,
    p_is_active: false,
    p_is_archived: true,
  })

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message ?? 'Gagal mengarsipkan anggota.' },
      { status: 400 }
    )
  }

  return NextResponse.json({ mode: 'archived', member: data })
}
