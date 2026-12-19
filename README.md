# Periódico TK

Portal de noticias y comunidad para el Reino Real de Tluexia. Está construido con Next.js App Router y Supabase Auth/Postgres, y se puede desplegar en Vercel.

## Ejecutar localmente

Requiere Node.js y npm. Crea un proyecto en Supabase y configura las variables antes de iniciar la app:

1. Copia `.env.example` a `.env.local`.
2. En Supabase, aplica en orden `supabase/migrations/202612180001_initial_schema.sql` y `supabase/migrations/202612180002_news_images.sql` desde el SQL Editor. La segunda crea las columnas de fotos, el bucket y las políticas de almacenamiento.
   Aplica también `supabase/migrations/202612180003_comment_moderation_and_profiles.sql` para moderar comentarios y contabilizar cuentas registradas.
   Finalmente aplica `supabase/migrations/202612180004_rumor_section.sql` y `supabase/migrations/202612180005_rumor_cards.sql`.
   Aplica `supabase/migrations/202612180008_forum.sql` para crear el foro independiente con publicaciones y respuestas.
   Aplica `supabase/migrations/202612180009_profiles_and_follows.sql` para activar perfiles, fotos, cambios de contraseña y relaciones de seguimiento.
   Aplica `supabase/migrations/202612180010_forum_engagement.sql` para activar likes, reposts y guardados del foro.
3. Sustituye `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` en `.env.local` por los valores de la sección API del proyecto Supabase.
4. Ejecuta:

```bash
npm install
npm run dev
```

Abre `http://localhost:3000`. Si no hay variables configuradas, la portada usa datos de vista previa y el acceso queda desactivado; esos datos no se guardan.

## Cuentas y roles

En `/login`, cualquier visitante puede registrar una cuenta común o iniciar sesión. Las cuentas comunes pueden leer noticias y comentarios, y publicar comentarios con su propia sesión. No pueden crear, modificar ni borrar noticias.

Para asignar el primer administrador:

1. Registra la cuenta desde `/login` y confirma el correo si Supabase lo solicita.
2. Ejecuta en el SQL Editor de Supabase, cambiando el correo por el de esa cuenta:

```sql
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
where email = 'admin@ejemplo.com';
```

3. Cierra sesión y vuelve a entrar para renovar el token con el rol actualizado.

El panel aparece en `/admin/noticias`. Los Server Actions verifican la sesión y el rol en servidor; Postgres aplica además RLS. El rol está en `app_metadata`, que los usuarios no pueden cambiar desde su propio perfil. La app solo usa la clave pública de Supabase; no configures una `service_role` key en el navegador ni en variables `NEXT_PUBLIC_*`.

## Datos y permisos

- Noticias: lectura pública; crear, editar y eliminar solo para `admin`.
- Comentarios: lectura pública; insertar requiere sesión y el UUID del autor debe coincidir con `auth.uid()`.
- Imágenes: lectura pública desde el bucket `news-images`; solo administradores pueden subir, reemplazar o borrar archivos.
- Los comentarios se muestran en `/noticias/[slug]` y tienen límite de 2.000 caracteres.
- Las noticias se organizan en Portada y Foro.
- La sección `/rumores` tiene una estructura propia de tarjetas anónimas y no forma parte del sistema de noticias.
- Los rumores pueden incluir una imagen JPG, PNG, WebP, GIF o AVIF de hasta 8 MB.
- Las tarjetas de rumores conservan la proporción original de la imagen y cada rumor puede abrirse en `/rumores/[id]` a tamaño amplio.
- Las tarjetas muestran un resumen limitado de cuatro líneas y añaden «...» antes de abrir el rumor completo.
- En la vista detallada, el texto aparece primero y la imagen de portada debajo.
- Solo los administradores pueden ocultar, eliminar o restaurar rumores.
- El foro está separado en `/foro`; las cuentas registradas pueden publicar textos e imágenes y responder a publicaciones. Los visitantes pueden leer sin iniciar sesión.
- Los administradores pueden esconder, eliminar o restaurar comentarios. Los comentarios moderados muestran el mensaje «Este comentario ha sido borrado por un moderador».
- La portada muestra el número real de cuentas registradas y las personas presentes en la página mediante Supabase Realtime.
- La cabecera usa la fecha actual del navegador. Las noticias muestran su fecha de creación y una marca de edición cuando cambió su `updated_at`.
- El interruptor superior permite alternar entre modo claro y oscuro; la preferencia se guarda en el navegador.
- El formulario de administración permite subir una portada o insertar fotos en el texto donde esté el cursor. Los bloques internos se guardan como `![texto alternativo|1200x800](URL)` y se pueden mover, editar o quitar desde el campo de noticia.
- El editor permite subir una foto opcional del autor; se muestra junto a su nombre en la portada y en el artículo.
- Los perfiles pueden configurarse desde `/perfil` y incluyen foto, banner, nombre público, usuario, biografía y contraseña.
- Los archivos aceptados son JPG, PNG, WebP, GIF y AVIF hasta 8 MB. Los marcos conservan la proporción real de cada imagen.
- La migración carga noticias de demostración en la base. El contenido inicial puede editarse o eliminarse desde el panel.

## Despliegue en Vercel

Importa el repositorio en Vercel. Añade `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` a las variables de entorno de Development, Preview y Production. En la configuración de Auth de Supabase, establece el dominio desplegado como Site URL y permite las URLs locales y de Preview que se usarán para confirmar cuentas. Después vuelve a desplegar.

## Comprobaciones

```bash
npm run lint
npm run build
```
