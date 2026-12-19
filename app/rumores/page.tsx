import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { moderateRumor } from "@/app/actions/rumors";
import { RumorComposer } from "@/app/rumores/rumor-composer";
import { getCurrentUser } from "@/lib/auth";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import type { Rumor } from "@/lib/database.types";

const demoRumors: Rumor[] = [
  {
    id: "demo-rumor-1",
    body: "Mi primer amor. Nunca pude decirle lo que sentía, aunque estuviera frente a mí. A veces todavía me pregunto qué habría pasado si hubiera encontrado las palabras.",
    image_url: null,
    image_width: null,
    image_height: null,
    status: "visible",
    moderated_at: null,
    moderated_by: null,
    created_at: "2026-12-18T10:20:00.000Z",
  },
  {
    id: "demo-rumor-2",
    body: "Hay una plaza que solo aparece los viernes. Cuando cierro los ojos todavía recuerdo la música, las linternas y una puerta que ya no existe.",
    image_url: null,
    image_width: null,
    image_height: null,
    status: "visible",
    moderated_at: null,
    moderated_by: null,
    created_at: "2026-12-18T09:15:00.000Z",
  },
];

function truncateRumorPreview(body: string) {
  const normalized = body.replace(/\s+/g, " ").trim();
  if (normalized.length <= 110) return normalized;
  return `${normalized.slice(0, 107).trimEnd()}...`;
}

export default function RumorsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <Suspense fallback={<main className="rumors-page"><p>Cargando confidencias…</p></main>}>
      <RumorsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function RumorsContent({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await connection();
  const [query, user] = await Promise.all([searchParams, getCurrentUser()]);
  const isAdmin = user?.app_metadata.role === "admin";

  let rumors = demoRumors;
  let configured = false;
  let databaseError = false;

  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    configured = Boolean(supabase);
    if (supabase) {
      const { data, error } = await supabase
        .from("rumors")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) databaseError = true;
      else rumors = (data ?? []) as Rumor[];
    }
  }

  const errors: Record<string, string> = {
    contenido: "Escribe una confidencia antes de publicar.",
    imagen: "La imagen debe ser JPG, PNG, WebP, GIF o AVIF y no superar 8 MB.",
    publicar: "No se pudo publicar la confidencia.",
    configuracion: "La conexión con Supabase no está disponible.",
    moderacion: "No se pudo moderar la confidencia.",
  };

  return (
    <main className="rumors-page">
      <div className="rumors-shell">
        <header className="rumors-header">
          <Link href="/" className="rumors-back">← Periódico TK</Link>
          <div>
            <p className="rumors-kicker">CONFESIONES DEL REINO</p>
            <h1>Rumores</h1>
          </div>
          {isAdmin && <Link className="rumors-admin" href="/admin/noticias">Administración</Link>}
        </header>

        {!configured && <div className="rumors-notice">Vista previa. Conecta Supabase para publicar confidencias reales.</div>}
        {databaseError && <div className="rumors-notice error">No se pudo cargar el tablero de rumores.</div>}
        {query.error && <div className="rumors-notice error" role="alert">{errors[query.error] ?? "No se pudo completar la solicitud."}</div>}

        <RumorComposer />

        <section className="rumor-grid" aria-label="Confidencias públicas">
          {rumors.map((rumor) => (
            <article className="rumor-card" key={rumor.id}>
              <Link className="rumor-card-link" href={`/rumores/${rumor.id}`}>
                <div className="rumor-card-head">
                  <span className="rumor-anonymous">Anónimo</span>
                  <time dateTime={rumor.created_at}>{new Intl.DateTimeFormat("es", { dateStyle: "medium", timeStyle: "short" }).format(new Date(rumor.created_at))}</time>
                </div>
                {rumor.image_url && rumor.image_width && rumor.image_height && (
                  <div
                    className="rumor-card-image"
                    style={{ aspectRatio: `${rumor.image_width} / ${rumor.image_height}` }}
                  >
                    <Image alt="Imagen adjunta al rumor" fill sizes="(max-width: 760px) 100vw, 560px" src={rumor.image_url} />
                  </div>
                )}
                <p className="rumor-card-body">{rumor.status === "hidden" || rumor.status === "deleted" ? "Esta confidencia fue ocultada por un moderador." : truncateRumorPreview(rumor.body)}</p>
              </Link>
              {isAdmin && (
                <div className="rumor-moderation">
                  {rumor.status === "visible" ? (
                    <>
                      <form action={moderateRumor}><input name="id" type="hidden" value={rumor.id} /><input name="status" type="hidden" value="hidden" /><button type="submit">Ocultar</button></form>
                      <form action={moderateRumor}><input name="id" type="hidden" value={rumor.id} /><input name="status" type="hidden" value="deleted" /><button type="submit">Eliminar</button></form>
                    </>
                  ) : (
                    <form action={moderateRumor}><input name="id" type="hidden" value={rumor.id} /><input name="status" type="hidden" value="visible" /><button type="submit">Restaurar</button></form>
                  )}
                </div>
              )}
            </article>
          ))}
          {rumors.length === 0 && <p className="rumors-empty">Todavía no hay rumores publicados.</p>}
        </section>
      </div>
    </main>
  );
}
