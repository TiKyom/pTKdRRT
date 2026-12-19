create table if not exists public.forum_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  author_name text not null check (char_length(btrim(author_name)) between 2 and 100),
  body text not null check (char_length(btrim(body)) between 1 and 5000),
  image_url text,
  image_width integer,
  image_height integer,
  status text not null default 'visible'
    check (status in ('visible', 'hidden', 'deleted')),
  moderated_at timestamptz,
  moderated_by uuid references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.forum_replies (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.forum_posts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  author_name text not null check (char_length(btrim(author_name)) between 2 and 100),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  image_url text,
  image_width integer,
  image_height integer,
  status text not null default 'visible'
    check (status in ('visible', 'hidden', 'deleted')),
  moderated_at timestamptz,
  moderated_by uuid references auth.users (id),
  created_at timestamptz not null default now()
);

alter table public.forum_posts
  drop constraint if exists forum_posts_image_dimensions_check,
  add constraint forum_posts_image_dimensions_check
  check (
    (image_width is null and image_height is null)
    or (image_width between 1 and 12000 and image_height between 1 and 12000)
  );

alter table public.forum_replies
  drop constraint if exists forum_replies_image_dimensions_check,
  add constraint forum_replies_image_dimensions_check
  check (
    (image_width is null and image_height is null)
    or (image_width between 1 and 12000 and image_height between 1 and 12000)
  );

create index if not exists forum_posts_created_at_idx
  on public.forum_posts (created_at desc);
create index if not exists forum_replies_post_created_at_idx
  on public.forum_replies (post_id, created_at asc);

drop trigger if exists forum_posts_set_updated_at on public.forum_posts;
create trigger forum_posts_set_updated_at
before update on public.forum_posts
for each row execute function public.set_updated_at();

alter table public.forum_posts enable row level security;
alter table public.forum_replies enable row level security;

revoke all on table public.forum_posts from anon, authenticated;
revoke all on table public.forum_replies from anon, authenticated;

grant select on table public.forum_posts to anon, authenticated;
grant select on table public.forum_replies to anon, authenticated;
grant insert (user_id, author_name, body, image_url, image_width, image_height)
  on table public.forum_posts to authenticated;
grant insert (post_id, user_id, author_name, body, image_url, image_width, image_height)
  on table public.forum_replies to authenticated;

grant update (status, moderated_at, moderated_by)
  on table public.forum_posts to authenticated;
grant update (status, moderated_at, moderated_by)
  on table public.forum_replies to authenticated;
grant delete on table public.forum_posts to authenticated;
grant delete on table public.forum_replies to authenticated;

drop policy if exists "Forum posts are publicly readable" on public.forum_posts;
create policy "Forum posts are publicly readable"
on public.forum_posts for select
to anon, authenticated
using (status = 'visible');

drop policy if exists "Forum replies are publicly readable" on public.forum_replies;
create policy "Forum replies are publicly readable"
on public.forum_replies for select
to anon, authenticated
using (status = 'visible');

drop policy if exists "Administrators read all forum posts" on public.forum_posts;
create policy "Administrators read all forum posts"
on public.forum_posts for select
to authenticated
using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Administrators read all forum replies" on public.forum_replies;
create policy "Administrators read all forum replies"
on public.forum_replies for select
to authenticated
using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Users create their own forum posts" on public.forum_posts;
create policy "Users create their own forum posts"
on public.forum_posts for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and char_length(btrim(author_name)) between 2 and 100
  and char_length(btrim(body)) between 1 and 5000
);

drop policy if exists "Users create their own forum replies" on public.forum_replies;
create policy "Users create their own forum replies"
on public.forum_replies for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and char_length(btrim(author_name)) between 2 and 100
  and char_length(btrim(body)) between 1 and 2000
);

drop policy if exists "Users delete their own forum posts" on public.forum_posts;
create policy "Users delete their own forum posts"
on public.forum_posts for delete
to authenticated
using (
  user_id = (select auth.uid())
  or ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
);

drop policy if exists "Users delete their own forum replies" on public.forum_replies;
create policy "Users delete their own forum replies"
on public.forum_replies for delete
to authenticated
using (
  user_id = (select auth.uid())
  or ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
);

drop policy if exists "Administrators moderate forum posts" on public.forum_posts;
create policy "Administrators moderate forum posts"
on public.forum_posts for update
to authenticated
using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Administrators moderate forum replies" on public.forum_replies;
create policy "Administrators moderate forum replies"
on public.forum_replies for update
to authenticated
using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'forum-images',
  'forum-images',
  true,
  8388608,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Forum images are publicly readable" on storage.objects;
create policy "Forum images are publicly readable"
on storage.objects for select
to anon, authenticated
using (bucket_id = 'forum-images');

drop policy if exists "Users upload forum images" on storage.objects;
create policy "Users upload forum images"
on storage.objects for insert
to authenticated
with check (bucket_id = 'forum-images');
