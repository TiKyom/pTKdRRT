"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import { signOut } from "@/app/actions/auth";
import type { ArticleWithCount } from "@/lib/news";
import { createClient } from "@/lib/supabase/client";

const sections = ["Portada", "Rumores", "Foro"] as const;

type HomeFeedProps = {
  articles: ArticleWithCount[];
  configured: boolean;
  databaseError: boolean;
  user: { id: string; email: string; displayName: string; isAdmin: boolean } | null;
  registeredCount: number;
  profile: { avatar_url: string | null; handle: string | null } | null;
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("es", { day: "numeric", month: "short" }).format(new Date(value));
}

export function HomeFeed({ articles, configured, databaseError, user, registeredCount, profile }: HomeFeedProps) {
  const [activeSection, setActiveSection] = useState<(typeof sections)[number]>("Portada");
  const [query, setQuery] = useState("");
  const [theme, setTheme] = useState<"light" | "dark">(
    () => (typeof document !== "undefined" && document.documentElement.dataset.theme === "dark" ? "dark" : "light"),
  );
  const [editionDate, setEditionDate] = useState("Edición de hoy");
  const [onlineCount, setOnlineCount] = useState(1);

  useEffect(() => {
    const formattedDate = new Intl.DateTimeFormat("es", {
      weekday: "long",
      day: "numeric",
      month: "long",
    }).format(new Date());
    const timer = window.setTimeout(
      () => setEditionDate(`Edición del ${formattedDate}`),
      0,
    );
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!configured) {
      return;
    }

    const supabase = createClient();
    const channel = supabase.channel("tluexia-online", {
      config: { presence: { key: crypto.randomUUID() } },
    });

    channel.on("presence", { event: "sync" }, () => {
      setOnlineCount(Math.max(1, Object.keys(channel.presenceState()).length));
    });

    void channel.subscribe(async (status) => {
      if (status === "SUBSCRIBED") {
        await channel.track({
          page: window.location.pathname,
          connected_at: new Date().toISOString(),
        });
      }
    });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [configured]);

  function toggleTheme() {
    const nextTheme = theme === "light" ? "dark" : "light";
    setTheme(nextTheme);
    document.documentElement.dataset.theme = nextTheme;
    localStorage.setItem("tluexia-theme", nextTheme);
  }
  const featuredArticle = articles.find((article) => article.featured) ?? articles[0];
  const remainingArticles = articles.filter((article) => article.id !== featuredArticle?.id);
  const filteredStories = remainingArticles.filter((story) => {
    const matchesSection =
      activeSection === "Portada" || story.category === activeSection;
    const searchText = `${story.title} ${story.summary} ${story.category}`.toLowerCase();
    return matchesSection && searchText.includes(query.trim().toLowerCase());
  });
  const discussionStories = articles.filter((article) => article.category === "Foro").slice(0, 3);

  return (
    <div className="site-shell">
      <div className="utility-bar">
        <div className="utility-inner">
          <span className="edition"><i className="live-dot" /> {editionDate}</span>
          <span className="utility-note">Año 243 del Reino · Tomo XXVII</span>
          <div className="utility-actions">
            <button
              aria-label={theme === "light" ? "Activar modo oscuro" : "Activar modo claro"}
              aria-pressed={theme === "dark"}
              className="theme-switch"
              onClick={toggleTheme}
              type="button"
            >
              <span className="theme-switch-track" aria-hidden="true">
                <span className="theme-switch-thumb">{theme === "light" ? "☀" : "☾"}</span>
              </span>
            </button>
            <Link href="#foro" className="utility-link">Comunidad del reino <span aria-hidden="true">↗</span></Link>
          </div>
        </div>
      </div>

      <header className="masthead wrap">
        <div className="masthead-mark" aria-hidden="true"><span>TK</span><i /></div>
        <div className="masthead-copy">
          <p className="kingdom-name">Del Reino Real de Tluexia</p>
          <Link href="/" className="wordmark">Periódico <span>TK</span></Link>
          <p className="masthead-motto">Noticias, memoria y conversación desde el corazón del reino</p>
        </div>
        <div className="account-actions">
          {user ? (
            <>
              <span className="account-name">{user.displayName}<small>{user.isAdmin ? "Administración" : "Lector"}</small></span>
              {user.isAdmin && <Link className="admin-shortcut" href="/admin/noticias">Administrar</Link>}
              <form action={signOut}><button className="signout-button" type="submit">Salir</button></form>
            </>
          ) : (
            <Link className="forum-cta" href="/login"><span className="forum-cta-icon" aria-hidden="true">✳</span><span>Entrar<small>o crear cuenta</small></span><b aria-hidden="true">→</b></Link>
          )}
        </div>
      </header>

      <nav className="section-nav" aria-label="Secciones del periódico">
        <div className="wrap nav-inner">
          <Link href="/" className="nav-home" aria-label="Ir a portada">⌂</Link>
          {sections.map((section) =>
            section === "Rumores" ? (
              <Link className="nav-item" href="/rumores" key={section}>{section}</Link>
            ) : section === "Foro" ? (
              <Link className="nav-item" href="/foro" key={section}>{section}</Link>
            ) : (
              <button
                className={activeSection === section ? "nav-item active" : "nav-item"}
                key={section}
                onClick={() => setActiveSection(section)}
                type="button"
              >
                {section}
              </button>
            ),
          )}
          <Link href="#archivo" className="nav-archive">Archivo <span aria-hidden="true">⌄</span></Link>
        </div>
      </nav>

      <div className="bulletin-bar">
        <div className="wrap bulletin-inner"><span className="bulletin-label">En el reino</span><p>Edición actualizada · Conversaciones abiertas · Los rumores se publican de forma anónima</p><span className="bulletin-arrow" aria-hidden="true">»</span></div>
      </div>

      <main id="portada" className="wrap page-content">
        {!configured && <div className="setup-notice"><b>Vista previa</b><span>Conecta Supabase para guardar noticias, cuentas y comentarios.</span></div>}
        {databaseError && <div className="setup-notice error"><b>No se pudo leer la base de datos</b><span>Revisa la migración de Supabase y las variables de entorno.</span></div>}
        <div className="page-kicker"><span>PORTADA</span><span className="kicker-rule" /><span>Lo que sucede, lo que importa</span></div>

        <div className="front-grid">
          <section className="lead-column" aria-labelledby="lead-title">
            {featuredArticle ? (
              <article className="lead-story">
                <div className={featuredArticle.image_url ? "lead-art has-cover" : "lead-art"} role="img" aria-label={featuredArticle.image_url ? featuredArticle.title : "El puente de Carlos y el castillo de Praga al anochecer"} style={featuredArticle.image_width && featuredArticle.image_height ? { aspectRatio: `${featuredArticle.image_width} / ${featuredArticle.image_height}` } : undefined}>
                  {featuredArticle.image_url && <Image alt={featuredArticle.title} className="lead-cover-image" fill priority sizes="(max-width: 820px) 100vw, 55vw" src={featuredArticle.image_url} />}
                  {!featuredArticle.image_url && <div className="art-caption"><span>PUENTE DE CARLOS · PRAGA</span><span>FOTO: WILLIAM ZHANG / UNSPLASH</span></div>}
                </div>
                <div className="lead-copy">
                  <div className="story-eyebrow"><span className="section-tag">{featuredArticle.category.toUpperCase()}</span><span>Edición {formatDate(featuredArticle.created_at)}</span></div>
                  <h1 id="lead-title"><Link href={`/noticias/${featuredArticle.slug}`}>{featuredArticle.title}</Link></h1>
                  <p className="lead-summary">{featuredArticle.summary}</p>
                  <div className="story-byline"><span className="byline-avatar">{featuredArticle.author_image_url ? <Image alt={featuredArticle.author} fill sizes="31px" src={featuredArticle.author_image_url} /> : featuredArticle.author.slice(0, 2).toUpperCase()}</span><span><b>{featuredArticle.author}</b><small>Redacción del reino · {formatDate(featuredArticle.created_at)}</small></span><Link href={`/noticias/${featuredArticle.slug}#comentarios`} className="comment-link">{featuredArticle.comment_count} respuestas <span aria-hidden="true">↗</span></Link></div>
                  {featuredArticle.updated_at !== featuredArticle.created_at && (
                    <p className="lead-edited">Editado el día {new Intl.DateTimeFormat("es", { dateStyle: "long", timeStyle: "short" }).format(new Date(featuredArticle.updated_at))}</p>
                  )}
                  {user?.isAdmin && <Link className="inline-edit-link" href={`/admin/noticias/${featuredArticle.id}`}>Editar esta noticia</Link>}
                </div>
              </article>
            ) : (
              <div className="no-news"><h1 id="lead-title">Aún no hay noticias publicadas</h1><p>Cuando la redacción publique la primera noticia, aparecerá aquí.</p>{user?.isAdmin && <Link className="archive-button" href="/admin/noticias">Crear primera noticia →</Link>}</div>
            )}

            <section className="news-section" aria-labelledby="news-title">
              <div className="section-heading">
                <div><p className="overline">DESDE LA REDACCIÓN</p><h2 id="news-title">Últimas noticias</h2></div>
                <label className="search-box"><span aria-hidden="true">⌕</span><input aria-label="Buscar noticias" onChange={(event) => setQuery(event.target.value)} placeholder="Buscar en el periódico" value={query} /><kbd>/</kbd></label>
              </div>
              <div className="filter-row" role="group" aria-label="Filtrar noticias por sección">
                {(["Portada", "Foro"] as const).map((section) => <button className={activeSection === section ? "filter-chip selected" : "filter-chip"} key={section} onClick={() => setActiveSection(section)} type="button">{section === "Portada" ? "Todas" : section}</button>)}
              </div>
              <div className="story-list" aria-live="polite">
                {filteredStories.length > 0 ? filteredStories.map((story, index) => (
                  <article className="story-row" key={story.id}>
                    <span className="story-index">{String(index + 1).padStart(2, "0")}</span>
                    <div className="story-row-copy"><div className="story-row-meta"><span>{story.category}</span><span>{formatDate(story.created_at)}{story.updated_at !== story.created_at ? ` · editada el ${formatDate(story.updated_at)}` : ""}</span></div><h3><Link href={`/noticias/${story.slug}`}>{story.title}</Link></h3><p>{story.summary}</p><div className="story-row-foot"><span>Por {story.author}</span><Link href={`/noticias/${story.slug}#comentarios`}>{story.comment_count} comentarios</Link><span className="story-marker">{story.category}</span>{user?.isAdmin && <Link href={`/admin/noticias/${story.id}`}>Editar</Link>}</div></div>
                    <Link href={`/noticias/${story.slug}`} className={story.image_url ? "story-thumbnail has-thumbnail" : "story-thumbnail"} style={story.image_width && story.image_height ? { aspectRatio: `${story.image_width} / ${story.image_height}` } : undefined} aria-label={`Leer ${story.title}`}>
                      {story.image_url ? <Image alt={story.title} fill sizes="(max-width: 560px) 84px, 150px" src={story.image_url} /> : <span className="thumbnail-placeholder" aria-hidden="true">{story.category.slice(0, 2).toUpperCase()}<i>TK</i></span>}
                      <span className="row-arrow" aria-hidden="true">↗</span>
                    </Link>
                  </article>
                )) : <p className="empty-state">No encontramos noticias con esos términos. Prueba otra búsqueda o sección.</p>}
              </div>
              {user?.isAdmin && <Link className="more-link" href="/admin/noticias">Administrar todas las noticias <span aria-hidden="true">→</span></Link>}
            </section>
          </section>

          <aside className="right-rail">
            <section className="rail-panel forum-panel" id="foro" aria-labelledby="forum-title">
              <div className="panel-topline"><span className="status-light" /> PLAZA DEL REINO <span className="panel-live">EN VIVO</span></div>
              <div className="forum-intro"><span className="forum-glyph" aria-hidden="true">✳</span><div><h2 id="forum-title">El foro de Tluexia</h2><p>La conversación continúa aquí.</p></div></div>
              <div className="forum-stats"><span><b>{registeredCount.toLocaleString("es")}</b><small>miembros</small></span><span><b>{onlineCount}</b><small>en línea</small></span><span><b>{articles.length}</b><small>temas hoy</small></span></div>
              <div className="discussion-head"><span>NOTICIAS PARA CONVERSAR</span><span>RESPUESTAS</span></div>
              <div className="discussion-list">{discussionStories.length > 0 ? discussionStories.map((article, index) => <Link className="discussion-row" href={`/noticias/${article.slug}#comentarios`} key={article.id}><span className="discussion-rank">0{index + 1}</span><span className="discussion-copy"><b>{article.title}</b><small>{article.category} · comenta la noticia</small></span><span className="reply-count">{article.comment_count}</span></Link>) : <p className="empty-discussions">Las conversaciones aparecerán al publicar noticias.</p>}</div>
              <Link className="forum-bottom-link" href={featuredArticle ? `/noticias/${featuredArticle.slug}#comentarios` : "/login"}>Ir a los comentarios <span aria-hidden="true">→</span></Link>
            </section>

            <section className="rail-panel notice-panel" aria-labelledby="notice-title">
              <div className="notice-heading"><span className="notice-stamp">EDICIÓN<br />ESPECIAL</span><div><p className="overline">DEL CUADERNO DEL EDITOR</p><h2 id="notice-title">Una plaza para todos</h2></div></div>
              <p>Este periódico también se escribe entre lectores. Comparte una memoria, una pregunta o una noticia de tu comarca.</p>
              <Link href={featuredArticle ? `/noticias/${featuredArticle.slug}#comentarios` : "/login"} className="text-link">Deja tu voz <span aria-hidden="true">↗</span></Link>
            </section>

            <section className="weather-panel" aria-label="El tiempo en Tluexia">
              <div><span className="weather-symbol" aria-hidden="true">☼</span><span><small>TIEMPO EN LA CAPITAL</small><b>Cielo despejado</b></span></div><strong>18°<small>Viento del este · 8 km/h</small></strong>
            </section>
          </aside>
        </div>

        <section className="archive-strip" id="archivo"><div><p className="overline">MEMORIA DEL REINO</p><h2>Todo lo que fuimos, a un clic.</h2><p>Consulta las crónicas y conversaciones que han dado forma a Tluexia.</p></div><Link href="/noticias" className="archive-button">Explorar las noticias <span aria-hidden="true">→</span></Link><span className="archive-watermark" aria-hidden="true">TK</span></section>
      </main>

      {user && (
        <div className="forum-profile-dock">
          <Link className="forum-avatar small" href={`/perfil/${user.id}`} aria-label="Abrir perfil">
            {profile?.avatar_url ? (
              <Image alt="" fill sizes="34px" src={profile.avatar_url} />
            ) : (
              user.displayName.slice(0, 2).toUpperCase()
            )}
          </Link>
          <Link href={`/perfil/${user.id}`} className="forum-profile-dock-name">
            <b>{user.displayName}</b>
            <span>@{profile?.handle ?? "lector"}</span>
          </Link>
          <Link href="/perfil" className="forum-profile-settings" aria-label="Configuración">⚙</Link>
        </div>
      )}

      <footer className="site-footer"><div className="wrap footer-inner"><Link href="/" className="footer-wordmark">Periódico <b>TK</b></Link><span>Del Reino Real de Tluexia · Desde el año 216</span><Link href="/login">La comunidad <span aria-hidden="true">↗</span></Link></div></footer>
    </div>
  );
}
