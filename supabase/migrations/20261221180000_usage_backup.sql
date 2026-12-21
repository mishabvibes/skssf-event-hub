-- How much of the free plan is used. Only two totals, so the daily check can call it with the
-- publishable key and no secret key has to be stored on GitHub.
create function public.usage() returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'db_bytes', (select sum(pg_catalog.pg_database_size(oid)) from pg_catalog.pg_database),
    'storage_bytes', (select coalesce(sum((metadata->>'size')::bigint), 0) from storage.objects)
  )
$$;
revoke execute on function public.usage() from public;
grant execute on function public.usage() to anon, authenticated, service_role;

-- Every table in one consistent snapshot, for the admin panel's button and scripts/backup.mjs.
create function public.backup_data() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not (public.is_admin() or coalesce(auth.role(), '') = 'service_role') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'events', (select coalesce(jsonb_agg(e order by e.created_at), '[]') from public.events e),
    'posts', (select coalesce(jsonb_agg(p order by p.created_at), '[]') from public.posts p),
    'reactions', (select coalesce(jsonb_agg(r order by r.created_at), '[]') from public.reactions r),
    'admins', (select coalesce(jsonb_agg(u.email order by a.created_at), '[]')
      from public.admins a join auth.users u on u.id = a.user_id)
  );
end
$$;
revoke execute on function public.backup_data() from public, anon;
grant execute on function public.backup_data() to authenticated, service_role;

-- A reaction belongs to an anonymous visitor. In a new project that visitor does not exist yet,
-- so add them back first. Reactions already there are kept as they are.
create function public.restore_reactions(rows jsonb) returns integer
language plpgsql security definer set search_path = ''
as $$
declare added integer;
begin
  -- The login server cannot read null in these text columns, so they are set to ''.
  insert into auth.users (instance_id, id, aud, role, is_anonymous, raw_app_meta_data, raw_user_meta_data,
    confirmation_token, recovery_token, email_change_token_new, email_change, created_at, updated_at)
  select '00000000-0000-0000-0000-000000000000', r.user_id, 'authenticated', 'authenticated', true, '{}', '{}',
    '', '', '', '', min(r.created_at), now()
  from jsonb_populate_recordset(null::public.reactions, rows) r
  group by r.user_id
  on conflict (id) do nothing;

  insert into public.reactions (post_id, user_id, kind, created_at)
  select r.post_id, r.user_id, r.kind, r.created_at
  from jsonb_populate_recordset(null::public.reactions, rows) r
  on conflict (post_id, user_id) do nothing;
  get diagnostics added = row_count;
  return added;
end
$$;
revoke execute on function public.restore_reactions(jsonb) from public, anon, authenticated;
grant execute on function public.restore_reactions(jsonb) to service_role;
