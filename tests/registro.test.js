// Registro del cliente: validarRegistro.
import test from "node:test";
import assert from "node:assert/strict";
import { validarRegistro } from "../backend/validaciones/registro.js";

const VALIDO = {
  nombre: "María José",
  apellido: "Alcívar",
  correo: "  Maria.Alcivar@Correo.com ",
  contrasenia: "Cancha2026Ok",
  confirmacion: "Cancha2026Ok",
};
const validar = (cambios) => validarRegistro({ ...VALIDO, ...cambios });

test("caso válido: sin errores y datos limpios", () => {
  assert.deepEqual(validarRegistro(VALIDO), {
    errores: [],
    datos: {
      nombre: "María José",
      apellido: "Alcívar",
      correo: "maria.alcivar@correo.com",
      contrasenia: "Cancha2026Ok",
    },
  });
});

test("nombre o apellido inválido: error", () => {
  assert.equal(validar({ nombre: "" }).errores.length, 1);
  assert.equal(validar({ nombre: "Ana3" }).errores.length, 1);
  assert.equal(validar({ apellido: "<script>" }).errores.length, 1);
  assert.equal(validar({ apellido: "x".repeat(61) }).errores.length, 1);
});

test("correo inválido: error", () => {
  assert.equal(validar({ correo: "sin-arroba" }).errores.length, 1);
  assert.equal(validar({ correo: "" }).errores.length, 1);
});

test("contraseña débil: error (las mismas reglas del panel)", () => {
  const debil = (valor) => validar({ contrasenia: valor, confirmacion: valor }).errores;
  assert.match(debil("Corta1")[0], /al menos 10/);
  assert.match(debil("sinmayuscula1")[0], /mayúscula/);
});

test("confirmación distinta: error y la contraseña no sale en datos", () => {
  const { errores, datos } = validar({ confirmacion: "Cancha2026Ko" });
  assert.deepEqual(errores, ["La confirmación no coincide con la contraseña."]);
  assert.equal(datos.contrasenia, "");
});

test("un rol en la entrada no aparece en datos (el servidor siempre crea CLIENTE)", () => {
  const { errores, datos } = validar({ rol: "ADMINISTRADOR", id: "x", sitioWeb: "" });
  assert.deepEqual(errores, []);
  assert.deepEqual(Object.keys(datos).sort(), ["apellido", "contrasenia", "correo", "nombre"]);
  assert.equal("rol" in datos, false);
});

test("entrada que no es un objeto: errores, sin lanzar", () => {
  assert.ok(validarRegistro(null).errores.length >= 4);
  assert.ok(validarRegistro("texto").errores.length >= 4);
});
