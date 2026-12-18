"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser, requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"]);

export async function publishRumor(formData: FormData) {
  const body = String(formData.get("body") ?? "").trim();
  if (body.length < 1 || body.length > 5000) redirect("/rumores?error=contenido");

  const supabase = await createClient();
  if (!supabase) redirect("/rumores?error=configuracion");

  let imageUrl: string | null = null;
  let imageWidth: number | null = null;
  let imageHeight: number | null = null;
  const image = formData.get("image");
  if (image instanceof File && image.size > 0) {
    if (!allowedTypes.has(image.type) || image.size > MAX_IMAGE_BYTES) {
      redirect("/rumores?error=imagen");
    }

    const extension = image.type.split("/")[1].replace("jpeg", "jpg");
    const path = `cards/${crypto.randomUUID()}.${extension}`;
    const { error: uploadError } = await supabase.storage
      .from("rumor-images")
      .upload(path, image, { contentType: image.type, upsert: false });
    if (uploadError) redirect("/rumores?error=imagen");
    imageUrl = supabase.storage.from("rumor-images").getPublicUrl(path).data.publicUrl;
    imageWidth = Number(formData.get("image_width") ?? 0);
    imageHeight = Number(formData.get("image_height") ?? 0);
    if (
      !Number.isInteger(imageWidth) ||
      !Number.isInteger(imageHeight) ||
      imageWidth < 1 ||
      imageHeight < 1 ||
      imageWidth > 12000 ||
      imageHeight > 12000
    ) {
      await supabase.storage.from("rumor-images").remove([path]);
      redirect("/rumores?error=imagen");
    }
  }

  const { error } = await supabase.from("rumors").insert({
    body,
    image_url: imageUrl,
    image_width: imageWidth,
    image_height: imageHeight,
  });
  if (error) redirect("/rumores?error=publicar");

  revalidatePath("/rumores");
  redirect("/rumores");
}

export async function moderateRumor(formData: FormData) {
  await requireAdmin();

  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!id || !["visible", "hidden", "deleted"].includes(status)) {
    redirect("/rumores?error=moderacion");
  }

  const supabase = await createClient();
  if (!supabase) redirect("/rumores?error=configuracion");

  const user = await getCurrentUser();
  if (status === "deleted") {
    const { error } = await supabase.from("rumors").delete().eq("id", id);
    if (error) redirect("/rumores?error=moderacion");
  } else {
    const { error } = await supabase
      .from("rumors")
      .update({
        status: status as "visible" | "hidden",
        moderated_at: status === "visible" ? null : new Date().toISOString(),
        moderated_by: status === "visible" ? null : user?.id ?? null,
      })
      .eq("id", id);
    if (error) redirect("/rumores?error=moderacion");
  }

  revalidatePath("/rumores");
  redirect("/rumores");
}
