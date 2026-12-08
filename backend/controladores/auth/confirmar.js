import { NextResponse } from "next/server";
import { crearClienteServidor } from "@/backend/supabase/server";

// Enlace del correo de recuperación: /auth/confirmar?token_hash=...&type=recovery
// verifyOtp canjea el token por una sesión temporal (queda en las cookies) y se va a /nueva-contrasenia.
//
// El destino es FIJO a propósito: no se acepta un parámetro "next" ni ningún destino que venga en la URL.
// Un destino variable permitiría usar nuestro enlace para mandar a la gente a otro sitio (open redirect).
export async function GET(request) {
  const parametros = new URL(request.url).searchParams;
  const tokenHash = parametros.get("token_hash");
  const tipo = parametros.get("type");

  // Las redirecciones son rutas propias: el dominio de request.url no cambia nada aquí.
  const enlaceInvalido = () => NextResponse.redirect(new URL("/login?error=enlace-invalido", request.url));

  if (tipo !== "recovery" || !tokenHash || tokenHash.length > 512) return enlaceInvalido();

  const supabase = await crearClienteServidor();
  const { error } = await supabase.auth.verifyOtp({ type: "recovery", token_hash: tokenHash });

  // Enlace vencido o ya usado. El detalle no le sirve al usuario.
  if (error) return enlaceInvalido();

  return NextResponse.redirect(new URL("/nueva-contrasenia", request.url));
}
