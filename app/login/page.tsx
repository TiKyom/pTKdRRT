import Link from "next/link";
import { Suspense } from "react";
import { signIn, signUp } from "@/app/actions/auth";
import { isSupabaseConfigured } from "@/lib/supabase/server";

const errors: Record<string, string> = {
  campos: "Revisa los campos. La contraseña debe tener al menos 10 caracteres al registrarte.",
  configuracion: "La conexión con Supabase todavía no está configurada.",
  credenciales: "El correo o la contraseña no coinciden.",
  registro: "No se pudo crear la cuenta. Comprueba el correo o inténtalo más tarde.",
  sesion: "Inicia sesión para continuar.",
};

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; error?: string; notice?: string; next?: string }>;
}) {
  return (
    <Suspense fallback={<main className="auth-page"><p>Cargando acceso…</p></main>}>
      <LoginContent searchParams={searchParams} />
    </Suspense>
  );
}

async function LoginContent({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; error?: string; notice?: string; next?: string }>;
}) {
  const params = await searchParams;
  const isRegister = params.mode === "registro";
  const configured = isSupabaseConfigured();
  const nextQuery = params.next ? `?next=${encodeURIComponent(params.next)}` : "";
  const registerQuery = `?mode=registro${params.next ? `&next=${encodeURIComponent(params.next)}` : ""}`;

  return (
    <main className="auth-page">
      <div className="auth-card">
        <Link className="auth-back" href="/">← Volver al periódico</Link>
        <div className="auth-mark" aria-hidden="true">TK</div>
        <p className="overline">PLAZA DEL REINO</p>
        <h1>{isRegister ? "Abre tu cuenta" : "Entra en la conversación"}</h1>
        <p className="auth-intro">{isRegister ? "Crea una cuenta de lector para comentar las noticias." : "Tu cuenta de lector te permite participar en los comentarios."}</p>

        {!configured && <div className="form-notice">La autenticación estará disponible cuando se configure el proyecto de Supabase.</div>}
        {params.error && <div className="form-error" role="alert">{errors[params.error] ?? "No se pudo completar la solicitud."}</div>}
        {params.notice === "confirmacion" && <div className="form-success" role="status">Te enviamos un correo para confirmar la cuenta. Después podrás iniciar sesión.</div>}

        <form action={isRegister ? signUp : signIn} className="auth-form">
          <input name="next" type="hidden" value={params.next ?? ""} />
          {isRegister && <label>Nombre público<input autoComplete="name" maxLength={80} minLength={2} name="display_name" required /></label>}
          <label>Correo electrónico<input autoComplete="email" name="email" required type="email" /></label>
          <label>Contraseña<input autoComplete={isRegister ? "new-password" : "current-password"} minLength={isRegister ? 10 : 1} name="password" required type="password" /></label>
          {isRegister && <small className="password-hint">Al menos 10 caracteres.</small>}
          <button className="auth-submit" disabled={!configured} type="submit">{isRegister ? "Crear cuenta de lector" : "Iniciar sesión"}</button>
        </form>
        <p className="auth-switch">{isRegister ? "¿Ya tienes cuenta?" : "¿Aún no tienes cuenta?"} <Link href={isRegister ? `/login${nextQuery}` : `/login${registerQuery}`}>{isRegister ? "Inicia sesión" : "Regístrate"}</Link></p>
        <p className="auth-footnote">Los permisos de administración los asigna el equipo del periódico.</p>
      </div>
    </main>
  );
}
