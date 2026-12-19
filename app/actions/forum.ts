"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser, requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"]);

function authorName(user: NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>) {
  const name = user.user_metadata.display_name;
  if (typeof name === "string" && name.trim().length >= 2) return name.trim().slice(0, 100);
  return (user.email?.split("@")[0] ?? "Lector").slice(0, 100);
}

async function readForumImage(formData: FormData, supabase: Awaited<ReturnType<typeof createClient>>) {
  if (!supabase) return { url: null, width: null, height: null };

  const image = formData.get("image");
  if (!(image instanceof File) || image.size === 0) return { url: null, width: null, height: null };
  if (!allowedTypes.has(image.type) || image.size > MAX_IMAGE_BYTES) {
    throw new Error("imagen");
  }

  const width = Number(formData.get("image_width") ?? 0);
  const height = Number(formData.get("image_height") ?? 0);
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new Error("imagen");
  }
  if (width > 12000 || height > 12000) throw new Error("imagen");

  const extension = image.type.split("/")[1].replace("jpeg", "jpg");
  const path = `posts/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage
    .from("forum-images")
    .upload(path, image, { contentType: image.type, upsert: false });
  if (error) throw new Error("imagen");

  return {
    url: supabase.storage.from("forum-images").getPublicUrl(path).data.publicUrl,
    width,
    height,
  };
}

export async function publishForumPost(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?error=sesion&next=%2Fforo");

  const body = String(formData.get("body") ?? "").trim();
  if (body.length < 1 || body.length > 5000) redirect("/foro?error=contenido");

  const supabase = await createClient();
  if (!supabase) redirect("/foro?error=configuracion");

  let image;
  try {
    image = await readForumImage(formData, supabase);
  } catch {
    redirect("/foro?error=imagen");
  }

  const { error } = await supabase.from("forum_posts").insert({
    user_id: user.id,
    author_name: authorName(user),
    body,
    image_url: image.url,
    image_width: image.width,
    image_height: image.height,
  });
  if (error) redirect("/foro?error=publicar");

  revalidatePath("/foro");
  redirect("/foro");
}

export async function publishForumReply(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?error=sesion&next=%2Fforo");

  const postId = String(formData.get("post_id") ?? "");
  const body = String(formData.get("body") ?? "").trim();
  if (!postId || body.length < 1 || body.length > 2000) {
    redirect(postId ? `/foro/${postId}?error=contenido` : "/foro");
  }

  const supabase = await createClient();
  if (!supabase) redirect(`/foro/${postId}?error=configuracion`);

  let image;
  try {
    image = await readForumImage(formData, supabase);
  } catch {
    redirect(`/foro/${postId}?error=imagen`);
  }

  const { error } = await supabase.from("forum_replies").insert({
    post_id: postId,
    user_id: user.id,
    author_name: authorName(user),
    body,
    image_url: image.url,
    image_width: image.width,
    image_height: image.height,
  });
  if (error) redirect(`/foro/${postId}?error=responder`);

  revalidatePath(`/foro/${postId}`);
  revalidatePath("/foro");
  redirect(`/foro/${postId}`);
}

export async function moderateForumPost(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!id || !["visible", "hidden", "deleted"].includes(status)) redirect("/foro?error=moderacion");

  const supabase = await createClient();
  if (!supabase) redirect("/foro?error=configuracion");
  const user = await getCurrentUser();

  if (status === "deleted") {
    await supabase.from("forum_posts").delete().eq("id", id);
  } else {
    await supabase.from("forum_posts").update({
      status: status as "visible" | "hidden",
      moderated_at: status === "visible" ? null : new Date().toISOString(),
      moderated_by: status === "visible" ? null : user?.id ?? null,
    }).eq("id", id);
  }

  revalidatePath("/foro");
  revalidatePath(`/foro/${id}`);
  redirect("/foro");
}

export async function moderateForumReply(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const postId = String(formData.get("post_id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!id || !["visible", "hidden", "deleted"].includes(status)) redirect(postId ? `/foro/${postId}?error=moderacion` : "/foro");

  const supabase = await createClient();
  if (!supabase) redirect(postId ? `/foro/${postId}?error=configuracion` : "/foro");
  const user = await getCurrentUser();

  if (status === "deleted") {
    await supabase.from("forum_replies").delete().eq("id", id);
  } else {
    await supabase.from("forum_replies").update({
      status: status as "visible" | "hidden",
      moderated_at: status === "visible" ? null : new Date().toISOString(),
      moderated_by: status === "visible" ? null : user?.id ?? null,
    }).eq("id", id);
  }

  revalidatePath(postId ? `/foro/${postId}` : "/foro");
  revalidatePath("/foro");
  redirect(postId ? `/foro/${postId}` : "/foro");
}

function safeForumReturnPath(value: string) {
  return value.startsWith("/") && !value.startsWith("//") && !value.includes("\\")
    ? value
    : "/foro";
}

async function toggleForumRelation(
  table: "forum_post_likes" | "forum_post_reposts" | "forum_post_saves",
  postId: string,
  userId: string,
) {
  const supabase = await createClient();
  if (!supabase) return false;

  const { data: existing } = await supabase
    .from(table)
    .select("post_id")
    .eq("post_id", postId)
    .eq("user_id", userId)
    .maybeSingle();

  if (existing) {
    const { error } = await supabase
      .from(table)
      .delete()
      .eq("post_id", postId)
      .eq("user_id", userId);
    return !error;
  }

  const { error } = await supabase
    .from(table)
    .insert({ post_id: postId, user_id: userId });
  return !error;
}

export async function toggleForumLike(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?error=sesion&next=%2Fforo");
  const postId = String(formData.get("post_id") ?? "");
  const returnTo = safeForumReturnPath(String(formData.get("return_to") ?? "/foro"));
  if (!postId) redirect(returnTo);
  await toggleForumRelation("forum_post_likes", postId, user.id);
  revalidatePath("/foro");
  revalidatePath(returnTo);
  redirect(returnTo);
}

export async function toggleForumRepost(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?error=sesion&next=%2Fforo");
  const postId = String(formData.get("post_id") ?? "");
  const returnTo = safeForumReturnPath(String(formData.get("return_to") ?? "/foro"));
  if (!postId) redirect(returnTo);
  await toggleForumRelation("forum_post_reposts", postId, user.id);
  revalidatePath("/foro");
  revalidatePath(returnTo);
  redirect(returnTo);
}

export async function toggleForumSave(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?error=sesion&next=%2Fforo");
  const postId = String(formData.get("post_id") ?? "");
  const returnTo = safeForumReturnPath(String(formData.get("return_to") ?? "/foro"));
  if (!postId) redirect(returnTo);
  await toggleForumRelation("forum_post_saves", postId, user.id);
  revalidatePath("/foro");
  revalidatePath(returnTo);
  redirect(returnTo);
}

async function toggleReplyRelation(
  table: "forum_reply_likes" | "forum_reply_reposts" | "forum_reply_saves",
  replyId: string,
  userId: string,
) {
  const supabase = await createClient();
  if (!supabase) return false;
  const { data: existing } = await supabase
    .from(table)
    .select("reply_id")
    .eq("reply_id", replyId)
    .eq("user_id", userId)
    .maybeSingle();
  if (existing) {
    const { error } = await supabase.from(table).delete().eq("reply_id", replyId).eq("user_id", userId);
    return !error;
  }
  const { error } = await supabase.from(table).insert({ reply_id: replyId, user_id: userId });
  return !error;
}

function replyReturnPath(formData: FormData, fallbackPostId: string) {
  const value = String(formData.get("return_to") ?? "");
  return value.startsWith("/") && !value.startsWith("//") && !value.includes("\\")
    ? value
    : `/foro/${fallbackPostId}`;
}

export async function toggleForumReplyLike(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?error=sesion&next=%2Fforo");
  const replyId = String(formData.get("reply_id") ?? "");
  const postId = String(formData.get("post_id") ?? "");
  if (!replyId) redirect(replyReturnPath(formData, postId));
  await toggleReplyRelation("forum_reply_likes", replyId, user.id);
  const returnTo = replyReturnPath(formData, postId);
  revalidatePath(returnTo);
  revalidatePath("/foro");
  redirect(returnTo);
}

export async function toggleForumReplyRepost(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?error=sesion&next=%2Fforo");
  const replyId = String(formData.get("reply_id") ?? "");
  const postId = String(formData.get("post_id") ?? "");
  if (!replyId) redirect(replyReturnPath(formData, postId));
  await toggleReplyRelation("forum_reply_reposts", replyId, user.id);
  const returnTo = replyReturnPath(formData, postId);
  revalidatePath(returnTo);
  revalidatePath("/foro");
  redirect(returnTo);
}

export async function toggleForumReplySave(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?error=sesion&next=%2Fforo");
  const replyId = String(formData.get("reply_id") ?? "");
  const postId = String(formData.get("post_id") ?? "");
  if (!replyId) redirect(replyReturnPath(formData, postId));
  await toggleReplyRelation("forum_reply_saves", replyId, user.id);
  const returnTo = replyReturnPath(formData, postId);
  revalidatePath(returnTo);
  revalidatePath("/foro");
  redirect(returnTo);
}
