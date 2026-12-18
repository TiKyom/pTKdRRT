create table if not exists public.rumors (
  id uuid primary key default gen_random_uuid(),
  body text not null check (char_length(btrim(body)) between 1 and 5000),
  image_url text,
  status text not null default 'visible'
    check (status in ('visible', 'hidden', 'deleted')),
  moderated_at timestamptz,
  moderated_by uuid references auth.users (id),
  created_at timestamptz not null default now()
);

create index if not exists rumors_created_at_idx
  on public.rumors (created_at desc);

alter table public.rumors enable row level security;

revoke all on table public.rumors from anon, authenticated;
grant select on table public.rumors to anon, authenticated;
grant insert (body, image_url) on table public.rumors to anon, authenticated;
grant update (status, moderated_at, moderated_by) on table public.rumors to authenticated;
grant delete on table public.rumors to authenticated;

drop policy if exists "Rumors are publicly readable" on public.rumors;
create policy "Rumors are publicly readable"
on public.rumors for select
to anon, authenticated
using (
  status = 'visible'
  or (
    ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
  )
);

drop policy if exists "Anyone can publish a rumor" on public.rumors;
create policy "Anyone can publish a rumor"
on public.rumors for insert
to anon, authenticated
with check (
  char_length(btrim(body)) between 1 and 5000
  and status = 'visible'
);

drop policy if exists "Administrators can moderate rumors" on public.rumors;
create policy "Administrators can moderate rumors"
on public.rumors for update
to authenticated
using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Administrators can delete rumors" on public.rumors;
create policy "Administrators can delete rumors"
on public.rumors for delete
to authenticated
using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

alter table public.news
  drop constraint if exists news_category_check;

delete from public.news
where category = 'Rumores';

alter table public.news
  add constraint news_category_check
  check (category in ('Portada', 'Foro'));
