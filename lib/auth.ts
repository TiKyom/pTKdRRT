import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function getCurrentUser() {
  const supabase = await createClient();
  if (!supabase) return null;

  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;

  return data.user;
}

export async function requireAdmin() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?error=sesion");
  if (user.app_metadata.role !== "admin") redirect("/?error=permisos");
  return user;
}
