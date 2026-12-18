import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth";
import { getArticleForAdmin } from "@/lib/news";
import { ArticleEditorForm } from "@/app/admin/noticias/article-editor-form";

export default function EditArticlePage({ params }: { params: Promise<{ id: string }> }) {
  return <Suspense fallback={<main className="wrap admin-page">Cargando noticia…</main>}><EditArticle params={params} /></Suspense>;
}

async function EditArticle({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  await requireAdmin();
  const { id } = await params;
  const article = await getArticleForAdmin(id);
  if (!article) notFound();

  return (
    <main className="wrap admin-page">
      <Link href="/admin/noticias" className="back-to-news">← Volver a administración</Link>
      <div className="admin-heading"><div><p className="overline">REDACCIÓN</p><h1>Editar noticia</h1></div><Link href={`/noticias/${article.slug}`}>Ver publicación ↗</Link></div>
      <section className="admin-section">
        <ArticleEditorForm article={article} />
      </section>
    </main>
  );
}
