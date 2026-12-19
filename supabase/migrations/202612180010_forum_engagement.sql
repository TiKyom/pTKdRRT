create table if not exists public.forum_post_likes (
  post_id uuid not null references public.forum_posts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table if not exists public.forum_post_reposts (
  post_id uuid not null references public.forum_posts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table if not exists public.forum_post_saves (
  post_id uuid not null references public.forum_posts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create index if not exists forum_post_likes_post_idx
  on public.forum_post_likes (post_id);
create index if not exists forum_post_reposts_post_idx
  on public.forum_post_reposts (post_id);
create index if not exists forum_post_saves_post_idx
  on public.forum_post_saves (post_id);
create index if not exists forum_post_reposts_user_idx
  on public.forum_post_reposts (user_id, created_at desc);
create index if not exists forum_post_saves_user_idx
  on public.forum_post_saves (user_id, created_at desc);

alter table public.forum_post_likes enable row level security;
alter table public.forum_post_reposts enable row level security;
alter table public.forum_post_saves enable row level security;

revoke all on table public.forum_post_likes from anon, authenticated;
revoke all on table public.forum_post_reposts from anon, authenticated;
revoke all on table public.forum_post_saves from anon, authenticated;

grant select on table public.forum_post_likes to anon, authenticated;
grant select on table public.forum_post_reposts to anon, authenticated;
grant select on table public.forum_post_saves to authenticated;

grant insert (post_id, user_id) on table public.forum_post_likes to authenticated;
grant insert (post_id, user_id) on table public.forum_post_reposts to authenticated;
grant insert (post_id, user_id) on table public.forum_post_saves to authenticated;

grant delete on table public.forum_post_likes to authenticated;
grant delete on table public.forum_post_reposts to authenticated;
grant delete on table public.forum_post_saves to authenticated;

drop policy if exists "Forum likes are publicly readable" on public.forum_post_likes;
create policy "Forum likes are publicly readable"
on public.forum_post_likes for select
to anon, authenticated
using (true);

drop policy if exists "Forum reposts are publicly readable" on public.forum_post_reposts;
create policy "Forum reposts are publicly readable"
on public.forum_post_reposts for select
to anon, authenticated
using (true);

drop policy if exists "Users read their own forum saves" on public.forum_post_saves;
create policy "Users read their own forum saves"
on public.forum_post_saves for select
to authenticated
using (user_id = (select auth.uid()));

drop policy if exists "Users add and remove forum likes" on public.forum_post_likes;
create policy "Users add and remove forum likes"
on public.forum_post_likes for all
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

drop policy if exists "Users add and remove forum reposts" on public.forum_post_reposts;
create policy "Users add and remove forum reposts"
on public.forum_post_reposts for all
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

drop policy if exists "Users add and remove forum saves" on public.forum_post_saves;
create policy "Users add and remove forum saves"
on public.forum_post_saves for all
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

create table if not exists public.forum_reply_likes (
  reply_id uuid not null references public.forum_replies (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (reply_id, user_id)
);

create table if not exists public.forum_reply_reposts (
  reply_id uuid not null references public.forum_replies (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (reply_id, user_id)
);

create table if not exists public.forum_reply_saves (
  reply_id uuid not null references public.forum_replies (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (reply_id, user_id)
);

alter table public.forum_reply_likes enable row level security;
alter table public.forum_reply_reposts enable row level security;
alter table public.forum_reply_saves enable row level security;

revoke all on table public.forum_reply_likes from anon, authenticated;
revoke all on table public.forum_reply_reposts from anon, authenticated;
revoke all on table public.forum_reply_saves from anon, authenticated;

grant select on table public.forum_reply_likes to anon, authenticated;
grant select on table public.forum_reply_reposts to anon, authenticated;
grant select on table public.forum_reply_saves to authenticated;
grant insert (reply_id, user_id) on table public.forum_reply_likes to authenticated;
grant insert (reply_id, user_id) on table public.forum_reply_reposts to authenticated;
grant insert (reply_id, user_id) on table public.forum_reply_saves to authenticated;
grant delete on table public.forum_reply_likes to authenticated;
grant delete on table public.forum_reply_reposts to authenticated;
grant delete on table public.forum_reply_saves to authenticated;

drop policy if exists "Forum reply likes are publicly readable" on public.forum_reply_likes;
create policy "Forum reply likes are publicly readable"
on public.forum_reply_likes for select to anon, authenticated using (true);

drop policy if exists "Forum reply reposts are publicly readable" on public.forum_reply_reposts;
create policy "Forum reply reposts are publicly readable"
on public.forum_reply_reposts for select to anon, authenticated using (true);

drop policy if exists "Users read their own forum reply saves" on public.forum_reply_saves;
create policy "Users read their own forum reply saves"
on public.forum_reply_saves for select to authenticated
using (user_id = (select auth.uid()));

drop policy if exists "Users add and remove forum reply likes" on public.forum_reply_likes;
create policy "Users add and remove forum reply likes"
on public.forum_reply_likes for all to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

drop policy if exists "Users add and remove forum reply reposts" on public.forum_reply_reposts;
create policy "Users add and remove forum reply reposts"
on public.forum_reply_reposts for all to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

drop policy if exists "Users add and remove forum reply saves" on public.forum_reply_saves;
create policy "Users add and remove forum reply saves"
on public.forum_reply_saves for all to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));
