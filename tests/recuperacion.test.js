// Recuperación de contraseña: validación del correo y de la nueva contraseña con su confirmación.
// Las llamadas a Supabase Auth se prueban a mano (docs/recuperacion-contrasenia.md).
import test from "node:test";
import assert from "node:assert/strict";
import { validarCorreo } from "../backend/validaciones/usuario.js";
import { validarNuevaContrasenia } from "../backend/validaciones/recuperacion.js";

// ----- Correo (el mismo validarCorreo de la creación de usuarios)

test("correo vacío o que no es texto: error", () => {
  assert.ok(validarCorreo("").error);
  assert.ok(validarCorreo("   ").error);
  assert.ok(validarCorreo(undefined).error);
  assert.ok(validarCorreo(["a@b.com"]).error);
});

test("correo de más de 254 caracteres: error", () => {
  const largo = `${"a".repeat(64)}@${"b".repeat(186)}.com`; // 255
  assert.equal(largo.length, 255);
  assert.ok(validarCorreo(largo).error);
});

test("correo con formato inválido: error", () => {
  for (const correo of ["sin-arroba", "a@b", "a@@b.com", "a b@c.com", "a@b..com", ".a@b.com"]) {
    assert.ok(validarCorreo(correo).error, correo);
  }
});

test("correo válido: se recorta y pasa a minúsculas", () => {
  assert.deepEqual(validarCorreo("  Cliente01@Ponceano.TEST "), { error: null, correo: "cliente01@ponceano.test" });
});

// ----- Nueva contraseña y confirmación

const BUENA = "Cancha2026Ok";

test("contraseñas que no coinciden: error", () => {
  const { errores, contrasenia } = validarNuevaContrasenia({ contrasenia: BUENA, confirmacion: "Cancha2026Ko" });
  assert.deepEqual(errores, ["La confirmación no coincide con la contraseña."]);
  assert.equal(contrasenia, "");
});

test("sin confirmación: error", () => {
  assert.equal(validarNuevaContrasenia({ contrasenia: BUENA }).errores.length, 1);
});

test("contraseña débil: las mismas reglas que al crear un usuario", () => {
  const debil = (valor) => validarNuevaContrasenia({ contrasenia: valor, confirmacion: valor }).errores;
  assert.match(debil("Corta1")[0], /al menos 10/); // corta
  assert.match(debil("sinmayuscula1")[0], /mayúscula/);
  assert.match(debil("SINMINUSCULA1")[0], /minúscula/);
  assert.match(debil("SinNumeroAqui")[0], /número/);
  assert.match(debil(`Aa1${"x".repeat(70)}`)[0], /máximo 72/);
});

test("débil y distinta de la confirmación: los dos errores", () => {
  assert.equal(validarNuevaContrasenia({ contrasenia: "corta", confirmacion: "otra" }).errores.length, 2);
});

test("cuerpo que no es un objeto: errores, sin lanzar", () => {
  assert.equal(validarNuevaContrasenia(null).errores.length, 2);
  assert.equal(validarNuevaContrasenia("texto").errores.length, 2);
});

test("caso válido: sin errores y devuelve la contraseña", () => {
  assert.deepEqual(validarNuevaContrasenia({ contrasenia: BUENA, confirmacion: BUENA }), {
    errores: [],
    contrasenia: BUENA,
  });
});
