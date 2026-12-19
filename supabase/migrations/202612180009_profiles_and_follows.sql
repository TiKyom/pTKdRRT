alter table public.reader_profiles
  add column if not exists handle text,
  add column if not exists bio text,
  add column if not exists avatar_url text,
  add column if not exists avatar_width integer,
  add column if not exists avatar_height integer,
  add column if not exists banner_url text,
  add column if not exists banner_width integer,
  add column if not exists banner_height integer,
  add column if not exists updated_at timestamptz not null default now();

alter table public.reader_profiles
  drop constraint if exists reader_profiles_bio_check,
  add constraint reader_profiles_bio_check
  check (bio is null or char_length(btrim(bio)) <= 300);

alter table public.reader_profiles
  drop constraint if exists reader_profiles_handle_check,
  add constraint reader_profiles_handle_check
  check (
    handle is null
    or handle ~ '^[a-zA-Z0-9_]{3,30}$'
  );

alter table public.reader_profiles
  drop constraint if exists reader_profiles_banner_dimensions_check,
  add constraint reader_profiles_banner_dimensions_check
  check (
    (banner_width is null and banner_height is null)
    or (
      banner_width between 1 and 12000
      and banner_height between 1 and 12000
    )
  );

create unique index if not exists reader_profiles_handle_unique
  on public.reader_profiles (handle)
  where handle is not null;

update public.reader_profiles
set handle = coalesce(
  handle,
  lower(regexp_replace(display_name, '[^a-zA-Z0-9]+', '_', 'g'))
)
where handle is null;

create or replace function public.handle_new_reader()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  public_name text;
begin
  public_name := coalesce(
    new.raw_user_meta_data->>'display_name',
    split_part(new.email, '@', 1)
  );
  insert into public.reader_profiles (user_id, display_name, handle)
  values (
    new.id,
    public_name,
    lower(regexp_replace(public_name, '[^a-zA-Z0-9]+', '_', 'g'))
  )
  on conflict (user_id) do update
  set display_name = excluded.display_name;
  return new;
end;
$$;

drop policy if exists "Users can update their own reader profile" on public.reader_profiles;
create policy "Users can update their own reader profile"
on public.reader_profiles for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

grant update (display_name, handle, bio, avatar_url, avatar_width, avatar_height, banner_url, banner_width, banner_height, updated_at)
  on table public.reader_profiles to authenticated;

create table if not exists public.user_follows (
  follower_id uuid not null references auth.users (id) on delete cascade,
  following_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

alter table public.user_follows enable row level security;

revoke all on table public.user_follows from anon, authenticated;
grant select on table public.user_follows to anon, authenticated;
grant insert (follower_id, following_id) on table public.user_follows to authenticated;
grant delete on table public.user_follows to authenticated;

drop policy if exists "Follows are publicly readable" on public.user_follows;
create policy "Follows are publicly readable"
on public.user_follows for select
to anon, authenticated
using (true);

drop policy if exists "Users follow and unfollow other users" on public.user_follows;
create policy "Users follow and unfollow other users"
on public.user_follows for insert
to authenticated
with check (
  follower_id = (select auth.uid())
  and follower_id <> following_id
);

drop policy if exists "Users remove their own follows" on public.user_follows;
create policy "Users remove their own follows"
on public.user_follows for delete
to authenticated
using (follower_id = (select auth.uid()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'profile-images',
  'profile-images',
  true,
  8388608,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Profile images are publicly readable" on storage.objects;
create policy "Profile images are publicly readable"
on storage.objects for select
to anon, authenticated
using (bucket_id = 'profile-images');

drop policy if exists "Users upload their profile image" on storage.objects;
create policy "Users upload their profile image"
on storage.objects for insert
to authenticated
with check (bucket_id = 'profile-images');

grant select (id, news_id, user_id, author_name, body, created_at, status, moderated_at, moderated_by, is_anonymous, image_url)
  on table public.comments to anon, authenticated;
