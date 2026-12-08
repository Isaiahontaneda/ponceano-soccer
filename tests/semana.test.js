// Calendario semanal: armarSemana, sus límites y el formato del rango.
import test from "node:test";
import assert from "node:assert/strict";
import { armarSemana, errorDesdeSemana } from "../backend/validaciones/reserva.js";
import { lunesDe } from "../backend/fechas.js";
import { rangoSemana } from "../frontend/utilidades/formato.js";

const YO = "11111111-1111-4111-8111-111111111111";
const OTRO = "22222222-2222-4222-8222-222222222222";
const reserva = (fecha, horaInicio, estado, clienteId) => ({ fecha, horaInicio, estado, clienteId });

const RESERVAS = [
  reserva("2026-12-08", "19:00:00", "CONFIRMADA", OTRO),
  reserva("2026-12-09", "10:00:00", "PENDIENTE", YO),
  reserva("2026-12-10", "20:00:00", "CONFIRMADA", YO),
];

// Semana del lunes 7 de diciembre; "ahora" es el lunes 7 a las 12:30.
function semanaCliente(extra = {}) {
  return armarSemana({
    desde: "2026-12-07",
    reservas: RESERVAS,
    hoy: "2026-12-07",
    horaActual: "12:30",
    clienteIdSesion: YO,
    ...extra,
  });
}
const bloque = (semana, fecha, hora) =>
  semana.dias.find((d) => d.fecha === fecha).bloques.find((b) => b.hora === hora);

test("7 días con 16 bloques cada uno, con su nombre", () => {
  const semana = semanaCliente();
  assert.equal(semana.desde, "2026-12-07");
  assert.equal(semana.dias.length, 7);
  semana.dias.forEach((d) => assert.equal(d.bloques.length, 16));
  assert.deepEqual(
    semana.dias.map((d) => d.nombreDia),
    ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"]
  );
  assert.equal(semana.dias[0].bloques[0].hora, "08:00");
  assert.equal(semana.dias[0].bloques[15].hora, "23:00");
});

test("una reserva ajena es OCUPADO, sin clienteId ni ningún otro dato", () => {
  assert.deepEqual(bloque(semanaCliente(), "2026-12-08", "19:00"), { hora: "19:00", estado: "OCUPADO" });
});

test("la respuesta del cliente no contiene ningún clienteId", () => {
  const texto = JSON.stringify(semanaCliente());
  assert.equal(texto.includes(OTRO), false);
  assert.equal(texto.includes(YO), false);
  assert.equal(texto.includes("clienteId"), false);
});

test("una reserva propia es PROPIA, con su estadoReserva", () => {
  const semana = semanaCliente();
  assert.deepEqual(bloque(semana, "2026-12-09", "10:00"), {
    hora: "10:00",
    estado: "PROPIA",
    estadoReserva: "PENDIENTE",
  });
  assert.equal(bloque(semana, "2026-12-10", "20:00").estadoReserva, "CONFIRMADA");
});

test("los bloques de hoy que ya empezaron son PASADO; los siguientes, LIBRE", () => {
  const semana = semanaCliente();
  assert.equal(bloque(semana, "2026-12-07", "08:00").estado, "PASADO");
  assert.equal(bloque(semana, "2026-12-07", "12:00").estado, "PASADO"); // empezó a las 12:00
  assert.equal(bloque(semana, "2026-12-07", "13:00").estado, "LIBRE");
  assert.equal(bloque(semana, "2026-12-08", "08:00").estado, "LIBRE");
});

test("los días anteriores a hoy son PASADO", () => {
  const semana = semanaCliente({ hoy: "2026-12-09", horaActual: "08:00" });
  assert.ok(semana.dias[0].bloques.every((b) => b.estado === "PASADO"));
});

test("personal: OCUPADO con estadoReserva, y nunca PROPIA", () => {
  const semana = armarSemana({
    desde: "2026-12-07",
    reservas: RESERVAS,
    hoy: "2026-12-07",
    horaActual: "12:30",
    esPersonal: true,
  });
  assert.deepEqual(bloque(semana, "2026-12-09", "10:00"), {
    hora: "10:00",
    estado: "OCUPADO",
    estadoReserva: "PENDIENTE",
  });
  assert.equal(bloque(semana, "2026-12-08", "19:00").estadoReserva, "CONFIRMADA");
  assert.equal(JSON.stringify(semana).includes("PROPIA"), false);
});

test("una semana que cruza de mes y de año (desde el 2026-12-28)", () => {
  const semana = armarSemana({
    desde: "2026-12-28",
    reservas: [reserva("2027-01-02", "09:00:00", "CONFIRMADA", OTRO)],
    hoy: "2026-12-20",
    horaActual: "10:00",
    clienteIdSesion: YO,
  });
  assert.deepEqual(
    semana.dias.map((d) => d.fecha),
    ["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"]
  );
  assert.equal(bloque(semana, "2027-01-02", "09:00").estado, "OCUPADO");
});

// ----- Límites de "desde"

test("desde: entre hoy menos 7 días y hoy más 365", () => {
  const hoy = "2026-12-07";
  assert.equal(errorDesdeSemana("2026-11-30", hoy), null); // hoy − 7
  assert.match(errorDesdeSemana("2026-11-29", hoy), /hace más de 7 días/);
  assert.equal(errorDesdeSemana("2027-12-07", hoy), null); // hoy + 365
  assert.match(errorDesdeSemana("2027-12-08", hoy), /365/);
  assert.match(errorDesdeSemana("2026-02-31", hoy), /válida/);
  assert.match(errorDesdeSemana("no-es-fecha", hoy), /válida/);
});

test("lunesDe: la semana va de lunes a domingo", () => {
  assert.equal(lunesDe("2026-12-07"), "2026-12-07"); // lunes
  assert.equal(lunesDe("2026-12-10"), "2026-12-07"); // jueves
  assert.equal(lunesDe("2026-12-13"), "2026-12-07"); // domingo
  assert.equal(lunesDe("2027-01-01"), "2026-12-28"); // viernes, cruza de año
});

test("rangoSemana: mismo mes, otro mes y otro año", () => {
  assert.equal(rangoSemana("2026-12-07", "2026-12-13"), "7 – 13 dic 2026");
  assert.equal(rangoSemana("2026-11-30", "2026-12-06"), "30 nov – 6 dic 2026");
  assert.equal(rangoSemana("2026-12-28", "2027-01-03"), "28 dic 2026 – 3 ene 2027");
});
