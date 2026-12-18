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
  check (category in ('Portada', 'Rumores', 'Foro'));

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

drop policy if exists "Anonymous readers can comment on rumors" on public.comments;
create policy "Anonymous readers can comment on rumors"
on public.comments for insert
to anon, authenticated
with check (
  is_anonymous = true
  and user_id is null
  and author_name = 'Anónimo'
  and char_length(btrim(body)) between 1 and 2000
  and exists (
    select 1
    from public.news
    where public.news.id = news_id
      and public.news.category = 'Rumores'
  )
);

insert into public.news (
  slug,
  title,
  summary,
  content,
  category,
  author,
  featured
)
values (
  'las-ventanas-de-la-torre-encendida',
  'Rumor: las ventanas de la torre se han encendido de madrugada',
  'Vecinos de la plaza aseguran haber visto luces azules tras los cristales cerrados de la antigua torre.',
  'Desde el amanecer, varios vecinos han señalado movimientos y una luz azul tenue en la torre situada al norte de la plaza mayor. Los rumores continúan, aunque hasta ahora no hay confirmación oficial.\n\nEste espacio recoge conversaciones sobre lo que se cuenta por la ciudad. Los comentarios son anónimos y no admiten respuestas.',
  'Rumores',
  'Voz de la plaza',
  false
)
on conflict (slug) do update
set category = excluded.category;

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
