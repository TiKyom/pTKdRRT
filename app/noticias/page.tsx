import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { getNewsFeed } from "@/lib/news";

export default function NewsArchivePage() {
  return <Suspense fallback={<main className="wrap archive-page">Cargando el archivo…</main>}><NewsArchive /></Suspense>;
}

async function NewsArchive() {
  await connection();
  const feed = await getNewsFeed();
  return (
    <main className="wrap archive-page">
      <Link href="/" className="back-to-news">← Volver a portada</Link>
      <p className="overline">MEMORIA DEL REINO</p>
      <h1>Archivo de noticias</h1>
      {!feed.configured && <div className="setup-notice"><b>Vista previa</b><span>Conecta Supabase para gestionar el archivo.</span></div>}
      {feed.databaseError && <div className="setup-notice error"><b>No se pudo leer la base de datos</b><span>Revisa la migración de Supabase y las variables de entorno.</span></div>}
      <div className="archive-news-list">{feed.articles.map((article) => <article className="archive-news-row" key={article.id}><div><span>{article.category} · {new Intl.DateTimeFormat("es", { dateStyle: "medium" }).format(new Date(article.created_at))}</span><h2><Link href={`/noticias/${article.slug}`}>{article.title}</Link></h2><p>{article.summary}</p></div><Link href={`/noticias/${article.slug}`} aria-label={`Leer ${article.title}`}>Leer →</Link></article>)}</div>
      {feed.articles.length === 0 && !feed.databaseError && <p className="no-comments">Todavía no hay noticias publicadas.</p>}
    </main>
  );
}
