import "server-only";

// URL pública del sitio (SITIO_URL), sin "/" al final. Con ella se arma el enlace del correo de recuperación.
//
// Por qué una variable y no la cabecera "Host" de la petición: el navegador puede mandar un Host falso. Un
// atacante pediría la recuperación de la cuenta de otra persona con el Host de su propio sitio; el correo le
// llegaría a la víctima con un enlace al sitio del atacante y, al abrirlo, le entregaría el token.
//
// Está aquí y no en configuracion.js porque lee el entorno, y configuracion.js lo importan las pruebas puras.
export function sitioUrl() {
  const valor = (process.env.SITIO_URL ?? "").trim().replace(/\/+$/, "");
  if (!valor) {
    throw new Error("Falta la variable de entorno SITIO_URL (URL pública del sitio, sin \"/\" al final).");
  }
  return valor;
}
