"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"]);

export async function updateProfile(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?error=sesion&next=%2Fperfil");

  const displayName = String(formData.get("display_name") ?? "").trim();
  const handle = String(formData.get("handle") ?? "").trim().replace(/^@/, "").toLowerCase();
  const bio = String(formData.get("bio") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (displayName.length < 2 || displayName.length > 80) redirect("/perfil?error=campos");
  if (!/^[a-z0-9_]{3,30}$/.test(handle)) redirect("/perfil?error=usuario");
  if (bio.length > 300) redirect("/perfil?error=biografia");
  if (password && password.length < 10) redirect("/perfil?error=clave");

  const supabase = await createClient();
  if (!supabase) redirect("/perfil?error=configuracion");

  const { error: handleError } = await supabase
    .from("reader_profiles")
    .update({
      display_name: displayName,
      handle,
      bio: bio || null,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", user.id);
  if (handleError) redirect("/perfil?error=usuario");

  const { error: metadataError } = await supabase.auth.updateUser({
    data: { display_name: displayName },
  });
  if (metadataError) redirect("/perfil?error=publicar");

  if (password) {
    const { error: passwordError } = await supabase.auth.updateUser({ password });
    if (passwordError) redirect("/perfil?error=clave");
  }

  revalidatePath("/perfil");
  revalidatePath(`/perfil/${user.id}`);
  revalidatePath("/foro");
  redirect("/perfil?notice=guardado");
}

export async function updateProfileImage(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?error=sesion&next=%2Fperfil");

  const image = formData.get("image");
  if (!(image instanceof File) || image.size === 0) redirect("/perfil?error=foto");
  if (!allowedTypes.has(image.type) || image.size > MAX_IMAGE_BYTES) redirect("/perfil?error=foto");

  const supabase = await createClient();
  if (!supabase) redirect("/perfil?error=configuracion");

  const width = Number(formData.get("image_width") ?? 0);
  const height = Number(formData.get("image_height") ?? 0);
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1 ||
    width > 12000 ||
    height > 12000
  ) {
    redirect("/perfil?error=foto");
  }

  const extension = image.type.split("/")[1].replace("jpeg", "jpg");
  const path = `${user.id}/${crypto.randomUUID()}.${extension}`;
  const { error: uploadError } = await supabase.storage
    .from("profile-images")
    .upload(path, image, { contentType: image.type, upsert: false });
  if (uploadError) redirect("/perfil?error=foto");

  const url = supabase.storage.from("profile-images").getPublicUrl(path).data.publicUrl;
  const { error } = await supabase
    .from("reader_profiles")
    .update({
      avatar_url: url,
      avatar_width: width,
      avatar_height: height,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", user.id);
  if (error) redirect("/perfil?error=foto");

  revalidatePath("/perfil");
  revalidatePath(`/perfil/${user.id}`);
  revalidatePath("/foro");
  redirect("/perfil?notice=foto");
}

export async function updateProfileBanner(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?error=sesion&next=%2Fperfil");

  const image = formData.get("image");
  if (!(image instanceof File) || image.size === 0) redirect("/perfil?error=banner");
  if (!allowedTypes.has(image.type) || image.size > MAX_IMAGE_BYTES) redirect("/perfil?error=banner");

  const width = Number(formData.get("banner_width") ?? 0);
  const height = Number(formData.get("banner_height") ?? 0);
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width > 12000 || height > 12000) {
    redirect("/perfil?error=banner");
  }

  const supabase = await createClient();
  if (!supabase) redirect("/perfil?error=configuracion");

  const extension = image.type.split("/")[1].replace("jpeg", "jpg");
  const path = `${user.id}/banner-${crypto.randomUUID()}.${extension}`;
  const { error: uploadError } = await supabase.storage
    .from("profile-images")
    .upload(path, image, { contentType: image.type, upsert: false });
  if (uploadError) redirect("/perfil?error=banner");

  const url = supabase.storage.from("profile-images").getPublicUrl(path).data.publicUrl;
  const { error } = await supabase
    .from("reader_profiles")
    .update({
      banner_url: url,
      banner_width: width,
      banner_height: height,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", user.id);
  if (error) redirect("/perfil?error=banner");

  revalidatePath("/perfil");
  revalidatePath(`/perfil/${user.id}`);
  revalidatePath("/foro");
  redirect("/perfil?notice=banner");
}

export async function toggleFollow(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?error=sesion&next=%2Fforo");

  const followingId = String(formData.get("following_id") ?? "");
  if (!followingId || followingId === user.id) redirect("/foro");

  const supabase = await createClient();
  if (!supabase) redirect("/foro?error=configuracion");

  const { data: existing } = await supabase
    .from("user_follows")
    .select("follower_id")
    .eq("follower_id", user.id)
    .eq("following_id", followingId)
    .maybeSingle();

  if (existing) {
    await supabase
      .from("user_follows")
      .delete()
      .eq("follower_id", user.id)
      .eq("following_id", followingId);
  } else {
    await supabase
      .from("user_follows")
      .insert({ follower_id: user.id, following_id: followingId });
  }

  revalidatePath("/foro");
  revalidatePath(`/perfil/${followingId}`);
  const returnTo = String(formData.get("return_to") ?? "/foro");
  redirect(
    returnTo.startsWith("/") && !returnTo.startsWith("//") && !returnTo.includes("\\")
      ? returnTo
      : "/foro",
  );
}
