import type { Article, ArticleComment, Database } from "@/lib/database.types";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

export const demoArticles: Article[] = [
  {
    id: "demo-river",
    slug: "el-reino-vuelve-a-mirar-hacia-el-rio",
    title: "El reino vuelve a mirar hacia el río",
    summary:
      "Tras años de silencio, Tluexia recupera el paseo de ribera y abre un nuevo capítulo para sus barrios más antiguos.",
    content:
      "Durante años, la ribera fue una frontera cotidiana entre la ciudad y el agua. Esta semana, el Consejo anunció la reapertura del paseo y un plan de restauración para los muelles históricos.\n\nLa primera etapa conectará el mercado viejo con los jardines del distrito alto. Los vecinos podrán recorrerla desde el próximo sábado, mientras continúan las obras en los embarcaderos del sur.\n\nLa redacción seguirá el proyecto y recogerá testimonios de las comarcas que viven junto al río.",
    category: "Portada",
    author: "Mara Veld",
    featured: true,
    image_url: null,
    image_width: null,
    image_height: null,
    created_at: "2026-12-18T09:00:00.000Z",
    updated_at: "2026-12-18T09:00:00.000Z",
  },
  {
    id: "demo-archive",
    slug: "archivo-de-invierno-abre-sus-puertas",
    title: "El Consejo abre las puertas del Archivo de Invierno",
    summary:
      "Por primera vez en tres generaciones, los cronistas podrán consultar los mapas del reinado de Alaric II.",
    content:
      "El Archivo de Invierno abrirá una sala de consulta pública para investigadores y lectores. La colección reúne mapas, cartas y registros de viaje del reinado de Alaric II.\n\nLas visitas comenzarán la próxima semana con reserva previa en la biblioteca del Consejo. Una guía acompañará a los grupos durante el recorrido.",
    category: "Portada",
    author: "Mara Veld",
    featured: false,
    image_url: null,
    image_width: null,
    image_height: null,
    created_at: "2026-12-18T08:42:00.000Z",
    updated_at: "2026-12-18T08:42:00.000Z",
  },
  {
    id: "demo-north",
    slug: "ruta-del-norte-reabre-al-comercio",
    title: "La ruta del norte vuelve a estar abierta al comercio",
    summary:
      "Mercaderes y guías confirman el paso seguro por el desfiladero de Ardan tras las nevadas.",
    content:
      "Los puestos de guardia confirmaron la reapertura del paso de Ardan al amanecer. Las caravanas deberán circular en grupos pequeños mientras se retiran los últimos desprendimientos.\n\nLa oficina de caminos recomienda consultar los avisos locales antes de emprender el viaje y agradeció el trabajo de las cuadrillas de las aldeas altas.",
    category: "Portada",
    author: "Ivo de Liria",
    featured: false,
    image_url: null,
    image_width: null,
    image_height: null,
    created_at: "2026-12-18T08:00:00.000Z",
    updated_at: "2026-12-18T08:00:00.000Z",
  },
  {
    id: "demo-bells",
    slug: "campanas-de-san-telmo-sonaran-siete-noches",
    title: "Las campanas de San Telmo sonarán durante siete noches",
    summary:
      "La restauración del carillón inaugura el calendario de la Fiesta de las Linternas.",
    content:
      "El carillón de San Telmo volverá a sonar al caer la tarde durante la Fiesta de las Linternas. La restauración, realizada por artesanos de la capital, conservó las marcas de fundición originales.\n\nEl programa de celebraciones comenzará el próximo jueves con música en la plaza mayor y recorridos guiados por el barrio antiguo.",
    category: "Portada",
    author: "Nerea Sol",
    featured: false,
    image_url: null,
    image_width: null,
    image_height: null,
    created_at: "2026-12-18T06:00:00.000Z",
    updated_at: "2026-12-18T06:00:00.000Z",
  },
  {
    id: "demo-letters",
    slug: "cartas-lectores-memoria-real",
    title: "Cartas de lectores: ¿qué merece guardarse en la memoria real?",
    summary:
      "Abrimos la conversación sobre los relatos cotidianos que también cuentan la historia del reino.",
    content:
      "La historia de Tluexia también vive en las recetas, los nombres de las calles y las historias que pasan de una generación a otra. Invitamos a los lectores a compartir qué recuerdos no deberían perderse.\n\nLa redacción seleccionará algunas cartas para una próxima edición impresa. Se publicarán con el nombre elegido por cada autor.",
    category: "Foro",
    author: "La redacción",
    featured: false,
    image_url: null,
    image_width: null,
    image_height: null,
    created_at: "2026-12-18T04:00:00.000Z",
    updated_at: "2026-12-18T04:00:00.000Z",
  },
  {
    id: "demo-rumor",
    slug: "las-ventanas-de-la-torre-encendida",
    title: "Rumor: las ventanas de la torre se han encendido de madrugada",
    summary:
      "Vecinos de la plaza aseguran haber visto luces azules tras los cristales cerrados de la antigua torre.",
    content:
      "Desde el amanecer, varios vecinos han señalado movimientos y una luz azul tenue en la torre situada al norte de la plaza mayor. Los rumores continúan, aunque hasta ahora no hay confirmación oficial.\n\nEste espacio recoge conversaciones sobre lo que se cuenta por la ciudad. Los comentarios son anónimos y no admiten respuestas.",
    category: "Rumores",
    author: "Voz de la plaza",
    featured: false,
    image_url: null,
    image_width: null,
    image_height: null,
    created_at: "2026-12-18T03:30:00.000Z",
    updated_at: "2026-12-18T03:30:00.000Z",
  },
];

export type ArticleWithCount = Article & { comment_count: number };

export async function getNewsFeed(): Promise<{
  articles: ArticleWithCount[];
  configured: boolean;
  databaseError: boolean;
}> {
  if (!isSupabaseConfigured()) {
    return {
      articles: demoArticles.map((article) => ({ ...article, comment_count: 0 })),
      configured: false,
      databaseError: false,
    };
  }

  const supabase = await createClient();
  if (!supabase) {
    return { articles: [], configured: false, databaseError: false };
  }

  const [newsResult, countsResult] = await Promise.all([
    supabase
      .from("news")
      .select("*")
      .order("featured", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase.from("news_comment_counts").select("news_id, comment_count"),
  ]);

  if (newsResult.error || countsResult.error) {
    return { articles: [], configured: true, databaseError: true };
  }

  const countByNewsId = new Map(
    (countsResult.data ?? []).map((row) => [row.news_id, row.comment_count ?? 0]),
  );
  const articles = (newsResult.data ?? []) as Article[];

  return {
    articles: articles.map((article) => ({
      ...article,
      comment_count: countByNewsId.get(article.id) ?? 0,
    })),
    configured: true,
    databaseError: false,
  };
}

export async function getArticleBySlug(slug: string): Promise<{
  article: Article | null;
  comments: ArticleComment[];
  configured: boolean;
  databaseError: boolean;
}> {
  if (!isSupabaseConfigured()) {
    return {
      article: demoArticles.find((item) => item.slug === slug) ?? null,
      comments: [],
      configured: false,
      databaseError: false,
    };
  }

  const supabase = await createClient();
  if (!supabase) {
    return { article: null, comments: [], configured: false, databaseError: false };
  }

  const { data: article, error } = await supabase
    .from("news")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();

  if (error || !article) {
    return { article: null, comments: [], configured: true, databaseError: Boolean(error) };
  }

  const { data: comments, error: commentsError } = await supabase
    .from("comments")
    .select("id, news_id, author_name, body, created_at, status, moderated_at, moderated_by, is_anonymous, image_url")
    .eq("news_id", article.id)
    .order("created_at", { ascending: false });

  return {
    article: article as Article,
    comments: (comments ?? []) as ArticleComment[],
    configured: true,
    databaseError: Boolean(commentsError),
  };
}

export async function getCommunityStats(): Promise<{ registered: number; configured: boolean }> {
  if (!isSupabaseConfigured()) return { registered: 0, configured: false };

  const supabase = await createClient();
  if (!supabase) return { registered: 0, configured: false };

  const { count, error } = await supabase
    .from("reader_profiles")
    .select("user_id", { count: "exact", head: true });

  return { registered: error ? 0 : (count ?? 0), configured: true };
}

export async function getArticleForAdmin(id: string) {
  const supabase = await createClient();
  if (!supabase) return null;

  const { data } = await supabase.from("news").select("*").eq("id", id).maybeSingle();
  return (data as Article | null) ?? null;
}

export type { Database };
