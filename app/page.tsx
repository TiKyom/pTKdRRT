import { Suspense } from "react";
import { connection } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getCommunityStats, getNewsFeed } from "@/lib/news";
import { HomeFeed } from "@/app/home-feed";

export default function Home() {
  return (
    <Suspense fallback={<div className="wrap page-content">Cargando la edición de hoy…</div>}>
      <HomeContent />
    </Suspense>
  );
}

async function HomeContent() {
  await connection();
  const [feed, user, community] = await Promise.all([
    getNewsFeed(),
    getCurrentUser(),
    getCommunityStats(),
  ]);
  const currentUser = user
    ? {
        id: user.id,
        email: user.email ?? "",
        displayName:
          typeof user.user_metadata.display_name === "string"
            ? user.user_metadata.display_name
            : user.email?.split("@")[0] ?? "Lector",
        isAdmin: user.app_metadata.role === "admin",
      }
    : null;

  return (
    <HomeFeed
      articles={feed.articles}
      configured={feed.configured}
      databaseError={feed.databaseError}
      user={currentUser}
      registeredCount={community.registered}
    />
  );
}
