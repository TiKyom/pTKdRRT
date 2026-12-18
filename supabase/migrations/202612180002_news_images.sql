alter table public.news
  add column if not exists image_url text,
  add column if not exists image_width integer,
  add column if not exists image_height integer;

alter table public.news
  drop constraint if exists news_image_dimensions_check;

alter table public.news
  add constraint news_image_dimensions_check
  check (
    (image_width is null and image_height is null)
    or (image_width between 1 and 12000 and image_height between 1 and 12000)
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'news-images',
  'news-images',
  true,
  8388608,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "News images are publicly readable" on storage.objects;
create policy "News images are publicly readable"
on storage.objects for select
to anon, authenticated
using (bucket_id = 'news-images');

drop policy if exists "Administrators can upload news images" on storage.objects;
create policy "Administrators can upload news images"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'news-images'
  and ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
);

drop policy if exists "Administrators can update news images" on storage.objects;
create policy "Administrators can update news images"
on storage.objects for update
to authenticated
using (
  bucket_id = 'news-images'
  and ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
)
with check (
  bucket_id = 'news-images'
  and ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
);

drop policy if exists "Administrators can delete news images" on storage.objects;
create policy "Administrators can delete news images"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'news-images'
  and ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
);
