import "server-only";

const CAMPOS_USUARIO = "id, correo, nombre, apellido, rol, fechaCreacion";

// Crea la cuenta de Auth y su fila en "usuarios"; si la fila falla, borra la cuenta (rollback).
// La usan el administrador (POST /api/usuarios) y el registro del cliente (POST /api/auth/registro).
//   datos: { correo, contrasenia, nombre, apellido, rol } ya validados. El rol lo decide quien llama, en el servidor.
// Devuelve { usuario }, { conflicto: true } (correo ya registrado) o { error } (para errorInterno).
// La contraseña solo se pasa a Supabase Auth: nunca se guarda en "usuarios" ni se escribe en los registros.
export async function crearCuentaUsuario(admin, { correo, contrasenia, nombre, apellido, rol }) {
  // El correo debe ser único.
  const { data: existente, error: errorBusqueda } = await admin
    .from("usuarios")
    .select("id")
    .eq("correo", correo)
    .maybeSingle();
  if (errorBusqueda) return { error: errorBusqueda };
  if (existente) return { conflicto: true };

  const { data: creado, error: errorAuth } = await admin.auth.admin.createUser({
    email: correo,
    password: contrasenia,
    email_confirm: true,
  });
  if (errorAuth || !creado?.user) {
    if (errorAuth?.code === "email_exists") return { conflicto: true };
    return { error: errorAuth ?? new Error("Supabase no devolvió el usuario creado") };
  }

  const id = creado.user.id;
  const { data: usuario, error: errorInsert } = await admin
    .from("usuarios")
    .insert({ id, correo, nombre, apellido, rol })
    .select(CAMPOS_USUARIO)
    .single();

  if (errorInsert) {
    // Rollback: no dejar una cuenta de Auth sin su fila en "usuarios".
    const { error: errorRollback } = await admin.auth.admin.deleteUser(id);
    if (errorRollback) {
      console.error("No se pudo deshacer la cuenta de Auth creada:", errorRollback.message);
    }
    return { error: errorInsert };
  }

  return { usuario };
}
