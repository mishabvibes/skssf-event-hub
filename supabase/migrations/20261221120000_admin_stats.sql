-- Totals for the admin dashboard. Visitors' individual reactions stay private.
create function public.admin_stats() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return jsonb_build_object(
    'storage_bytes', (select coalesce(sum((metadata->>'size')::bigint), 0) from storage.objects where bucket_id = 'media'),
    'by_kind', (select coalesce(jsonb_object_agg(kind, n), '{}') from (select kind, count(*) n from public.reactions group by kind) k),
    'by_post', (select coalesce(jsonb_object_agg(post_id, n), '{}') from (select post_id, count(*) n from public.reactions group by post_id) p),
    'daily', (
      select jsonb_agg(jsonb_build_object('day', d::date, 'total',
        (select count(*) from public.reactions r where (r.created_at at time zone 'Asia/Kolkata')::date = d::date)) order by d)
      from generate_series((now() at time zone 'Asia/Kolkata')::date - 13, (now() at time zone 'Asia/Kolkata')::date, interval '1 day') d)
  );
end
$$;
revoke execute on function public.admin_stats() from public, anon;
grant execute on function public.admin_stats() to authenticated;
