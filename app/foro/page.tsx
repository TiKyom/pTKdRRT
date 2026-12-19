import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { moderateForumPost } from "@/app/actions/forum";
import { ForumPostComposer } from "@/app/foro/forum-composer";
import { getCurrentUser } from "@/lib/auth";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import type { ForumPost } from "@/lib/database.types";

export default function ForumPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <Suspense fallback={<main className="forum-feed-page">Cargando el foro…</main>}>
      <ForumFeed searchParams={searchParams} />
    </Suspense>
  );
}

async function ForumFeed({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await connection();
  const [query, user] = await Promise.all([searchParams, getCurrentUser()]);
  const isAdmin = user?.app_metadata.role === "admin";
  let posts: ForumPost[] = [];
  let replyCounts = new Map<string, number>();
  let configured = false;
  let databaseError = false;

  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    configured = Boolean(supabase);
    if (supabase) {
      const [{ data: postData, error: postError }, { data: replyData, error: replyError }] = await Promise.all([
        supabase.from("forum_posts").select("*").order("created_at", { ascending: false }),
        supabase.from("forum_replies").select("post_id").eq("status", "visible"),
      ]);
      if (postError || replyError) databaseError = true;
      posts = (postData ?? []) as ForumPost[];
      replyCounts = new Map<string, number>();
      for (const reply of replyData ?? []) {
        const count = replyCounts.get(reply.post_id) ?? 0;
        replyCounts.set(reply.post_id, count + 1);
      }
    }
  }

  const errors: Record<string, string> = {
    contenido: "Escribe una publicación antes de enviarla.",
    imagen: "La imagen debe ser válida y pesar 8 MB como máximo.",
    publicar: "No se pudo publicar.",
    configuracion: "La conexión con el foro no está disponible.",
    moderacion: "No se pudo moderar la publicación.",
  };

  return (
    <main className="forum-feed-page">
      <div className="forum-feed-shell">
        <header className="forum-feed-header">
          <Link href="/" className="forum-feed-back">← Periódico TK</Link>
          <h1>Foro</h1>
          {user ? <span>{typeof user.user_metadata.display_name === "string" ? user.user_metadata.display_name : "Lector"}</span> : <Link href="/login?next=%2Fforo">Entrar</Link>}
        </header>
        {databaseError && <div className="forum-feed-notice error">No se pudo cargar el foro.</div>}
        {query.error && <div className="forum-feed-notice error" role="alert">{errors[query.error] ?? "No se pudo completar la solicitud."}</div>}

        {configured && user ? (
          <ForumPostComposer />
        ) : (
          <div className="forum-guest-composer">
            <p>Inicia sesión para publicar o responder.</p>
            {configured && <Link href="/login?next=%2Fforo">Entrar al foro →</Link>}
          </div>
        )}

        <section className="forum-post-list" aria-label="Publicaciones del foro">
          {posts.map((post) => (
            <article className="forum-post" key={post.id}>
              <div className="forum-avatar" aria-hidden="true">{post.author_name.slice(0, 2).toUpperCase()}</div>
              <div className="forum-post-main">
                <div className="forum-post-meta">
                  <b>{post.author_name}</b>
                  <time dateTime={post.created_at}>{new Intl.DateTimeFormat("es", { dateStyle: "medium", timeStyle: "short" }).format(new Date(post.created_at))}</time>
                </div>
                <Link href={`/foro/${post.id}`}>
                  {post.status === "visible" ? (
                    <>
                      <p className="forum-post-body">{post.body}</p>
                      {post.image_url && post.image_width && post.image_height && (
                        <div className="forum-post-image" style={{ aspectRatio: `${post.image_width} / ${post.image_height}` }}>
                          <Image alt="Imagen de la publicación" fill sizes="(max-width: 760px) 100vw, 620px" src={post.image_url} />
                        </div>
                      )}
                    </>
                  ) : (
                    <p className="forum-post-body moderated">Esta publicación fue ocultada por un moderador.</p>
                  )}
                </Link>
                <div className="forum-post-actions">
                  <Link href={`/foro/${post.id}`}>Responder · {replyCounts.get(post.id) ?? 0}</Link>
                  {isAdmin && (
                    <div className="forum-admin-actions">
                      {post.status === "visible" ? (
                        <>
                          <form action={moderateForumPost}><input name="id" type="hidden" value={post.id} /><input name="status" type="hidden" value="hidden" /><button type="submit">Ocultar</button></form>
                          <form action={moderateForumPost}><input name="id" type="hidden" value={post.id} /><input name="status" type="hidden" value="deleted" /><button type="submit">Eliminar</button></form>
                        </>
                      ) : (
                        <form action={moderateForumPost}><input name="id" type="hidden" value={post.id} /><input name="status" type="hidden" value="visible" /><button type="submit">Restaurar</button></form>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </article>
          ))}
          {posts.length === 0 && !databaseError && <p className="forum-empty">Todavía no hay conversaciones en el foro.</p>}
        </section>
      </div>
    </main>
  );
}
