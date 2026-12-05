-- ============================================================================
-- Patch 0004: Admin Manajemen Anggota CRUD (admin_update_member RPC)
-- ============================================================================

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
