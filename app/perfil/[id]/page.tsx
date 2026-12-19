import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { toggleFollow } from "@/app/actions/profile";
import { getCurrentUser } from "@/lib/auth";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import type { ReaderProfile } from "@/lib/database.types";

export default function PublicProfilePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<main className="profile-page">Cargando perfil…</main>}>
      <PublicProfile params={params} />
    </Suspense>
  );
}

async function PublicProfile({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const [{ id }, user] = await Promise.all([params, getCurrentUser()]);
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
      </div>
    </main>
  );
}
