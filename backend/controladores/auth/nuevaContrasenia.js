import { NextResponse } from "next/server";
import { crearClienteServidor } from "@/backend/supabase/server";
import { verificarOrigen } from "@/backend/seguridad";
import { errorInterno, leerCuerpoJson, solicitudInvalida } from "@/backend/http";
import { validarNuevaContrasenia } from "@/backend/validaciones/recuperacion";

const SESION_VENCIDA = "El enlace venció. Solicita uno nuevo.";

// Guarda la nueva contraseña con la sesión temporal que creó /auth/confirmar.
// La contraseña nunca va al registro ni a un mensaje de error.
export async function POST(request) {
  const bloqueo = verificarOrigen(request);
  if (bloqueo) return bloqueo;

  const cuerpo = await leerCuerpoJson(request);
  if (!cuerpo) return solicitudInvalida();

  const supabase = await crearClienteServidor();
  const { data, error: errorSesion } = await supabase.auth.getClaims();
  if (errorSesion || !data?.claims?.sub) {
    return NextResponse.json({ error: SESION_VENCIDA }, { status: 401 });
  }

  const { errores, contrasenia } = validarNuevaContrasenia(cuerpo);
  if (errores.length > 0) return NextResponse.json({ errores }, { status: 422 });

  const { error } = await supabase.auth.updateUser({ password: contrasenia });
  if (error) return respuestaRechazo(error);

  // Cerrar la sesión obliga a entrar con la contraseña nueva y no deja viva la sesión de recuperación.
  await supabase.auth.signOut();
  return NextResponse.json({ ok: true });
}

// Traduce el rechazo de Supabase a un mensaje claro, sin el detalle técnico.
function respuestaRechazo(error) {
  if (error.code === "same_password") {
    return NextResponse.json(
      { errores: ["La nueva contraseña debe ser distinta de la anterior."] },
      { status: 422 }
    );
  }
  if (error.code === "weak_password" || error.status === 422) {
    return NextResponse.json(
      { errores: ["No se pudo usar esa contraseña. Prueba con otra."] },
      { status: 422 }
    );
  }
  if (error.status === 401 || error.status === 403) {
    return NextResponse.json({ error: SESION_VENCIDA }, { status: 401 });
  }
  return errorInterno(error, "No se pudo actualizar la contraseña");
}
