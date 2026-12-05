-- ============================================================================
-- Patch 0003: Admin Manajemen Web (Tips Hemat Global, Role RPC, Audit, Stats)
-- ============================================================================

-- Pastikan Admin juga bisa menggunakan fitur keuangan pribadinya sendiri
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

-- 1. Tips Hemat Global yang dikelola Admin
create table if not exists public.saving_tips (
  id bigint generated always as identity primary key,
  title text not null,
  body text not null,
  tone text not null default 'emerald' check (tone in ('emerald', 'amber', 'sky')),
  is_active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists saving_tips_set_updated_at on public.saving_tips;
create trigger saving_tips_set_updated_at
  before update on public.saving_tips
  for each row execute function private.set_updated_at();

grant select, insert, update on public.saving_tips to authenticated;

alter table public.saving_tips enable row level security;

drop policy if exists "saving_tips_select_active_or_admin" on public.saving_tips;
create policy "saving_tips_select_active_or_admin"
  on public.saving_tips
  for select
  to authenticated
  using (
    (is_active = true and (select private.is_active_user()))
    or (select private.is_admin())
  );

drop policy if exists "saving_tips_insert_admin" on public.saving_tips;
create policy "saving_tips_insert_admin"
  on public.saving_tips
  for insert
  to authenticated
  with check ((select private.is_admin()));

drop policy if exists "saving_tips_update_admin" on public.saving_tips;
create policy "saving_tips_update_admin"
  on public.saving_tips
  for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

insert into public.saving_tips (title, body, tone, is_active)
select v.title, v.body, v.tone, true
from (
  values
    ('Catat pengeluaran kecil setiap hari', 'Jajan dan biaya transportasi kecil sering tidak terasa, namun cepat menumpuk jika tidak dicatat saat itu juga.', 'sky'),
    ('Pisahkan dana tabungan di awal', 'Saat menerima uang saku atau gaji, langsung sisihkan sebagian ke Target Tabungan sebelum dibelanjakan.', 'emerald')
) as v(title, body, tone)
where not exists (select 1 from public.saving_tips);

-- 2. Log Aktivitas Admin
create table if not exists public.admin_audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles(id) on delete set null,
  actor_email text not null,
  action text not null,
  target_label text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists admin_audit_logs_created_idx
  on public.admin_audit_logs (created_at desc);

grant select, insert on public.admin_audit_logs to authenticated;

alter table public.admin_audit_logs enable row level security;

drop policy if exists "admin_audit_logs_select_admin" on public.admin_audit_logs;
create policy "admin_audit_logs_select_admin"
  on public.admin_audit_logs
  for select
  to authenticated
  using ((select private.is_admin()));

drop policy if exists "admin_audit_logs_insert_admin" on public.admin_audit_logs;
create policy "admin_audit_logs_insert_admin"
  on public.admin_audit_logs
  for insert
  to authenticated
  with check ((select private.is_admin()));

-- 3. RPC ubah peran akun + catat log audit
create or replace function public.admin_set_user_role(
  p_target_user_id uuid,
  p_new_role text
)
returns public.profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_id uuid := (select auth.uid());
  v_admin_email text;
  v_updated public.profiles;
begin
  if v_admin_id is null or not (select private.is_admin()) then
    raise exception 'Akses ditolak: hanya Admin aktif yang dapat mengubah peran akun';
  end if;

  if p_target_user_id = v_admin_id then
    raise exception 'Admin tidak dapat mengubah peran akun sendiri';
  end if;

  if p_new_role not in ('admin', 'user', 'parent') then
    raise exception 'Peran tidak valid';
  end if;

  select email into v_admin_email from public.profiles where id = v_admin_id;

  perform set_config('app.admin_rpc', 'on', true);

  update public.profiles
  set role = p_new_role,
      onboarding_completed = true,
      updated_at = now()
  where id = p_target_user_id
  returning * into v_updated;

  if not found then
    raise exception 'Akun pengguna tidak ditemukan';
  end if;

  insert into public.admin_audit_logs (actor_id, actor_email, action, target_label)
  values (
    v_admin_id,
    coalesce(v_admin_email, 'admin'),
    'Ubah peran menjadi ' || p_new_role,
    v_updated.email
  );

  return v_updated;
end;
$$;

revoke all on function public.admin_set_user_role(uuid, text) from public, anon;
grant execute on function public.admin_set_user_role(uuid, text) to authenticated;

-- Perbarui admin_set_account_status agar juga mencatat log audit
create or replace function public.admin_set_account_status(
  p_target_user_id uuid,
  p_is_active boolean,
  p_is_archived boolean
)
returns public.profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_id uuid := (select auth.uid());
  v_admin_email text;
  v_updated public.profiles;
begin
  if v_admin_id is null or not (select private.is_admin()) then
    raise exception 'Akses ditolak: hanya Admin aktif yang dapat mengelola status akun';
  end if;

  if p_target_user_id = v_admin_id then
    raise exception 'Admin tidak dapat menonaktifkan atau mengarsipkan akun sendiri';
  end if;

  select email into v_admin_email from public.profiles where id = v_admin_id;

  perform set_config('app.admin_rpc', 'on', true);

  update public.profiles
  set is_active = coalesce(p_is_active, is_active),
      is_archived = coalesce(p_is_archived, is_archived),
      updated_at = now()
  where id = p_target_user_id
  returning * into v_updated;

  if not found then
    raise exception 'Akun pengguna tidak ditemukan';
  end if;

  insert into public.admin_audit_logs (actor_id, actor_email, action, target_label)
  values (
    v_admin_id,
    coalesce(v_admin_email, 'admin'),
    case
      when v_updated.is_archived then 'Arsipkan akun'
      when v_updated.is_active then 'Aktifkan akun'
      else 'Nonaktifkan akun'
    end,
    v_updated.email
  );

  return v_updated;
end;
$$;

-- 4. RPC Statistik aktivitas harian 14 hari (agregat, tanpa rincian nominal)
create or replace function public.admin_get_web_activity_stats()
returns table (
  day date,
  new_users bigint,
  tx_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not (select private.is_admin()) then
    raise exception 'Akses ditolak: hanya Admin aktif yang dapat melihat statistik aktivitas web';
  end if;

  return query
  with days as (
    select generate_series(
      (current_date - interval '13 days')::date,
      current_date,
      interval '1 day'
    )::date as d
  ),
  u_counts as (
    select created_at::date as d, count(*)::bigint as cnt
    from public.profiles
    where created_at::date >= (current_date - interval '13 days')::date
    group by 1
  ),
  tx_counts as (
    select created_at::date as d, count(*)::bigint as cnt
    from public.transactions
    where not is_archived
      and created_at::date >= (current_date - interval '13 days')::date
    group by 1
  )
  select
    days.d as day,
    coalesce(u_counts.cnt, 0)::bigint as new_users,
    coalesce(tx_counts.cnt, 0)::bigint as tx_count
  from days
  left join u_counts on u_counts.d = days.d
  left join tx_counts on tx_counts.d = days.d
  order by days.d asc;
end;
$$;

revoke all on function public.admin_get_web_activity_stats() from public, anon;
grant execute on function public.admin_get_web_activity_stats() to authenticated;

-- 5. RPC ubah data anggota lengkap (nama, peran, status) + catat log audit
create or replace function public.admin_update_member(
  p_target_user_id uuid,
  p_full_name text,
  p_role text,
  p_is_active boolean,
  p_is_archived boolean default false
)
returns public.profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_id uuid := (select auth.uid());
  v_admin_email text;
  v_updated public.profiles;
begin
  if v_admin_id is null or not (select private.is_admin()) then
    raise exception 'Akses ditolak: hanya Admin aktif yang dapat mengubah data anggota';
  end if;

  if p_role not in ('admin', 'user', 'parent') then
    raise exception 'Peran tidak valid';
  end if;

  if length(trim(coalesce(p_full_name, ''))) < 2 then
    raise exception 'Nama lengkap minimal 2 karakter';
  end if;

  if p_target_user_id = v_admin_id then
    if p_role <> 'admin' or p_is_active = false or p_is_archived = true then
      raise exception 'Admin tidak dapat menurunkan peran atau menonaktifkan akun sendiri';
    end if;
  end if;

  select email into v_admin_email from public.profiles where id = v_admin_id;

  perform set_config('app.admin_rpc', 'on', true);

  update public.profiles
  set full_name = trim(p_full_name),
      role = p_role,
      onboarding_completed = true,
      is_active = coalesce(p_is_active, is_active),
      is_archived = coalesce(p_is_archived, is_archived),
      updated_at = now()
  where id = p_target_user_id
  returning * into v_updated;

  if not found then
    raise exception 'Anggota tidak ditemukan';
  end if;

  insert into public.admin_audit_logs (actor_id, actor_email, action, target_label)
  values (
    v_admin_id,
    coalesce(v_admin_email, 'admin'),
    'Ubah anggota (' || v_updated.role || ', ' || case when v_updated.is_active then 'aktif' else 'nonaktif' end || ')',
    v_updated.email
  );

  return v_updated;
end;
$$;

revoke all on function public.admin_update_member(uuid, text, text, boolean, boolean) from public, anon;
grant execute on function public.admin_update_member(uuid, text, text, boolean, boolean) to authenticated;
