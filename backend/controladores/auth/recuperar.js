import { NextResponse } from "next/server";
import { crearClienteServidor } from "@/backend/supabase/server";
import { verificarOrigen } from "@/backend/seguridad";
import { errorInterno, leerCuerpoJson, solicitudInvalida } from "@/backend/http";
import { validarCorreo } from "@/backend/validaciones/usuario";
import { sitioUrl } from "@/backend/sitio";

const MENSAJE = "Si el correo está registrado, te enviamos un enlace para restablecer tu contraseña.";

// Pide a Supabase que envíe el correo de recuperación.
// La respuesta es SIEMPRE la misma, exista o no el correo y aunque Supabase falle: si cambiara según el correo,
// cualquiera podría averiguar qué correos tienen cuenta (enumeración de usuarios).
export async function POST(request) {
  const bloqueo = verificarOrigen(request);
  if (bloqueo) return bloqueo;

  const cuerpo = await leerCuerpoJson(request);
  if (!cuerpo) return solicitudInvalida();

  const { error: errorCorreo, correo } = validarCorreo(cuerpo.correo);
  if (errorCorreo) return NextResponse.json({ errores: [errorCorreo] }, { status: 422 });

  let redirectTo;
  try {
    // El enlace sale de SITIO_URL, nunca de la cabecera Host (ver backend/sitio.js).
    redirectTo = `${sitioUrl()}/auth/confirmar`;
  } catch (error) {
    // Falla igual para cualquier correo: no revela nada.
    return errorInterno(error, "No se pudo enviar el correo de recuperación");
  }

  // Cliente de servidor (llave publishable), no la secret: es una acción pública de Auth.
  const supabase = await crearClienteServidor();
  const { error } = await supabase.auth.resetPasswordForEmail(correo, { redirectTo });

  if (error) {
    // El límite de envíos no depende de si el correo existe, así que se puede decir.
    if (error.status === 429) {
      return NextResponse.json(
        { error: "Se enviaron demasiados correos. Intenta de nuevo en unos minutos." },
        { status: 429 }
      );
    }
    // Al registro va el error, pero no el correo completo.
    console.error("No se pudo enviar el correo de recuperación:", error.message);
  }

  return NextResponse.json({ mensaje: MENSAJE });
}
