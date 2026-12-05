-- ============================================================================
-- SmartMoney Database Schema for Supabase (PostgreSQL 17)
-- Migrated from SmartMoney Google Apps Script Web App specification
-- ============================================================================

-- 1. Private helper schema (not exposed via PostgREST / Data API)
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

-- ============================================================================
-- 2. Tables
-- ============================================================================

-- Pengguna -> profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null,
  role text not null default 'user' check (role in ('admin', 'user', 'parent')),
  onboarding_completed boolean not null default false,
  is_active boolean not null default true,
  is_archived boolean not null default false,
  last_active_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists profiles_email_lower_idx
  on public.profiles (lower(trim(email)))
  where not is_archived;

create index if not exists profiles_role_active_idx
  on public.profiles (role, is_active)
  where not is_archived;

-- Kategori -> categories
create table if not exists public.categories (
  id bigint generated always as identity primary key,
  name text not null,
  type text not null check (type in ('income', 'expense')),
  is_default boolean not null default false,
  is_archived boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists categories_active_unique_idx
  on public.categories (lower(trim(name)), type)
  where not is_archived;

create index if not exists categories_type_active_idx
  on public.categories (type)
  where not is_archived;

create index if not exists categories_created_by_idx
  on public.categories (created_by)
  where created_by is not null;

-- Transaksi -> transactions
create table if not exists public.transactions (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  tx_date date not null,
  type text not null check (type in ('income', 'expense')),
  amount bigint not null check (amount > 0),
  category_id bigint references public.categories(id) on delete restrict,
  category_name text not null,
  note text not null default '',
  is_archived boolean not null default false,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists transactions_user_active_date_idx
  on public.transactions (user_id, tx_date desc, id desc)
  where not is_archived;

create index if not exists transactions_user_type_date_idx
  on public.transactions (user_id, type, tx_date desc)
  where not is_archived;

create index if not exists transactions_category_id_idx
  on public.transactions (category_id)
  where category_id is not null;

-- Anggaran -> budgets
create table if not exists public.budgets (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  month text not null check (month ~ '^\d{4}-\d{2}$'),
  category_name text not null,
  limit_amount bigint not null check (limit_amount > 0),
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists budgets_active_unique_idx
  on public.budgets (user_id, month, lower(trim(category_name)))
  where not is_archived;

create index if not exists budgets_user_month_idx
  on public.budgets (user_id, month)
  where not is_archived;

-- Tabungan -> savings_goals
create table if not exists public.savings_goals (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  goal_name text not null,
  target_amount bigint not null check (target_amount > 0),
  collected_amount bigint not null default 0 check (collected_amount >= 0),
  target_date date,
  status text not null default 'Berjalan' check (status in ('Berjalan', 'Tercapai')),
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists savings_goals_user_active_idx
  on public.savings_goals (user_id, created_at desc)
  where not is_archived;

-- Log setoran tabungan -> savings_deposits
create table if not exists public.savings_deposits (
  id bigint generated always as identity primary key,
  goal_id bigint not null references public.savings_goals(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount bigint not null check (amount > 0),
  note text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists savings_deposits_goal_id_idx
  on public.savings_deposits (goal_id, created_at desc);

create index if not exists savings_deposits_user_id_idx
  on public.savings_deposits (user_id, created_at desc);

-- Izin -> parent_permissions
create table if not exists public.parent_permissions (
  id bigint generated always as identity primary key,
  child_id uuid not null references public.profiles(id) on delete cascade,
  parent_email text not null,
  is_archived boolean not null default false,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index if not exists parent_permissions_active_unique_idx
  on public.parent_permissions (child_id, lower(trim(parent_email)))
  where not is_archived;

create index if not exists parent_permissions_parent_email_idx
  on public.parent_permissions (lower(trim(parent_email)))
  where not is_archived;

-- ============================================================================
-- 3. Security Helper Functions in private schema
-- ============================================================================

create or replace function private.is_active_user()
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
      and is_active = true
      and is_archived = false
  );
$$;

create or replace function private.is_admin()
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
      and role = 'admin'
      and is_active = true
      and is_archived = false
  );
$$;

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

create or replace function private.is_parent_role()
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
      and role = 'parent'
      and is_active = true
      and is_archived = false
  );
$$;

create or replace function private.current_user_email()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select lower(trim(email))
  from public.profiles
  where id = (select auth.uid())
    and is_active = true
    and is_archived = false;
$$;

create or replace function private.is_parent_of(target_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles parent_p
    join public.parent_permissions perm
      on lower(trim(perm.parent_email)) = lower(trim(parent_p.email))
    where parent_p.id = (select auth.uid())
      and parent_p.role = 'parent'
      and parent_p.is_active = true
      and parent_p.is_archived = false
      and perm.child_id = target_user_id
      and perm.is_archived = false
  );
$$;

revoke all on function private.is_active_user() from public, anon;
revoke all on function private.is_admin() from public, anon;
revoke all on function private.is_user_role() from public, anon;
revoke all on function private.is_parent_role() from public, anon;
revoke all on function private.current_user_email() from public, anon;
revoke all on function private.is_parent_of(uuid) from public, anon;

grant execute on function private.is_active_user() to authenticated;
grant execute on function private.is_admin() to authenticated;
grant execute on function private.is_user_role() to authenticated;
grant execute on function private.is_parent_role() to authenticated;
grant execute on function private.current_user_email() to authenticated;
grant execute on function private.is_parent_of(uuid) to authenticated;

-- ============================================================================
-- 4. Triggers & Data Integrity
-- ============================================================================

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

drop trigger if exists categories_set_updated_at on public.categories;
create trigger categories_set_updated_at
  before update on public.categories
  for each row execute function private.set_updated_at();

drop trigger if exists transactions_set_updated_at on public.transactions;
create trigger transactions_set_updated_at
  before update on public.transactions
  for each row execute function private.set_updated_at();

drop trigger if exists budgets_set_updated_at on public.budgets;
create trigger budgets_set_updated_at
  before update on public.budgets
  for each row execute function private.set_updated_at();

drop trigger if exists savings_goals_set_updated_at on public.savings_goals;
create trigger savings_goals_set_updated_at
  before update on public.savings_goals
  for each row execute function private.set_updated_at();

-- Automatically compute savings goal status on insert/update
create or replace function private.sync_savings_goal_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.collected_amount >= new.target_amount then
    new.status := 'Tercapai';
  else
    new.status := 'Berjalan';
  end if;
  return new;
end;
$$;

drop trigger if exists savings_goals_sync_status on public.savings_goals;
create trigger savings_goals_sync_status
  before insert or update of collected_amount, target_amount on public.savings_goals
  for each row execute function private.sync_savings_goal_status();

-- Prevent normal authenticated users from escalating roles or mutating admin-managed columns
create or replace function private.protect_profile_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon') and current_setting('app.admin_rpc', true) is distinct from 'on' then
    new.email := old.email;
    new.is_active := old.is_active;
    new.is_archived := old.is_archived;

    if old.role = 'admin' or old.onboarding_completed = true then
      new.role := old.role;
      new.onboarding_completed := old.onboarding_completed;
    else
      if new.role not in ('user', 'parent') then
        raise exception 'Peran awal hanya dapat berupa user atau parent';
      end if;
      new.onboarding_completed := true;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect_columns on public.profiles;
create trigger profiles_protect_columns
  before update on public.profiles
  for each row execute function private.protect_profile_columns();

-- Normalize parent_permissions email & archived timestamp
create or replace function private.normalize_parent_permission()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.parent_email := lower(trim(new.parent_email));
  if new.is_archived = true and new.revoked_at is null then
    new.revoked_at := now();
  elsif new.is_archived = false then
    new.revoked_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists parent_permissions_normalize on public.parent_permissions;
create trigger parent_permissions_normalize
  before insert or update on public.parent_permissions
  for each row execute function private.normalize_parent_permission();

-- Set archived_at automatically on transactions
create or replace function private.sync_transaction_archived_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.is_archived = true and new.archived_at is null then
    new.archived_at := now();
  elsif new.is_archived = false then
    new.archived_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists transactions_sync_archived_at on public.transactions;
create trigger transactions_sync_archived_at
  before insert or update of is_archived on public.transactions
  for each row execute function private.sync_transaction_archived_at();

-- Handle new auth user registration (First user automatically becomes Admin)
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_count bigint;
  v_full_name text;
  v_email text;
  v_requested_role text;
  v_role text;
  v_onboarded boolean;
begin
  -- Serialize first-user check to avoid race condition
  perform pg_advisory_xact_lock(98421001);

  select count(*) into v_user_count from public.profiles;

  v_email := lower(trim(coalesce(new.email, '')));
  v_full_name := coalesce(
    nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
    nullif(trim(new.raw_user_meta_data->>'name'), ''),
    nullif(split_part(v_email, '@', 1), ''),
    'Pengguna SmartMoney'
  );

  v_requested_role := new.raw_user_meta_data->>'requested_role';

  if v_user_count = 0 then
    v_role := 'admin';
    v_onboarded := true;
  elsif v_requested_role in ('user', 'parent') then
    v_role := v_requested_role;
    v_onboarded := true;
  else
    -- OAuth users without explicit role pick during signup complete role selection on /onboarding
    v_role := 'user';
    v_onboarded := false;
  end if;

  insert into public.profiles (
    id,
    full_name,
    email,
    role,
    onboarding_completed,
    is_active,
    is_archived
  ) values (
    new.id,
    v_full_name,
    v_email,
    v_role,
    v_onboarded,
    true,
    false
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Keep profile email synced if auth email changes
create or replace function private.handle_user_email_updated()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is distinct from old.email then
    update public.profiles
    set email = lower(trim(coalesce(new.email, ''))),
        updated_at = now()
    where id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_email_updated on auth.users;
create trigger on_auth_user_email_updated
  after update of email on auth.users
  for each row execute function private.handle_user_email_updated();

-- ============================================================================
-- 5. Privileges & Row Level Security (RLS)
-- ============================================================================

grant usage on schema public to authenticated;

revoke all on public.profiles from public, anon, authenticated;
revoke all on public.categories from public, anon, authenticated;
revoke all on public.transactions from public, anon, authenticated;
revoke all on public.budgets from public, anon, authenticated;
revoke all on public.savings_goals from public, anon, authenticated;
revoke all on public.savings_deposits from public, anon, authenticated;
revoke all on public.parent_permissions from public, anon, authenticated;

grant select, update on public.profiles to authenticated;
grant select, insert, update on public.categories to authenticated;
grant select, insert, update on public.transactions to authenticated;
grant select, insert, update on public.budgets to authenticated;
grant select, insert, update on public.savings_goals to authenticated;
grant select, insert on public.savings_deposits to authenticated;
grant select, insert, update on public.parent_permissions to authenticated;

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.transactions enable row level security;
alter table public.budgets enable row level security;
alter table public.savings_goals enable row level security;
alter table public.savings_deposits enable row level security;
alter table public.parent_permissions enable row level security;

-- profiles policies
drop policy if exists "profiles_select_own_or_admin_or_parent" on public.profiles;
create policy "profiles_select_own_or_admin_or_parent"
  on public.profiles
  for select
  to authenticated
  using (
    (select auth.uid()) = id
    or (select private.is_admin())
    or (select private.is_parent_of(id))
  );

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles
  for update
  to authenticated
  using (
    (select auth.uid()) = id
    and is_active = true
    and is_archived = false
  )
  with check (
    (select auth.uid()) = id
  );

-- categories policies
drop policy if exists "categories_select_active_users" on public.categories;
create policy "categories_select_active_users"
  on public.categories
  for select
  to authenticated
  using (
    (select private.is_active_user())
  );

drop policy if exists "categories_insert_admin" on public.categories;
create policy "categories_insert_admin"
  on public.categories
  for insert
  to authenticated
  with check (
    (select private.is_admin())
  );

drop policy if exists "categories_update_admin" on public.categories;
create policy "categories_update_admin"
  on public.categories
  for update
  to authenticated
  using (
    (select private.is_admin())
  )
  with check (
    (select private.is_admin())
  );

-- transactions policies (Admin explicitly excluded per spec)
drop policy if exists "transactions_select_owner_or_parent" on public.transactions;
create policy "transactions_select_owner_or_parent"
  on public.transactions
  for select
  to authenticated
  using (
    ((select auth.uid()) = user_id and (select private.is_active_user()))
    or (select private.is_parent_of(user_id))
  );

drop policy if exists "transactions_insert_owner" on public.transactions;
create policy "transactions_insert_owner"
  on public.transactions
  for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and (select private.is_user_role())
  );

drop policy if exists "transactions_update_owner" on public.transactions;
create policy "transactions_update_owner"
  on public.transactions
  for update
  to authenticated
  using (
    (select auth.uid()) = user_id
    and (select private.is_user_role())
  )
  with check (
    (select auth.uid()) = user_id
    and (select private.is_user_role())
  );

-- budgets policies
drop policy if exists "budgets_select_owner_or_parent" on public.budgets;
create policy "budgets_select_owner_or_parent"
  on public.budgets
  for select
  to authenticated
  using (
    ((select auth.uid()) = user_id and (select private.is_active_user()))
    or (select private.is_parent_of(user_id))
  );

drop policy if exists "budgets_insert_owner" on public.budgets;
create policy "budgets_insert_owner"
  on public.budgets
  for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and (select private.is_user_role())
  );

drop policy if exists "budgets_update_owner" on public.budgets;
create policy "budgets_update_owner"
  on public.budgets
  for update
  to authenticated
  using (
    (select auth.uid()) = user_id
    and (select private.is_user_role())
  )
  with check (
    (select auth.uid()) = user_id
    and (select private.is_user_role())
  );

-- savings_goals policies
drop policy if exists "savings_goals_select_owner_or_parent" on public.savings_goals;
create policy "savings_goals_select_owner_or_parent"
  on public.savings_goals
  for select
  to authenticated
  using (
    ((select auth.uid()) = user_id and (select private.is_active_user()))
    or (select private.is_parent_of(user_id))
  );

drop policy if exists "savings_goals_insert_owner" on public.savings_goals;
create policy "savings_goals_insert_owner"
  on public.savings_goals
  for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and (select private.is_user_role())
  );

drop policy if exists "savings_goals_update_owner" on public.savings_goals;
create policy "savings_goals_update_owner"
  on public.savings_goals
  for update
  to authenticated
  using (
    (select auth.uid()) = user_id
    and (select private.is_user_role())
  )
  with check (
    (select auth.uid()) = user_id
    and (select private.is_user_role())
  );

-- savings_deposits policies
drop policy if exists "savings_deposits_select_owner_or_parent" on public.savings_deposits;
create policy "savings_deposits_select_owner_or_parent"
  on public.savings_deposits
  for select
  to authenticated
  using (
    ((select auth.uid()) = user_id and (select private.is_active_user()))
    or (select private.is_parent_of(user_id))
  );

drop policy if exists "savings_deposits_insert_owner" on public.savings_deposits;
create policy "savings_deposits_insert_owner"
  on public.savings_deposits
  for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and (select private.is_user_role())
  );

-- parent_permissions policies
drop policy if exists "parent_permissions_select_child_or_parent" on public.parent_permissions;
create policy "parent_permissions_select_child_or_parent"
  on public.parent_permissions
  for select
  to authenticated
  using (
    ((select auth.uid()) = child_id and (select private.is_active_user()))
    or (
      lower(trim(parent_email)) = (select private.current_user_email())
      and (select private.is_parent_role())
    )
  );

drop policy if exists "parent_permissions_insert_child" on public.parent_permissions;
create policy "parent_permissions_insert_child"
  on public.parent_permissions
  for insert
  to authenticated
  with check (
    (select auth.uid()) = child_id
    and (select private.is_user_role())
  );

drop policy if exists "parent_permissions_update_child" on public.parent_permissions;
create policy "parent_permissions_update_child"
  on public.parent_permissions
  for update
  to authenticated
  using (
    (select auth.uid()) = child_id
    and (select private.is_user_role())
  )
  with check (
    (select auth.uid()) = child_id
    and (select private.is_user_role())
  );

-- ============================================================================
-- 6. Application RPC Functions (strictly verified auth.uid() & roles)
-- ============================================================================

-- Atomic savings deposit (note: does NOT automatically create an expense transaction)
create or replace function public.deposit_savings(
  p_goal_id bigint,
  p_amount bigint,
  p_note text default ''
)
returns public.savings_goals
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_goal public.savings_goals;
begin
  if v_user_id is null or not (select private.is_user_role()) then
    raise exception 'Akses ditolak: hanya Pengguna aktif yang dapat menyetor tabungan';
  end if;

  if p_amount is null or p_amount <= 0 then
    raise exception 'Nominal setoran harus lebih dari Rp0';
  end if;

  update public.savings_goals
  set collected_amount = collected_amount + p_amount,
      updated_at = now()
  where id = p_goal_id
    and user_id = v_user_id
    and is_archived = false
  returning * into v_goal;

  if not found then
    raise exception 'Target tabungan tidak ditemukan atau sudah diarsipkan';
  end if;

  insert into public.savings_deposits (goal_id, user_id, amount, note)
  values (p_goal_id, v_user_id, p_amount, coalesce(trim(p_note), ''));

  return v_goal;
end;
$$;

revoke all on function public.deposit_savings(bigint, bigint, text) from public, anon;
grant execute on function public.deposit_savings(bigint, bigint, text) to authenticated;

-- Admin summary RPC: returns account list + aggregate transaction count ONLY (no amounts, categories, or details)
create or replace function public.admin_get_accounts_summary()
returns table (
  id uuid,
  full_name text,
  email text,
  role text,
  onboarding_completed boolean,
  is_active boolean,
  is_archived boolean,
  last_active_at timestamptz,
  created_at timestamptz,
  total_transactions bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not (select private.is_admin()) then
    raise exception 'Akses ditolak: hanya Admin aktif yang dapat melihat ringkasan akun';
  end if;

  return query
  select
    p.id,
    p.full_name,
    p.email,
    p.role,
    p.onboarding_completed,
    p.is_active,
    p.is_archived,
    p.last_active_at,
    p.created_at,
    coalesce(t.tx_count, 0)::bigint as total_transactions
  from public.profiles p
  left join (
    select tx.user_id, count(*)::bigint as tx_count
    from public.transactions tx
    where tx.is_archived = false
    group by tx.user_id
  ) t on t.user_id = p.id
  order by p.created_at asc;
end;
$$;

revoke all on function public.admin_get_accounts_summary() from public, anon;
grant execute on function public.admin_get_accounts_summary() to authenticated;

-- Admin account activation/archival RPC (cannot deactivate/archive own admin account)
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
  v_updated public.profiles;
begin
  if v_admin_id is null or not (select private.is_admin()) then
    raise exception 'Akses ditolak: hanya Admin aktif yang dapat mengelola status akun';
  end if;

  if p_target_user_id = v_admin_id then
    raise exception 'Admin tidak dapat menonaktifkan atau mengarsipkan akun sendiri';
  end if;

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

  return v_updated;
end;
$$;

revoke all on function public.admin_set_account_status(uuid, boolean, boolean) from public, anon;
grant execute on function public.admin_set_account_status(uuid, boolean, boolean) to authenticated;

-- ============================================================================
-- 7. Default Category Seeds (idempotent)
-- ============================================================================

insert into public.categories (name, type, is_default)
values
  ('Uang Saku', 'income', true),
  ('Gaji / Upah', 'income', true),
  ('Hadiah / Bonus', 'income', true),
  ('Hasil Usaha', 'income', true),
  ('Lainnya', 'income', true),
  ('Makanan & Minuman', 'expense', true),
  ('Pendidikan', 'expense', true),
  ('Transportasi', 'expense', true),
  ('Belanja', 'expense', true),
  ('Hiburan', 'expense', true),
  ('Tagihan & Pulsa', 'expense', true),
  ('Kesehatan', 'expense', true),
  ('Lainnya', 'expense', true)
on conflict do nothing;
