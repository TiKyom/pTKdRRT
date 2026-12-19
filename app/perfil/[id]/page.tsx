import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { toggleFollow } from "@/app/actions/profile";
import { getCurrentUser } from "@/lib/auth";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import type { ReaderProfile, ForumPost, ForumReply } from "@/lib/database.types";

export default function PublicProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  return (
    <Suspense fallback={<main className="profile-page">Cargando perfil…</main>}>
      <PublicProfile params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function PublicProfile({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  await connection();
  const [{ id }, query, user] = await Promise.all([params, searchParams, getCurrentUser()]);
  if (!isSupabaseConfigured()) notFound();
  const supabase = await createClient();
  if (!supabase) notFound();

  const { data, error } = await supabase
    .from("reader_profiles")
    .select("*")
    .eq("user_id", id)
    .maybeSingle();
  if (error || !data) notFound();
  const profile = data as ReaderProfile;

  const [{ count: following }, { count: followers }, followingRow] = await Promise.all([
    supabase.from("user_follows").select("following_id", { count: "exact", head: true }).eq("follower_id", id),
    supabase.from("user_follows").select("follower_id", { count: "exact", head: true }).eq("following_id", id),
    user
      ? supabase.from("user_follows").select("follower_id").eq("follower_id", user.id).eq("following_id", id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const isFollowing = Boolean(followingRow.data);
  const isOwnProfile = user?.id === id;
  const activeTab = ["respuestas", "reposts", "multimedia"].includes(query.tab ?? "")
    ? query.tab!
    : "posts";

  let posts: ForumPost[] = [];
  let replies: ForumReply[] = [];
  let repostRows: { post_id: string }[] = [];
  let mediaItems: Array<{ id: string; postId: string; imageUrl: string; width: number; height: number }> = [];

  if (activeTab === "posts") {
    const { data } = await supabase
      .from("forum_posts")
      .select("*")
      .eq("user_id", id)
      .eq("status", "visible")
      .order("created_at", { ascending: false });
    posts = (data ?? []) as ForumPost[];
  } else if (activeTab === "respuestas") {
    const { data } = await supabase
      .from("forum_replies")
      .select("*")
      .eq("user_id", id)
      .eq("status", "visible")
      .order("created_at", { ascending: false });
    replies = (data ?? []) as ForumReply[];
  } else if (activeTab === "reposts") {
    const { data } = await supabase
      .from("forum_post_reposts")
      .select("post_id")
      .eq("user_id", id)
      .order("created_at", { ascending: false });
    repostRows = data ?? [];
  } else {
    const [{ data: postMedia }, { data: replyMedia }] = await Promise.all([
      supabase
      .from("forum_posts")
      .select("*")
      .eq("user_id", id)
      .eq("status", "visible")
      .not("image_url", "is", null)
      .order("created_at", { ascending: false }),
      supabase
      .from("forum_replies")
      .select("id, post_id, image_url, image_width, image_height")
      .eq("user_id", id)
      .eq("status", "visible")
      .not("image_url", "is", null)
      .order("created_at", { ascending: false }),
    ]);
    const postRows = (postMedia ?? []) as ForumPost[];
    mediaItems = [
      ...postRows.flatMap((post) =>
        post.image_url && post.image_width && post.image_height
          ? [{ id: post.id, postId: post.id, imageUrl: post.image_url, width: post.image_width, height: post.image_height }]
          : [],
      ),
      ...((replyMedia ?? []) as Array<{ id: string; post_id: string; image_url: string; image_width: number; image_height: number }>).flatMap((reply) =>
        reply.image_url
          ? [{ id: reply.id, postId: reply.post_id, imageUrl: reply.image_url, width: reply.image_width, height: reply.image_height }]
          : [],
      ),
    ];
  }

  const repostPostIds = repostRows.map((row) => row.post_id);
  if (activeTab === "reposts" && repostPostIds.length > 0) {
    const { data } = await supabase
      .from("forum_posts")
      .select("*")
      .in("id", repostPostIds)
      .eq("status", "visible");
    posts = (data ?? []) as ForumPost[];
  }

  return (
    <main className="profile-page">
      <div className="profile-shell">
        <header className="profile-header">
          <Link href="/foro">← Volver al foro</Link>
          <h1>Perfil</h1>
        </header>
        <section className="public-profile-card">
          {profile.banner_url ? (
            <div className="public-profile-banner">
              <Image alt="" fill sizes="760px" src={profile.banner_url} />
            </div>
          ) : (
            <div className="public-profile-banner placeholder" aria-hidden="true" />
          )}
          {profile.avatar_url ? (
            <div className="profile-avatar-large">
              <Image alt={profile.display_name ?? "Perfil"} fill sizes="120px" src={profile.avatar_url} />
            </div>
          ) : (
            <div className="profile-avatar-large initials">{(profile.display_name ?? "Lector").slice(0, 2).toUpperCase()}</div>
          )}
          {isOwnProfile ? (
            <Link className="profile-follow-button" href="/perfil">Editar perfil</Link>
          ) : user ? (
            <form action={toggleFollow}>
              <input name="following_id" type="hidden" value={id} />
              <input name="return_to" type="hidden" value={`/perfil/${id}`} />
              <button className="profile-follow-button" type="submit">{isFollowing ? "Dejar de seguir" : "Seguir"}</button>
            </form>
          ) : (
            <Link className="profile-follow-button" href={`/login?next=${encodeURIComponent(`/perfil/${id}`)}`}>Seguir</Link>
          )}
          <h2>{profile.display_name ?? "Lector"}</h2>
          <p className="public-profile-handle">@{profile.handle ?? "lector"}</p>
          {profile.bio && <p className="public-profile-bio">{profile.bio}</p>}
          <p className="public-profile-counts"><b>{following ?? 0}</b> siguiendo · <b>{followers ?? 0}</b> seguidores</p>
        </section>
        <nav className="profile-content-tabs" aria-label="Contenido del perfil">
          <Link className={activeTab === "posts" ? "active" : ""} href={`/perfil/${id}?tab=posts`}>Posts</Link>
          <Link className={activeTab === "respuestas" ? "active" : ""} href={`/perfil/${id}?tab=respuestas`}>Respuestas</Link>
          <Link className={activeTab === "reposts" ? "active" : ""} href={`/perfil/${id}?tab=reposts`}>Reposts</Link>
          <Link className={activeTab === "multimedia" ? "active" : ""} href={`/perfil/${id}?tab=multimedia`}>Multimedia</Link>
        </nav>
        <section className="profile-content-list" aria-live="polite">
          {activeTab === "multimedia" ? (
            mediaItems.length > 0 ? (
              <div className="profile-media-grid">
                {mediaItems.map((item) => (
                  <Link href={`/foro/${item.postId}`} key={item.id} className="profile-media-item">
                    <Image alt="Contenido multimedia publicado" fill sizes="(max-width: 760px) 50vw, 250px" src={item.imageUrl} />
                  </Link>
                ))}
              </div>
            ) : <p className="profile-empty">Todavía no publicó contenido multimedia.</p>
          ) : activeTab === "respuestas" ? (
            replies.length > 0 ? replies.map((reply) => (
              <article className="profile-content-row profile-feed-row" key={reply.id}>
                {profile.avatar_url ? (
                  <Link className="forum-avatar small" href={`/perfil/${id}`}><Image alt="" fill sizes="34px" src={profile.avatar_url} /></Link>
                ) : (
                  <Link className="forum-avatar small" href={`/perfil/${id}`}>{(profile.display_name ?? "Lector").slice(0, 2).toUpperCase()}</Link>
                )}
                <Link className="profile-feed-copy" href={`/foro/${reply.post_id}`}>
                  <b>{profile.display_name ?? "Lector"} respondió</b>
                  <p>{reply.body}</p>
                  {reply.image_url && reply.image_width && reply.image_height && (
                    <div className="forum-post-image" style={{ aspectRatio: `${reply.image_width} / ${reply.image_height}` }}>
                      <Image alt="Imagen de la respuesta" fill sizes="(max-width: 760px) 100vw, 620px" src={reply.image_url} />
                    </div>
                  )}
                </Link>
              </article>
            )) : <p className="profile-empty">Todavía no respondió a ninguna publicación.</p>
          ) : (
            posts.length > 0 ? posts.map((post) => (
              <article className="profile-content-row profile-feed-row" key={post.id}>
                {profile.avatar_url ? (
                  <Link className="forum-avatar small" href={`/perfil/${id}`}><Image alt="" fill sizes="34px" src={profile.avatar_url} /></Link>
                ) : (
                  <Link className="forum-avatar small" href={`/perfil/${id}`}>{(profile.display_name ?? "Lector").slice(0, 2).toUpperCase()}</Link>
                )}
                <Link className="profile-feed-copy" href={`/foro/${post.id}`}>
                  {activeTab === "reposts" && <b>{profile.display_name ?? "Lector"} repostó</b>}
                  {activeTab !== "reposts" && <b>{profile.display_name ?? "Lector"}</b>}
                  <p>{post.body}</p>
                  {post.image_url && post.image_width && post.image_height && (
                    <div className="forum-post-image" style={{ aspectRatio: `${post.image_width} / ${post.image_height}` }}>
                      <Image alt="Imagen de la publicación" fill sizes="(max-width: 760px) 100vw, 620px" src={post.image_url} />
                    </div>
                  )}
                </Link>
              </article>
            )) : <p className="profile-empty">No hay publicaciones en esta sección.</p>
          )}
        </section>
      </div>
    </main>
  );
}
