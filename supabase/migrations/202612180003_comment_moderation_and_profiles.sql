alter table public.comments
  add column if not exists status text not null default 'visible'
    check (status in ('visible', 'hidden', 'deleted')),
  add column if not exists moderated_at timestamptz,
  add column if not exists moderated_by uuid references auth.users (id);

create table if not exists public.reader_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now()
);

alter table public.reader_profiles enable row level security;

revoke all on table public.reader_profiles from anon, authenticated;
grant select on table public.reader_profiles to anon, authenticated;

drop policy if exists "Reader profiles are publicly readable" on public.reader_profiles;
create policy "Reader profiles are publicly readable"
on public.reader_profiles for select
to anon, authenticated
using (true);

create or replace function public.handle_new_reader()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.reader_profiles (user_id, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1))
  )
  on conflict (user_id) do update
  set display_name = excluded.display_name;
  return new;
end;
$$;

revoke all on function public.handle_new_reader() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert or update of raw_user_meta_data on auth.users
for each row execute function public.handle_new_reader();

insert into public.reader_profiles (user_id, display_name)
select
  id,
  coalesce(raw_user_meta_data->>'display_name', split_part(email, '@', 1))
from auth.users
on conflict (user_id) do update
set display_name = excluded.display_name;

create or replace view public.news_comment_counts
with (security_invoker = true)
as
select news_id, count(*)::integer as comment_count
from public.comments
where status = 'visible'
group by news_id;

grant select (id, news_id, author_name, body, created_at, status, moderated_at, moderated_by)
on table public.comments to anon, authenticated;

drop policy if exists "Administrators can moderate comments" on public.comments;
create policy "Administrators can moderate comments"
on public.comments for update
to authenticated
using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Administrators can hard-delete comments" on public.comments;
create policy "Administrators can hard-delete comments"
on public.comments for delete
to authenticated
using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
