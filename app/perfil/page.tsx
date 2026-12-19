import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import type { ReaderProfile } from "@/lib/database.types";
import { ProfileSettings } from "@/app/perfil/profile-settings";

export default function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  return (
    <Suspense fallback={<main className="profile-page">Cargando perfil…</main>}>
      <OwnProfile searchParams={searchParams} />
    </Suspense>
  );
}

async function OwnProfile({ searchParams }: { searchParams: Promise<{ error?: string; notice?: string }> }) {
  await connection();
  const [query, user] = await Promise.all([searchParams, getCurrentUser()]);
  if (!user) notFound();
  if (!isSupabaseConfigured()) notFound();
  const supabase = await createClient();
  if (!supabase) notFound();

  const { data, error } = await supabase
    .from("reader_profiles")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error || !data) notFound();
  const profile = data as ReaderProfile;

  const [{ count: following }, { count: followers }] = await Promise.all([
    supabase.from("user_follows").select("following_id", { count: "exact", head: true }).eq("follower_id", user.id),
    supabase.from("user_follows").select("follower_id", { count: "exact", head: true }).eq("following_id", user.id),
  ]);

  const errors: Record<string, string> = {
    campos: "Revisa el nombre público.",
    usuario: "El usuario no es válido o ya está ocupado.",
    biografia: "La biografía no puede superar 300 caracteres.",
    clave: "La nueva contraseña debe tener al menos 10 caracteres.",
    publicar: "No se pudo actualizar el perfil.",
    configuracion: "La conexión no está disponible.",
    foto: "La foto debe ser válida y pesar 8 MB como máximo.",
    banner: "El banner debe ser válido y pesar 8 MB como máximo.",
  };

  return (
    <main className="profile-page">
      <div className="profile-shell">
        <header className="profile-header">
          <Link href="/foro">← Volver al foro</Link>
          <h1>Configuración</h1>
        </header>
        {query.error && <div className="profile-notice error" role="alert">{errors[query.error] ?? "No se pudo guardar."}</div>}
        {query.notice && <div className="profile-notice" role="status">{query.notice === "foto" ? "Foto actualizada." : query.notice === "banner" ? "Banner actualizado." : "Perfil actualizado."}</div>}
        <div className="profile-summary">
          <b>@{profile.handle ?? "lector"}</b>
          <span>{following ?? 0} siguiendo · {followers ?? 0} seguidores</span>
        </div>
        <ProfileSettings profile={profile} />
      </div>
    </main>
  );
}
