alter table public.news
  add column if not exists author_image_url text,
  add column if not exists author_image_width integer,
  add column if not exists author_image_height integer;

alter table public.news
  drop constraint if exists news_author_image_dimensions_check;

alter table public.news
  add constraint news_author_image_dimensions_check
  check (
    (author_image_width is null and author_image_height is null)
    or (
      author_image_width between 1 and 12000
      and author_image_height between 1 and 12000
    )
  );
