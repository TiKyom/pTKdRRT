"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { NewsCategory } from "@/lib/database.types";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const categories: NewsCategory[] = ["Portada", "Foro"];

function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function readNews(formData: FormData) {
  const title = String(formData.get("title") ?? "").trim();
  const summary = String(formData.get("summary") ?? "").trim();
  const content = String(formData.get("content") ?? "").trim();
  const category = String(formData.get("category") ?? "");
  const author = String(formData.get("author") ?? "").trim();
  const imageUrl = String(formData.get("image_url") ?? "").trim();
  const imageWidthValue = Number(formData.get("image_width") ?? 0);
  const imageHeightValue = Number(formData.get("image_height") ?? 0);
  const authorImageUrl = String(formData.get("author_image_url") ?? "").trim();
  const authorImageWidthValue = Number(formData.get("author_image_width") ?? 0);
  const authorImageHeightValue = Number(formData.get("author_image_height") ?? 0);
  const storagePrefix = `${process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "")}/storage/v1/object/public/news-images/`;

  if (
    title.length < 5 || title.length > 180 ||
    summary.length < 10 || summary.length > 400 ||
    content.length < 20 || content.length > 30000 ||
    author.length < 2 || author.length > 100 ||
    !categories.includes(category as NewsCategory) ||
    (imageUrl && (!storagePrefix || !imageUrl.startsWith(storagePrefix))) ||
    (imageUrl && (!Number.isInteger(imageWidthValue) || !Number.isInteger(imageHeightValue) || imageWidthValue < 1 || imageHeightValue < 1 || imageWidthValue > 12000 || imageHeightValue > 12000)) ||
    (authorImageUrl && (!storagePrefix || !authorImageUrl.startsWith(storagePrefix)))
    ||
    (authorImageUrl && (!Number.isInteger(authorImageWidthValue) || !Number.isInteger(authorImageHeightValue) || authorImageWidthValue < 1 || authorImageHeightValue < 1 || authorImageWidthValue > 12000 || authorImageHeightValue > 12000))
  ) {
    return null;
  }

  return {
    title,
    slug: slugify(String(formData.get("slug") || title)),
    summary,
    content,
    category: category as NewsCategory,
    author,
    featured: formData.get("featured") === "on",
    image_url: imageUrl || null,
    image_width: imageUrl ? imageWidthValue : null,
    image_height: imageUrl ? imageHeightValue : null,
    author_image_url: authorImageUrl || null,
    author_image_width: authorImageUrl ? authorImageWidthValue : null,
    author_image_height: authorImageUrl ? authorImageHeightValue : null,
  };
}

function revalidateNews(slug?: string) {
  revalidatePath("/");
  revalidatePath("/admin/noticias");
  revalidatePath("/noticias");
  revalidatePath("/noticias/[slug]", "page");
  if (slug) revalidatePath(`/noticias/${slug}`);
}

export async function createArticle(formData: FormData) {
  await requireAdmin();
  const article = readNews(formData);
  if (!article || article.slug.length < 2) redirect("/admin/noticias?error=campos");

  const supabase = await createClient();
  if (!supabase) redirect("/admin/noticias?error=conexion");

  const { data, error } = await supabase.from("news").insert(article).select("slug").single();
  if (error || !data) redirect("/admin/noticias?error=guardar");

  revalidateNews(data.slug);
  redirect(`/noticias/${data.slug}`);
}

export async function updateArticle(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const article = readNews(formData);
  if (!id || !article || article.slug.length < 2) redirect("/admin/noticias?error=campos");

  const supabase = await createClient();
  if (!supabase) redirect("/admin/noticias?error=conexion");

  const { error } = await supabase.from("news").update(article).eq("id", id);
  if (error) redirect("/admin/noticias?error=guardar");

  revalidateNews(article.slug);
  redirect(`/noticias/${article.slug}`);
}

export async function deleteArticle(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  if (!id) redirect("/admin/noticias?error=campos");

  const supabase = await createClient();
  if (!supabase) redirect("/admin/noticias?error=conexion");

  const { error } = await supabase.from("news").delete().eq("id", id);
  if (error) redirect("/admin/noticias?error=guardar");

  revalidateNews();
  redirect("/admin/noticias?notice=eliminada");
}
