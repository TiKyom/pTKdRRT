import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { moderateForumPost, moderateForumReply } from "@/app/actions/forum";
import { ForumReplyComposer } from "@/app/foro/forum-composer";
import { ForumActions } from "@/app/foro/forum-actions";
import { getCurrentUser } from "@/lib/auth";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import type { ForumPost, ForumReply, ReaderProfile } from "@/lib/database.types";

export default function ForumPostPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<main className="forum-thread-page">Cargando conversación…</main>}>
      <ForumThread params={params} />
    </Suspense>
  );
}

async function ForumThread({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const [{ id }, user] = await Promise.all([params, getCurrentUser()]);
  const isAdmin = user?.app_metadata.role === "admin";
  if (!isSupabaseConfigured()) notFound();
  const supabase = await createClient();
  if (!supabase) notFound();

  const [{ data: post, error: postError }, { data: replyData, error: replyError }] = await Promise.all([
    supabase.from("forum_posts").select("*").eq("id", id).maybeSingle(),
    supabase.from("forum_replies").select("*").eq("post_id", id).order("created_at", { ascending: true }),
  ]);
  if (postError || !post) notFound();

  const replies = (replyData ?? []) as ForumReply[];
  const forumPost = post as ForumPost;
  const profileIds = [forumPost.user_id, ...replies.map((reply) => reply.user_id)];
  const uniqueProfileIds = [...new Set(profileIds)];
  const { data: profileData } = await supabase
    .from("reader_profiles")
    .select("*")
    .in("user_id", uniqueProfileIds);
  const profiles = new Map(
    (profileData ?? []).map((profile) => [profile.user_id, profile as ReaderProfile]),
  );
  const [{ count: replyCount }, { count: likeCount }, { count: repostCount }, { count: saveCount }, ownLike, ownRepost, ownSave] = await Promise.all([
    supabase.from("forum_replies").select("id", { count: "exact", head: true }).eq("post_id", id).eq("status", "visible"),
    supabase.from("forum_post_likes").select("post_id", { count: "exact", head: true }).eq("post_id", id),
    supabase.from("forum_post_reposts").select("post_id", { count: "exact", head: true }).eq("post_id", id),
    supabase.from("forum_post_saves").select("post_id", { count: "exact", head: true }).eq("post_id", id),
    user ? supabase.from("forum_post_likes").select("post_id").eq("post_id", id).eq("user_id", user.id).maybeSingle() : Promise.resolve({ data: null }),
    user ? supabase.from("forum_post_reposts").select("post_id").eq("post_id", id).eq("user_id", user.id).maybeSingle() : Promise.resolve({ data: null }),
    user ? supabase.from("forum_post_saves").select("post_id").eq("post_id", id).eq("user_id", user.id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const replyIds = replies.map((reply) => reply.id);
  const [
    { data: replyLikeRows },
    { data: replyRepostRows },
    { data: replySaveRows },
    { data: ownReplyLikeRows },
    { data: ownReplyRepostRows },
    { data: ownReplySaveRows },
  ] = replyIds.length
    ? await Promise.all([
        supabase.from("forum_reply_likes").select("reply_id").in("reply_id", replyIds),
        supabase.from("forum_reply_reposts").select("reply_id").in("reply_id", replyIds),
        supabase.from("forum_reply_saves").select("reply_id").in("reply_id", replyIds),
        user ? supabase.from("forum_reply_likes").select("reply_id").in("reply_id", replyIds).eq("user_id", user.id) : Promise.resolve({ data: [] }),
        user ? supabase.from("forum_reply_reposts").select("reply_id").in("reply_id", replyIds).eq("user_id", user.id) : Promise.resolve({ data: [] }),
        user ? supabase.from("forum_reply_saves").select("reply_id").in("reply_id", replyIds).eq("user_id", user.id) : Promise.resolve({ data: [] }),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }, { data: [] }, { data: [] }, { data: [] }];

  return (
    <main className="forum-thread-page">
      <div className="forum-thread-shell">
        <header className="forum-thread-header">
          <Link href="/foro">← Volver al foro</Link>
          <h1>Conversación</h1>
        </header>
        <article className="forum-post forum-thread-post">
          <Link className="forum-avatar" href={`/perfil/${forumPost.user_id}`} aria-label={`Ver perfil de ${forumPost.author_name}`}>
            {profiles.get(forumPost.user_id)?.avatar_url ? (
              <Image alt="" fill sizes="42px" src={profiles.get(forumPost.user_id)!.avatar_url!} />
            ) : forumPost.author_name.slice(0, 2).toUpperCase()}
          </Link>
          <div className="forum-post-main">
            <div className="forum-post-meta">
              <Link href={`/perfil/${forumPost.user_id}`}><b>{forumPost.author_name}</b></Link>
              <time dateTime={forumPost.created_at}>{new Intl.DateTimeFormat("es", { dateStyle: "long", timeStyle: "short" }).format(new Date(forumPost.created_at))}</time>
            </div>
            {forumPost.status === "visible" ? (
              <>
                <p className="forum-post-body">{forumPost.body}</p>
                {forumPost.image_url && forumPost.image_width && forumPost.image_height && (
                  <div className="forum-post-image" style={{ aspectRatio: `${forumPost.image_width} / ${forumPost.image_height}` }}>
                    <Image alt="Imagen de la publicación" fill priority sizes="(max-width: 760px) 100vw, 620px" src={forumPost.image_url} />
                  </div>
                )}
              </>
            ) : (
              <p className="forum-post-body moderated">Esta publicación fue ocultada por un moderador.</p>
            )}
            {isAdmin && forumPost.status === "visible" && (
              <div className="forum-admin-actions">
                <form action={moderateForumPost}><input name="id" type="hidden" value={forumPost.id} /><input name="status" type="hidden" value="hidden" /><button type="submit">Ocultar</button></form>
                <form action={moderateForumPost}><input name="id" type="hidden" value={forumPost.id} /><input name="status" type="hidden" value="deleted" /><button type="submit">Eliminar</button></form>
              </div>
            )}
            <ForumActions
              postId={forumPost.id}
              returnTo={`/foro/${forumPost.id}`}
              counts={{
                replies: replyCount ?? 0,
                likes: likeCount ?? 0,
                reposts: repostCount ?? 0,
                saves: saveCount ?? 0,
              }}
              liked={Boolean(ownLike.data)}
              reposted={Boolean(ownRepost.data)}
              saved={Boolean(ownSave.data)}
              signedIn={Boolean(user)}
            />
          </div>
        </article>

        {user ? <ForumReplyComposer postId={forumPost.id} /> : (
          <div className="forum-guest-composer">
            <p>Inicia sesión para responder.</p>
            <Link href={`/login?next=${encodeURIComponent(`/foro/${forumPost.id}`)}`}>Entrar al foro →</Link>
          </div>
        )}

        <section className="forum-reply-list" aria-label="Respuestas">
          {replies.map((reply) => (
            <article className="forum-reply" key={reply.id}>
              <Link className="forum-avatar small" href={`/perfil/${reply.user_id}`} aria-label={`Ver perfil de ${reply.author_name}`}>
                {profiles.get(reply.user_id)?.avatar_url ? (
                  <Image alt="" fill sizes="34px" src={profiles.get(reply.user_id)!.avatar_url!} />
                ) : reply.author_name.slice(0, 2).toUpperCase()}
              </Link>
              <div className="forum-post-main">
                <div className="forum-post-meta">
                  <Link href={`/perfil/${reply.user_id}`}><b>{reply.author_name}</b></Link>
                  <time dateTime={reply.created_at}>{new Intl.DateTimeFormat("es", { dateStyle: "medium", timeStyle: "short" }).format(new Date(reply.created_at))}</time>
                </div>
                {reply.status === "visible" ? (
                  <>
                    <p className="forum-post-body">{reply.body}</p>
                    {reply.image_url && reply.image_width && reply.image_height && (
                      <div className="forum-post-image" style={{ aspectRatio: `${reply.image_width} / ${reply.image_height}` }}>
                        <Image alt="Imagen de la respuesta" fill sizes="(max-width: 760px) 100vw, 620px" src={reply.image_url} />
                      </div>
                    )}
                  </>
                ) : (
                  <p className="forum-post-body moderated">Esta respuesta fue ocultada por un moderador.</p>
                )}
                {isAdmin && (
                  <div className="forum-admin-actions">
                    {reply.status === "visible" ? (
                      <>
                        <form action={moderateForumReply}><input name="id" type="hidden" value={reply.id} /><input name="post_id" type="hidden" value={forumPost.id} /><input name="status" type="hidden" value="hidden" /><button type="submit">Ocultar</button></form>
                        <form action={moderateForumReply}><input name="id" type="hidden" value={reply.id} /><input name="post_id" type="hidden" value={forumPost.id} /><input name="status" type="hidden" value="deleted" /><button type="submit">Eliminar</button></form>
                      </>
                    ) : (
                      <form action={moderateForumReply}><input name="id" type="hidden" value={reply.id} /><input name="post_id" type="hidden" value={forumPost.id} /><input name="status" type="hidden" value="visible" /><button type="submit">Restaurar</button></form>
                    )}
                  </div>
                )}
                <ForumActions
                  postId={forumPost.id}
                  replyId={reply.id}
                  targetType="reply"
                  returnTo={`/foro/${forumPost.id}`}
                  counts={{
                    replies: 0,
                    likes: (replyLikeRows ?? []).filter((row) => row.reply_id === reply.id).length,
                    reposts: (replyRepostRows ?? []).filter((row) => row.reply_id === reply.id).length,
                    saves: (replySaveRows ?? []).filter((row) => row.reply_id === reply.id).length,
                  }}
                  liked={(ownReplyLikeRows ?? []).some((row) => row.reply_id === reply.id)}
                  reposted={(ownReplyRepostRows ?? []).some((row) => row.reply_id === reply.id)}
                  saved={(ownReplySaveRows ?? []).some((row) => row.reply_id === reply.id)}
                  signedIn={Boolean(user)}
                />
              </div>
            </article>
          ))}
          {replies.length === 0 && <p className="forum-empty">Todavía no hay respuestas.</p>}
          {replyError && <p className="forum-feed-notice error">No se pudieron cargar las respuestas.</p>}
        </section>
      </div>
    </main>
  );
}
