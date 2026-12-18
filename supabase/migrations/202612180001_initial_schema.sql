create table if not exists public.news (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  title text not null check (char_length(btrim(title)) between 5 and 180),
  summary text not null check (char_length(btrim(summary)) between 10 and 400),
  content text not null check (char_length(btrim(content)) between 20 and 30000),
  category text not null check (category in ('Consejo', 'Frontera', 'Cultura', 'Foro')),
  author text not null check (char_length(btrim(author)) between 2 and 100),
  featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  news_id uuid not null references public.news (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  author_name text not null check (char_length(btrim(author_name)) between 2 and 100),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists news_created_at_idx on public.news (created_at desc);
create index if not exists news_featured_created_at_idx on public.news (featured desc, created_at desc);
create index if not exists comments_news_created_at_idx on public.comments (news_id, created_at desc);

create or replace view public.news_comment_counts
with (security_invoker = true)
as
select news_id, count(*)::integer as comment_count
from public.comments
group by news_id;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

revoke all on function public.set_updated_at() from public, anon, authenticated;
drop trigger if exists news_set_updated_at on public.news;
create trigger news_set_updated_at
before update on public.news
for each row execute function public.set_updated_at();

alter table public.news enable row level security;
alter table public.comments enable row level security;

revoke all on table public.news from anon, authenticated;
revoke all on table public.comments from anon, authenticated;
grant select on table public.news to anon, authenticated;
grant insert, update, delete on table public.news to authenticated;
grant select (id, news_id, author_name, body, created_at) on table public.comments to anon, authenticated;
grant insert (news_id, user_id, author_name, body) on table public.comments to authenticated;
revoke all on table public.news_comment_counts from anon, authenticated;
grant select on table public.news_comment_counts to anon, authenticated;

drop policy if exists "Published news is readable by everyone" on public.news;
create policy "Published news is readable by everyone"
on public.news for select
to anon, authenticated
using (true);

drop policy if exists "Administrators can create news" on public.news;
create policy "Administrators can create news"
on public.news for insert
to authenticated
with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Administrators can update news" on public.news;
create policy "Administrators can update news"
on public.news for update
to authenticated
using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Administrators can delete news" on public.news;
create policy "Administrators can delete news"
on public.news for delete
to authenticated
using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Comments are readable by everyone" on public.comments;
create policy "Comments are readable by everyone"
on public.comments for select
to anon, authenticated
using (true);

drop policy if exists "Signed-in users can comment as themselves" on public.comments;
create policy "Signed-in users can comment as themselves"
on public.comments for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and char_length(btrim(author_name)) between 2 and 100
  and char_length(btrim(body)) between 1 and 2000
);

insert into public.news (slug, title, summary, content, category, author, featured)
values
  (
    'el-reino-vuelve-a-mirar-hacia-el-rio',
    'El reino vuelve a mirar hacia el río',
    'Tras años de silencio, Tluexia recupera el paseo de ribera y abre un nuevo capítulo para sus barrios más antiguos.',
    $body$Durante años, la ribera fue una frontera cotidiana entre la ciudad y el agua. Esta semana, el Consejo anunció la reapertura del paseo y un plan de restauración para los muelles históricos.

  La primera etapa conectará el mercado viejo con los jardines del distrito alto. Los vecinos podrán recorrerla desde el próximo sábado, mientras continúan las obras en los embarcaderos del sur.

  La redacción seguirá el proyecto y recogerá testimonios de las comarcas que viven junto al río.$body$,
    'Consejo',
    'Mara Veld',
    true
  ),
  (
    'archivo-de-invierno-abre-sus-puertas',
    'El Consejo abre las puertas del Archivo de Invierno',
    'Por primera vez en tres generaciones, los cronistas podrán consultar los mapas del reinado de Alaric II.',
    $body$El Archivo de Invierno abrirá una sala de consulta pública para investigadores y lectores. La colección reúne mapas, cartas y registros de viaje del reinado de Alaric II.

  Las visitas comenzarán la próxima semana con reserva previa en la biblioteca del Consejo. Una guía acompañará a los grupos durante el recorrido.$body$,
    'Consejo',
    'Mara Veld',
    false
  ),
  (
    'ruta-del-norte-reabre-al-comercio',
    'La ruta del norte vuelve a estar abierta al comercio',
    'Mercaderes y guías confirman el paso seguro por el desfiladero de Ardan tras las nevadas.',
    $body$Los puestos de guardia confirmaron la reapertura del paso de Ardan al amanecer. Las caravanas deberán circular en grupos pequeños mientras se retiran los últimos desprendimientos.

  La oficina de caminos recomienda consultar los avisos locales antes de emprender el viaje y agradeció el trabajo de las cuadrillas de las aldeas altas.$body$,
    'Frontera',
    'Ivo de Liria',
    false
  ),
  (
    'campanas-de-san-telmo-sonaran-siete-noches',
    'Las campanas de San Telmo sonarán durante siete noches',
    'La restauración del carillón inaugura el calendario de la Fiesta de las Linternas.',
    $body$El carillón de San Telmo volverá a sonar al caer la tarde durante la Fiesta de las Linternas. La restauración, realizada por artesanos de la capital, conservó las marcas de fundición originales.

  El programa de celebraciones comenzará el próximo jueves con música en la plaza mayor y recorridos guiados por el barrio antiguo.$body$,
    'Cultura',
    'Nerea Sol',
    false
  ),
  (
    'cartas-lectores-memoria-real',
    'Cartas de lectores: ¿qué merece guardarse en la memoria real?',
    'Abrimos la conversación sobre los relatos cotidianos que también cuentan la historia del reino.',
    $body$La historia de Tluexia también vive en las recetas, los nombres de las calles y las historias que pasan de una generación a otra. Invitamos a los lectores a compartir qué recuerdos no deberían perderse.

  La redacción seleccionará algunas cartas para una próxima edición impresa. Se publicarán con el nombre elegido por cada autor.$body$,
    'Foro',
    'La redacción',
    false
  )
on conflict (slug) do nothing;
