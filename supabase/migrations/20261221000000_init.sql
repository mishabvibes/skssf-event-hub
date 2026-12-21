-- Only people listed here can add or change content. Visitors can read and react.
create table public.admins (
  user_id uuid primary key references auth.users on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.admins where user_id = (select auth.uid())) $$;

create table public.events (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (length(title) between 1 and 200),
  subtitle text,
  starts_at timestamptz not null,
  venue text,
  map_url text check (map_url ~* '^https?://'),
  cover jsonb,
  theme_color text not null default '#0a4c9d' check (theme_color ~ '^#[0-9a-fA-F]{6}$'),
  accent_color text not null default '#ffe600' check (accent_color ~ '^#[0-9a-fA-F]{6}$'),
  live_url text check (live_url ~* '^https?://'),
  is_live boolean not null default false,
  full_video_url text check (full_video_url ~* '^https?://'),
  published boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events on delete cascade,
  type text not null check (type in ('poster','album','quote','youtube','video','link','text','speeches')),
  title text,
  body text,
  speaker text,
  url text check (url ~* '^https?://'),
  media jsonb not null default '[]',  -- [{path, thumb, og, w, h, kind}]
  items jsonb not null default '[]',  -- speeches: [{name, url}]
  pinned boolean not null default false,
  position double precision not null default 0,
  published boolean not null default false,
  created_at timestamptz not null default now()
);
create index posts_event_order on public.posts (event_id, pinned desc, position);

alter table public.events enable row level security;
alter table public.posts enable row level security;

create policy "read published events" on public.events for select
  using (published or (select public.is_admin()));
create policy "admin writes events" on public.events for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "read published posts" on public.posts for select
  using ((select public.is_admin()) or (published and exists (
    select 1 from public.events e where e.id = event_id and e.published)));
create policy "admin writes posts" on public.posts for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- One reaction per visitor per post. Visitors see only their own row; totals come from a function.
create table public.reactions (
  post_id uuid not null references public.posts on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null check (kind in ('heart','like','dua')),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
alter table public.reactions enable row level security;

create policy "see own reactions" on public.reactions for select to authenticated
  using (user_id = (select auth.uid()));
create policy "add own reaction" on public.reactions for insert to authenticated
  with check (user_id = (select auth.uid())
    and exists (select 1 from public.posts p where p.id = post_id and p.published));
create policy "change own reaction" on public.reactions for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid())
    and exists (select 1 from public.posts p where p.id = post_id and p.published));
create policy "remove own reaction" on public.reactions for delete to authenticated
  using (user_id = (select auth.uid()));

create function public.reaction_counts(p_event uuid)
returns table (post_id uuid, kind text, total bigint)
language sql stable security definer set search_path = ''
as $$
  select r.post_id, r.kind, count(*)
  from public.reactions r
  join public.posts p on p.id = r.post_id
  join public.events e on e.id = p.event_id
  where p.event_id = p_event and p.published and e.published
  group by r.post_id, r.kind
$$;

-- Runs with the caller's rights, so row level security still limits it to admins.
create function public.reorder_posts(ids uuid[]) returns void
language sql security invoker set search_path = ''
as $$
  update public.posts p set position = o.n
  from unnest(ids) with ordinality as o(id, n) where p.id = o.id
$$;

grant select on public.events, public.posts to anon, authenticated;
grant insert, update, delete on public.events, public.posts to authenticated;
grant select, insert, update, delete on public.reactions to authenticated;
grant execute on function public.reaction_counts(uuid) to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.reorder_posts(uuid[]) to authenticated;
grant all on public.admins, public.events, public.posts, public.reactions to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 52428800,
  array['image/webp','image/jpeg','image/png','video/mp4','video/webm']);

create policy "admin lists media" on storage.objects for select to authenticated
  using (bucket_id = 'media' and (select public.is_admin()));
create policy "admin uploads media" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (select public.is_admin()));
create policy "admin updates media" on storage.objects for update to authenticated
  using (bucket_id = 'media' and (select public.is_admin()));
create policy "admin deletes media" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (select public.is_admin()));
