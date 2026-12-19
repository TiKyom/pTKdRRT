import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { moderateForumPost } from "@/app/actions/forum";
import { ForumPostComposer } from "@/app/foro/forum-composer";
import { ForumActions } from "@/app/foro/forum-actions";
import { getCurrentUser } from "@/lib/auth";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import type { ForumPost, ReaderProfile } from "@/lib/database.types";

export default function ForumPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; tab?: string }>;
}) {
  return (
    <Suspense fallback={<main className="forum-feed-page">Cargando el foro…</main>}>
      <ForumFeed searchParams={searchParams} />
    </Suspense>
  );
}

async function ForumFeed({ searchParams }: { searchParams: Promise<{ error?: string; tab?: string }> }) {
  await connection();
  const [query, user] = await Promise.all([searchParams, getCurrentUser()]);
  const isAdmin = user?.app_metadata.role === "admin";
  let posts: ForumPost[] = [];
  let replyCounts = new Map<string, number>();
  let configured = false;
  let databaseError = false;
  let profiles = new Map<string, ReaderProfile>();
  const countsByPost = new Map<string, { replies: number; likes: number; reposts: number; saves: number }>();
  const likedPostIds = new Set<string>();
  const repostedPostIds = new Set<string>();
  const savedPostIds = new Set<string>();

  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    configured = Boolean(supabase);
    if (supabase) {
      const [
        { data: postData, error: postError },
        { data: replyData, error: replyError },
        { data: profileData },
        { data: likeData },
        { data: repostData },
        { data: saveData },
        { data: ownLikeData },
        { data: ownRepostData },
        { data: ownSaveData },
      ] = await Promise.all([
        supabase.from("forum_posts").select("*").order("created_at", { ascending: false }),
        supabase.from("forum_replies").select("post_id").eq("status", "visible"),
        supabase.from("reader_profiles").select("*"),
        supabase.from("forum_post_likes").select("post_id"),
        supabase.from("forum_post_reposts").select("post_id"),
        supabase.from("forum_post_saves").select("post_id"),
        user ? supabase.from("forum_post_likes").select("post_id").eq("user_id", user.id) : Promise.resolve({ data: [] }),
        user ? supabase.from("forum_post_reposts").select("post_id").eq("user_id", user.id) : Promise.resolve({ data: [] }),
        user ? supabase.from("forum_post_saves").select("post_id").eq("user_id", user.id) : Promise.resolve({ data: [] }),
      ]);
      if (postError || replyError) databaseError = true;
      posts = (postData ?? []) as ForumPost[];
      profiles = new Map((profileData ?? []).map((profile) => [profile.user_id, profile as ReaderProfile]));
      if (query.tab === "siguiendo" && user) {
        const { data: follows } = await supabase
          .from("user_follows")
          .select("following_id")
          .eq("follower_id", user.id);
        const followingIds = new Set((follows ?? []).map((follow) => follow.following_id));
        posts = posts.filter((post) => followingIds.has(post.user_id));
      }
      replyCounts = new Map<string, number>();
      for (const reply of replyData ?? []) {
        const count = replyCounts.get(reply.post_id) ?? 0;
        replyCounts.set(reply.post_id, count + 1);
      }
      const ensureCounts = (postId: string) => {
        const existing = countsByPost.get(postId) ?? { replies: replyCounts.get(postId) ?? 0, likes: 0, reposts: 0, saves: 0 };
        countsByPost.set(postId, existing);
        return existing;
      };
      for (const post of posts) ensureCounts(post.id);
      for (const like of likeData ?? []) ensureCounts(like.post_id).likes++;
      for (const repost of repostData ?? []) ensureCounts(repost.post_id).reposts++;
      for (const save of saveData ?? []) ensureCounts(save.post_id).saves++;
      for (const like of ownLikeData ?? []) likedPostIds.add(like.post_id);
      for (const repost of ownRepostData ?? []) repostedPostIds.add(repost.post_id);
      for (const save of ownSaveData ?? []) savedPostIds.add(save.post_id);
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
        <nav className="forum-feed-tabs" aria-label="Orden del foro">
          <Link className={query.tab !== "siguiendo" ? "active" : ""} href="/foro">Para ti</Link>
          {user ? <Link className={query.tab === "siguiendo" ? "active" : ""} href="/foro?tab=siguiendo">Siguiendo</Link> : <Link href="/login?next=%2Fforo%3Ftab%3Dsiguiendo">Siguiendo</Link>}
        </nav>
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
              <Link className="forum-avatar" href={`/perfil/${post.user_id}`} aria-label={`Ver perfil de ${post.author_name}`}>
                {profiles.get(post.user_id)?.avatar_url ? (
                  <Image alt="" fill sizes="42px" src={profiles.get(post.user_id)!.avatar_url!} />
                ) : post.author_name.slice(0, 2).toUpperCase()}
              </Link>
              <div className="forum-post-main">
                <div className="forum-post-meta">
                  <Link href={`/perfil/${post.user_id}`}><b>{post.author_name}</b></Link>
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
                  <ForumActions
                    postId={post.id}
                    returnTo="/foro"
                    counts={countsByPost.get(post.id) ?? { replies: replyCounts.get(post.id) ?? 0, likes: 0, reposts: 0, saves: 0 }}
                    liked={likedPostIds.has(post.id)}
                    reposted={repostedPostIds.has(post.id)}
                    saved={savedPostIds.has(post.id)}
                    signedIn={Boolean(user)}
                  />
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
      {user && (
        <div className="forum-profile-dock">
          {profiles.get(user.id)?.avatar_url ? (
            <Link className="forum-avatar small" href={`/perfil/${user.id}`} aria-label="Abrir perfil">
              <Image alt="" fill sizes="34px" src={profiles.get(user.id)!.avatar_url!} />
            </Link>
          ) : (
            <Link className="forum-avatar small" href={`/perfil/${user.id}`} aria-label="Abrir perfil">
              {(typeof user.user_metadata.display_name === "string" ? user.user_metadata.display_name : "Lector").slice(0, 2).toUpperCase()}
            </Link>
          )}
          <Link href={`/perfil/${user.id}`} className="forum-profile-dock-name">
            <b>{typeof user.user_metadata.display_name === "string" ? user.user_metadata.display_name : "Lector"}</b>
            <span>@{profiles.get(user.id)?.handle ?? "lector"}</span>
          </Link>
          <Link href="/perfil" className="forum-profile-settings" aria-label="Configuración">⚙</Link>
        </div>
      )}
    </main>
  );
}
