import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { moderateRumor } from "@/app/actions/rumors";
import { getCurrentUser } from "@/lib/auth";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import type { Rumor } from "@/lib/database.types";

export default function RumorDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<main className="rumor-detail-page">Cargando rumor…</main>}>
      <RumorDetail params={params} />
    </Suspense>
  );
}

async function RumorDetail({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const user = await getCurrentUser();
  const isAdmin = user?.app_metadata.role === "admin";

  if (!isSupabaseConfigured()) notFound();
  const supabase = await createClient();
  if (!supabase) notFound();

  const { data, error } = await supabase
    .from("rumors")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error || !data) notFound();

  const rumor = data as Rumor;

  return (
    <main className="rumor-detail-page">
      <div className="rumor-detail-shell">
        <header className="rumor-detail-header">
          <Link href="/rumores">← Volver a rumores</Link>
          <span>CONFESIÓN ANÓNIMA</span>
        </header>
        <article className="rumor-detail-card">
          <div className="rumor-detail-meta">
            <span>Anónimo</span>
            <time dateTime={rumor.created_at}>
              {new Intl.DateTimeFormat("es", { dateStyle: "long", timeStyle: "short" }).format(new Date(rumor.created_at))}
            </time>
          </div>
          <p className={rumor.status === "visible" ? "rumor-detail-body" : "rumor-detail-body moderated"}>
            {rumor.status === "visible"
              ? rumor.body
              : "Esta confidencia fue ocultada por un moderador."}
          </p>
          {rumor.image_url && rumor.image_width && rumor.image_height && (
            <figure
              className="rumor-detail-image"
              style={{ aspectRatio: `${rumor.image_width} / ${rumor.image_height}` }}
            >
              <Image
                alt="Imagen adjunta al rumor"
                fill
                priority
                sizes="(max-width: 760px) 100vw, 760px"
                src={rumor.image_url}
              />
            </figure>
          )}
          {isAdmin && (
            <div className="rumor-detail-moderation">
              {rumor.status === "visible" ? (
                <>
                  <form action={moderateRumor}>
                    <input name="id" type="hidden" value={rumor.id} />
                    <input name="status" type="hidden" value="hidden" />
                    <button type="submit">Ocultar</button>
                  </form>
                  <form action={moderateRumor}>
                    <input name="id" type="hidden" value={rumor.id} />
                    <input name="status" type="hidden" value="deleted" />
                    <button type="submit">Eliminar</button>
                  </form>
                </>
              ) : (
                <form action={moderateRumor}>
                  <input name="id" type="hidden" value={rumor.id} />
                  <input name="status" type="hidden" value="visible" />
                  <button type="submit">Restaurar</button>
                </form>
              )}
            </div>
          )}
        </article>
      </div>
    </main>
  );
}
