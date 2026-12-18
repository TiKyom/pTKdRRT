"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

function safeReturnPath(formData: FormData) {
  const value = String(formData.get("next") ?? "");
  return value.startsWith("/") && !value.startsWith("//") && !value.includes("\\")
    ? value
    : "/";
}

export async function signIn(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const returnPath = safeReturnPath(formData);

  const nextQuery = returnPath === "/" ? "" : `&next=${encodeURIComponent(returnPath)}`;
  if (!email || !password) redirect(`/login?error=campos${nextQuery}`);

  const supabase = await createClient();
  if (!supabase) redirect(`/login?error=configuracion${nextQuery}`);

  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) redirect(`/login?error=credenciales${nextQuery}`);

  redirect(returnPath);
}

export async function signUp(formData: FormData) {
  const displayName = String(formData.get("display_name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const returnPath = safeReturnPath(formData);
  const nextQuery = returnPath === "/" ? "" : `&next=${encodeURIComponent(returnPath)}`;

  if (displayName.length < 2 || displayName.length > 80 || !email || password.length < 10) {
    redirect(`/login?mode=registro&error=campos${nextQuery}`);
  }

  const supabase = await createClient();
  if (!supabase) redirect(`/login?mode=registro&error=configuracion${nextQuery}`);

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { display_name: displayName } },
  });

  if (error) redirect(`/login?mode=registro&error=registro${nextQuery}`);
  if (!data.session) {
    redirect(`/login?notice=confirmacion${nextQuery}`);
  }

  redirect(returnPath);
}

export async function signOut() {
  const supabase = await createClient();
  if (supabase) await supabase.auth.signOut();
  redirect("/");
}
