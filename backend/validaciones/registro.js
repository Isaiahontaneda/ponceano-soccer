// Validación del registro del cliente. Función pura (sin base de datos ni alias "@/").
// Reutiliza las validaciones del panel de usuarios, para que las reglas no se separen.
import { validarContrasenia, validarCorreo, validarNombrePersona } from "./usuario.js";

// Devuelve { errores, datos }. "datos" trae SOLO { nombre, apellido, correo, contrasenia }:
// cualquier otro campo (rol, id, ...) se descarta. El rol lo pone el servidor.
// La contraseña está en "datos" solo para pasarla a Supabase Auth: nunca se guarda ni se registra.
export function validarRegistro(entrada) {
  const dato = entrada && typeof entrada === "object" ? entrada : {};
  const errores = [];

  const nombre = validarNombrePersona(dato.nombre, "El nombre");
  if (nombre.error) errores.push(nombre.error);

  const apellido = validarNombrePersona(dato.apellido, "El apellido");
  if (apellido.error) errores.push(apellido.error);

  const correo = validarCorreo(dato.correo);
  if (correo.error) errores.push(correo.error);

  const errorContrasenia = validarContrasenia(dato.contrasenia);
  if (errorContrasenia) errores.push(errorContrasenia);

  if (typeof dato.confirmacion !== "string" || dato.confirmacion !== dato.contrasenia) {
    errores.push("La confirmación no coincide con la contraseña.");
  }

  return {
    errores,
    datos: {
      nombre: nombre.texto,
      apellido: apellido.texto,
      correo: correo.correo,
      contrasenia: errores.length === 0 ? dato.contrasenia : "",
    },
  };
}
