-- Patch: Izinkan Admin juga mencatat & mengelola data keuangan pribadinya sendiri
-- (Privasi transaksi pengguna lain tetap 100% terisolasi oleh RLS user_id = auth.uid())

create or replace function private.is_user_role()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role in ('user', 'admin')
      and is_active = true
      and is_archived = false
  );
$$;
