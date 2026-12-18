import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { deleteArticle } from "@/app/actions/news";
import { requireAdmin } from "@/lib/auth";
import { getNewsFeed } from "@/lib/news";
import { ArticleEditorForm } from "@/app/admin/noticias/article-editor-form";

const errors: Record<string, string> = {
  campos: "Revisa los campos y sus límites de caracteres.",
  conexion: "No se pudo conectar con Supabase.",
  guardar: "No se pudo guardar. Comprueba que el slug de la noticia sea único.",
};

export default function AdminNewsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  return <Suspense fallback={<main className="wrap admin-page">Cargando administración…</main>}><AdminNews searchParams={searchParams} /></Suspense>;
}

async function AdminNews({ searchParams }: { searchParams: Promise<{ error?: string; notice?: string }> }) {
  await connection();
  await requireAdmin();
  const [feed, params] = await Promise.all([getNewsFeed(), searchParams]);

  return (
    <main className="wrap admin-page">
      <Link href="/" className="back-to-news">← Volver al periódico</Link>
      <div className="admin-heading"><div><p className="overline">REDACCIÓN</p><h1>Administrar noticias</h1></div><span className="admin-role-label">Sesión de administrador</span></div>
      {params.error && <div className="form-error" role="alert">{errors[params.error] ?? "No se pudo completar la operación."}</div>}
      {params.notice === "eliminada" && <div className="form-success" role="status">La noticia fue eliminada.</div>}

      <section className="admin-section">
        <p className="overline">NUEVA PUBLICACIÓN</p>
        <ArticleEditorForm />
      </section>

      <section className="admin-section">
        <div className="admin-list-heading"><div><p className="overline">PUBLICACIONES</p><h2>Noticias existentes</h2></div><span>{feed.articles.length} noticias</span></div>
        <div className="admin-news-list">{feed.articles.map((article) => <article className="admin-news-row" key={article.id}><div><span>{article.category} · {new Intl.DateTimeFormat("es", { dateStyle: "medium" }).format(new Date(article.created_at))}{article.featured ? " · Principal" : ""}</span><h3>{article.title}</h3><small>{article.comment_count} comentarios · /noticias/{article.slug}</small></div><div className="admin-row-actions"><Link href={`/admin/noticias/${article.id}`}>Editar</Link><form action={deleteArticle}><input name="id" type="hidden" value={article.id} /><button className="delete-button" type="submit">Eliminar</button></form></div></article>)}</div>
        {feed.databaseError && <p className="form-error">No fue posible leer las noticias de Supabase.</p>}
      </section>
    </main>
  );
}
