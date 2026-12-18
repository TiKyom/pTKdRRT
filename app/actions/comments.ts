"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser, requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export async function postComment(formData: FormData) {
  const slug = String(formData.get("slug") ?? "");
  const newsId = String(formData.get("news_id") ?? "");
  const body = String(formData.get("body") ?? "").trim();
  const articlePath = `/noticias/${slug}`;

  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || !newsId) {
    redirect("/");
  }

  if (body.length < 1 || body.length > 2000) {
    redirect(`${articlePath}?error=comentario#comentarios`);
  }

  const supabase = await createClient();
  if (!supabase) redirect(`${articlePath}?error=configuracion#comentarios`);

  const { data: article } = await supabase
    .from("news")
    .select("id, category")
    .eq("id", newsId)
    .maybeSingle();
  if (!article) redirect("/");

  const user = await getCurrentUser();
  const isRumor = article.category === "Rumores";

  if (!isRumor && !user) {
    redirect(`/login?error=sesion&next=${encodeURIComponent(`${articlePath}#comentarios`)}`);
  }

  const metadataName = user?.user_metadata.display_name;
  const authorName = isRumor
    ? "Anónimo"
    : typeof metadataName === "string" && metadataName.trim().length >= 2
      ? metadataName.trim().slice(0, 100)
      : (user?.email?.split("@")[0] ?? "Lector").slice(0, 100);

  let imageUrl: string | null = null;
  const image = formData.get("image");
  if (isRumor && image instanceof File && image.size > 0) {
    const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"]);
    if (!allowedTypes.has(image.type) || image.size > 8 * 1024 * 1024) {
      redirect(`${articlePath}?error=comentario#comentarios`);
    }

    const extension = image.type.split("/")[1].replace("jpeg", "jpg");
    const path = `${crypto.randomUUID()}.${extension}`;
    const { error: uploadError } = await supabase.storage
      .from("rumor-images")
      .upload(path, image, { contentType: image.type, upsert: false });
    if (uploadError) redirect(`${articlePath}?error=comentario#comentarios`);

    imageUrl = supabase.storage.from("rumor-images").getPublicUrl(path).data.publicUrl;
  }

  const { error } = await supabase.from("comments").insert(
    isRumor
      ? {
          news_id: newsId,
          user_id: null,
          author_name: authorName,
          body,
          is_anonymous: true,
          image_url: imageUrl,
        }
      : {
          news_id: newsId,
          user_id: user!.id,
          author_name: authorName,
          body,
          is_anonymous: false,
          image_url: null,
        },
  );

  if (error) redirect(`${articlePath}?error=comentario#comentarios`);

  revalidatePath(articlePath);
  revalidatePath("/");
  redirect(`${articlePath}#comentarios`);
}

export async function moderateComment(formData: FormData) {
  await requireAdmin();

  const id = String(formData.get("id") ?? "");
  const slug = String(formData.get("slug") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!id || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) redirect("/");
  if (!["visible", "hidden", "deleted"].includes(status)) redirect(`/noticias/${slug}?error=comentario#comentarios`);

  const supabase = await createClient();
  if (!supabase) redirect(`/noticias/${slug}?error=configuracion#comentarios`);

  const user = await getCurrentUser();
  const { error } = await supabase
    .from("comments")
    .update({
      status: status as "visible" | "hidden" | "deleted",
      moderated_at: status === "visible" ? null : new Date().toISOString(),
      moderated_by: status === "visible" ? null : user?.id ?? null,
    })
    .eq("id", id);

  if (error) redirect(`/noticias/${slug}?error=moderacion#comentarios`);

  revalidatePath(`/noticias/${slug}`);
  revalidatePath("/");
  redirect(`/noticias/${slug}#comentarios`);
}
