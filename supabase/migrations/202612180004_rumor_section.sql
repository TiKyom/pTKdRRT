alter table public.news
  drop constraint if exists news_category_check;

update public.news
set category =
  case
    when category = 'Foro' then 'Foro'
    else 'Portada'
  end;

alter table public.news
  add constraint news_category_check
  check (category in ('Portada', 'Foro'));

alter table public.comments
  alter column user_id drop not null,
  add column if not exists is_anonymous boolean not null default false,
  add column if not exists image_url text;

revoke all on table public.comments from anon, authenticated;
grant select (id, news_id, author_name, body, created_at, status, moderated_at, moderated_by, is_anonymous, image_url)
  on table public.comments to anon, authenticated;
grant insert (news_id, user_id, author_name, body, is_anonymous, image_url)
  on table public.comments to anon, authenticated;
grant update (status, moderated_at, moderated_by)
  on table public.comments to authenticated;
grant delete on table public.comments to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'rumor-images',
  'rumor-images',
  true,
  8388608,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Rumor images are publicly readable" on storage.objects;
create policy "Rumor images are publicly readable"
on storage.objects for select
to anon, authenticated
using (bucket_id = 'rumor-images');

drop policy if exists "Readers can upload images for rumors" on storage.objects;
create policy "Readers can upload images for rumors"
on storage.objects for insert
to anon, authenticated
with check (bucket_id = 'rumor-images');
