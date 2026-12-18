alter table public.rumors
  add column if not exists image_width integer,
  add column if not exists image_height integer;

alter table public.rumors
  drop constraint if exists rumors_image_dimensions_check;

alter table public.rumors
  add constraint rumors_image_dimensions_check
  check (
    (image_width is null and image_height is null)
    or (
      image_width between 1 and 12000
      and image_height between 1 and 12000
    )
  );

grant select (id, body, image_url, image_width, image_height, status, moderated_at, moderated_by, created_at)
  on table public.rumors to anon, authenticated;
grant insert (body, image_url, image_width, image_height)
  on table public.rumors to anon, authenticated;
