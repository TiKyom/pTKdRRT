import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { postComment } from "@/app/actions/comments";
import { getCurrentUser } from "@/lib/auth";
import { getArticleBySlug } from "@/lib/news";

function parseInlineImage(paragraph: string) {
  const match = paragraph.trim().match(/^!\[(.*?)\|(\d+)x(\d+)\]\((https:\/\/[^)\s]+)\)$/);
  if (!match) return null;

  const storagePrefix = `${process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "")}/storage/v1/object/public/news-images/`;
  if (!storagePrefix || !match[4].startsWith(storagePrefix)) return null;

  return {
    alt: match[1],
    width: Number(match[2]),
    height: Number(match[3]),
    url: match[4],
  };
}

export default function ArticlePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <Suspense fallback={<main className="wrap article-page">Cargando noticia…</main>}>
      <ArticleContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function ArticleContent({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  await connection();
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const [result, user] = await Promise.all([getArticleBySlug(slug), getCurrentUser()]);
  if (!result.article && !result.databaseError) notFound();
  const article = result.article;

  return (
    <main className="wrap article-page">
      <Link href="/" className="back-to-news">← Volver a portada</Link>
      {result.databaseError && <div className="setup-notice error"><b>No se pudo cargar esta noticia</b><span>Comprueba que la migración de Supabase esté aplicada.</span></div>}
      {article && <>
        <article className="article-detail">
          <div className="article-overline"><span>{article.category}</span><span>{new Intl.DateTimeFormat("es", { dateStyle: "long" }).format(new Date(article.created_at))}</span></div>
          <h1>{article.title}</h1>
          <p className="article-deck">{article.summary}</p>
          <div className="article-author"><span className="byline-avatar">{article.author.slice(0, 2).toUpperCase()}</span><span><b>{article.author}</b><small>Redacción del Reino Real de Tluexia</small></span></div>
          {article.image_url && article.image_width && article.image_height && <figure className="article-cover" style={{ aspectRatio: `${article.image_width} / ${article.image_height}` }}><Image alt={article.title} fill priority sizes="(max-width: 760px) 100vw, 760px" src={article.image_url} /></figure>}
          <div className="article-rule" />
          <div className="article-body">{article.content.split(/\n\s*\n/).map((paragraph, index) => {
            const image = parseInlineImage(paragraph);
            return image
              ? <figure className="article-inline-image" key={index} style={{ aspectRatio: `${image.width} / ${image.height}` }}><Image alt={image.alt} fill sizes="(max-width: 760px) 100vw, 660px" src={image.url} /></figure>
              : <p key={index}>{paragraph}</p>;
          })}</div>
        </article>

        <section className="comments-section" id="comentarios" aria-labelledby="comments-title">
          <div className="comments-heading"><div><p className="overline">LA PLAZA SIGUE ABIERTA</p><h2 id="comments-title">Comentarios <span>{result.comments.length}</span></h2></div><Link href="/" className="comments-back">Periódico TK</Link></div>
          {query.error === "comentario" && <div className="form-error" role="alert">No se pudo publicar. Revisa que el comentario tenga entre 1 y 2.000 caracteres.</div>}
          {query.error === "configuracion" && <div className="form-error" role="alert">La conexión con la base de datos no está disponible.</div>}
          {result.configured && user ? (
            <form action={postComment} className="comment-form">
              <input name="news_id" type="hidden" value={article.id} />
              <input name="slug" type="hidden" value={article.slug} />
              <label htmlFor="comment-body">Tu comentario</label>
              <textarea id="comment-body" maxLength={2000} name="body" placeholder="Aporta una idea, una pregunta o una memoria…" required rows={4} />
              <div className="comment-form-foot"><small>Como {typeof user.user_metadata.display_name === "string" ? user.user_metadata.display_name : user.email}</small><button className="comment-submit" type="submit">Publicar comentario →</button></div>
            </form>
          ) : (
            <div className="comments-readonly"><p>{result.configured ? "Inicia sesión con una cuenta de lector para participar." : "Los comentarios se activarán al conectar Supabase."}</p>{result.configured && <Link href={`/login?next=${encodeURIComponent(`/noticias/${article.slug}#comentarios`)}`}>Iniciar sesión o registrarse →</Link>}</div>
          )}
          {result.comments.length > 0 ? (
            <div className="comment-list">{result.comments.map((comment) => <article className="comment-item" key={comment.id}><div className="comment-avatar">{comment.author_name.slice(0, 2).toUpperCase()}</div><div className="comment-content"><div className="comment-meta"><b>{comment.author_name}</b><time dateTime={comment.created_at}>{new Intl.DateTimeFormat("es", { dateStyle: "medium", timeStyle: "short" }).format(new Date(comment.created_at))}</time></div><p>{comment.body}</p></div></article>)}</div>
          ) : (
            <p className="no-comments">Todavía no hay comentarios. Esta conversación empieza contigo.</p>
          )}
        </section>
      </>}
    </main>
  );
}
