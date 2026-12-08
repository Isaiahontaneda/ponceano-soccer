import { NextResponse } from "next/server";
import { requerirAdmin, requerirPersonal } from "@/backend/auth";
import { crearClienteAdmin } from "@/backend/supabase/admin";
import { crearCuentaUsuario } from "@/backend/modelo/usuarios";
import { ROLES, validarUsuarioNuevo } from "@/backend/validaciones/usuario";
import { verificarOrigen } from "@/backend/seguridad";
import { errorInterno, leerCuerpoJson, respuestaDenegada, solicitudInvalida } from "@/backend/http";

// Lista de usuarios.
// - Con ?rol=CLIENTE: administrador o recepcionista; devuelve solo datos básicos
//   (para los desplegables de cliente de la calculadora y de las reservas).
// - Cualquier otra lista: solo administrador, con rol y fecha de creación.
export async function GET(request) {
  const permiso = await requerirPersonal();
  if (permiso.error) return respuestaDenegada(permiso);

  const rol = new URL(request.url).searchParams.get("rol");
  if (rol !== null && !ROLES.includes(rol)) {
    return NextResponse.json({ error: "El rol indicado no es válido" }, { status: 400 });
  }

  const soloClientes = rol === "CLIENTE";
  if (!soloClientes && permiso.usuario.rol !== "ADMINISTRADOR") {
    return NextResponse.json({ error: "No tienes permiso para esta acción" }, { status: 403 });
  }

  const campos = soloClientes
    ? "id, nombre, apellido, correo"
    : "id, correo, nombre, apellido, rol, fechaCreacion";

  let consulta = crearClienteAdmin().from("usuarios").select(campos);
  if (rol) consulta = consulta.eq("rol", rol);
  const { data, error } = await consulta.order("apellido").order("nombre");

  if (error) return errorInterno(error, "No se pudieron cargar los usuarios");
  return NextResponse.json({ usuarios: data });
}

// Crear usuario (solo administrador), con cualquier rol.
// crearCuentaUsuario crea la cuenta en Supabase Auth (ahí vive la contraseña) y la fila en "usuarios" con el
// mismo id; si la fila falla, elimina la cuenta de Auth recién creada (rollback).
export async function POST(request) {
  const bloqueo = verificarOrigen(request);
  if (bloqueo) return bloqueo;

  const permiso = await requerirAdmin();
  if (permiso.error) return respuestaDenegada(permiso);

  const cuerpo = await leerCuerpoJson(request);
  if (!cuerpo) return solicitudInvalida();

  const { errores, datos } = validarUsuarioNuevo(cuerpo);
  if (errores.length > 0) return NextResponse.json({ errores }, { status: 422 });

  const resultado = await crearCuentaUsuario(crearClienteAdmin(), datos);
  if (resultado.conflicto) {
    return NextResponse.json({ error: "Ya existe un usuario con ese correo." }, { status: 409 });
  }
  // Nunca se registra la contraseña ni el cuerpo de la petición.
  if (resultado.error) return errorInterno(resultado.error, "No se pudo crear el usuario");

  const { usuario } = resultado;
  return NextResponse.json({ usuario }, { status: 201 });
}
