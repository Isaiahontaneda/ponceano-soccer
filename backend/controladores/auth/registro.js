import { NextResponse } from "next/server";
import { crearClienteServidor } from "@/backend/supabase/server";
import { crearClienteAdmin } from "@/backend/supabase/admin";
import { crearCuentaUsuario } from "@/backend/modelo/usuarios";
import { validarRegistro } from "@/backend/validaciones/registro";
import { verificarOrigen } from "@/backend/seguridad";
import { errorInterno, leerCuerpoJson, solicitudInvalida } from "@/backend/http";

// Registro del cliente: POST /api/auth/registro
//
// Decisión de diseño: el registro lo hace el SERVIDOR con la llave secret (auth.admin.createUser), no
// supabase.auth.signUp desde el navegador. Así el registro público de Supabase sigue desactivado y el servidor
// controla todo:
//   - Rol fijo CLIENTE: se ignora cualquier "rol" que envíe el navegador.
//   - Las mismas validaciones del panel de usuarios.
//   - La cuenta de Auth y la fila de "usuarios" se crean juntas, con rollback (crearCuentaUsuario).
// Por ahora no hay confirmación por correo (email_confirm: true): sin un SMTP propio, el correo de Supabase solo
// llega a los miembros del equipo. Con un SMTP propio se podrá exigir la confirmación.

const RESPUESTA_EXITO = { ok: true, rol: "CLIENTE" };
const CORREO_REGISTRADO =
  "No se pudo crear la cuenta con ese correo. Si ya tienes una, inicia sesión o recupera tu contraseña.";

export async function POST(request) {
  const bloqueo = verificarOrigen(request);
  if (bloqueo) return bloqueo;

  const cuerpo = await leerCuerpoJson(request);
  if (!cuerpo) return solicitudInvalida();

  // Campo trampa (honeypot): "sitioWeb" está oculto en el formulario, así que una persona no lo ve ni lo llena.
  // Los bots suelen llenar todos los campos: si llega con texto, se responde como si todo saliera bien, sin
  // crear nada, para que el bot no aprenda a esquivarlo.
  if (typeof cuerpo.sitioWeb === "string" && cuerpo.sitioWeb.trim() !== "") {
    return NextResponse.json(RESPUESTA_EXITO, { status: 200 });
  }

  const { errores, datos } = validarRegistro(cuerpo);
  if (errores.length > 0) return NextResponse.json({ errores }, { status: 422 });

  // El rol se escribe aquí, en el servidor; nunca sale de la entrada.
  const resultado = await crearCuentaUsuario(crearClienteAdmin(), { ...datos, rol: "CLIENTE" });
  if (resultado.conflicto) {
    // Revela que el correo existe: es inevitable en un registro (ver el informe).
    return NextResponse.json({ error: CORREO_REGISTRADO }, { status: 409 });
  }
  // Nunca se registra la contraseña ni el cuerpo de la petición.
  if (resultado.error) return errorInterno(resultado.error, "No se pudo crear la cuenta");

  // Entra de inmediato, igual que login.js: signInWithPassword deja las cookies de sesión.
  const supabase = await crearClienteServidor();
  const { error: errorSesion } = await supabase.auth.signInWithPassword({
    email: datos.correo,
    password: datos.contrasenia,
  });
  if (errorSesion) {
    // La cuenta ya existe: si el inicio de sesión falla, el cliente puede entrar desde el login.
    console.error("Cuenta creada, pero no se pudo iniciar la sesión:", errorSesion.message);
  }

  return NextResponse.json(RESPUESTA_EXITO, { status: 201 });
}
