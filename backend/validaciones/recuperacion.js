// Validación de la recuperación de contraseña. Funciones puras (sin base de datos ni alias "@/").
// El correo se valida con validarCorreo (usuario.js): las mismas reglas que al crear un usuario.
import { validarContrasenia } from "./usuario.js";

// Nueva contraseña y su confirmación. Devuelve { errores, contrasenia }.
// Usa la misma validarContrasenia que la creación de usuarios, para que las reglas no se separen.
export function validarNuevaContrasenia(entrada) {
  const dato = entrada && typeof entrada === "object" ? entrada : {};
  const errores = [];

  const errorContrasenia = validarContrasenia(dato.contrasenia);
  if (errorContrasenia) errores.push(errorContrasenia);

  if (typeof dato.confirmacion !== "string" || dato.confirmacion !== dato.contrasenia) {
    errores.push("La confirmación no coincide con la contraseña.");
  }

  return { errores, contrasenia: errores.length === 0 ? dato.contrasenia : "" };
}
