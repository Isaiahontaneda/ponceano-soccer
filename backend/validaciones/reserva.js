// Validación de reservas y máquina de estados. Funciones puras (sin base de datos ni alias "@/").
import { MAX_DIAS_ANTICIPACION, bloquesHorarios, esBloqueValido } from "../configuracion.js";
import { NOMBRES_DIA, diaSemanaDe, fechaValida, recortarHora, sumarDias } from "../fechas.js";
import { esUuid } from "./comun.js";

export const ESTADOS = ["PENDIENTE", "CONFIRMADA", "CANCELADA"];

// Máquina de estados: a qué estados se puede pasar desde cada uno.
// CANCELADA es final.
export const TRANSICIONES = {
  PENDIENTE: ["CONFIRMADA", "CANCELADA"],
  CONFIRMADA: ["CANCELADA"],
  CANCELADA: [],
};

export function transicionPermitida(desde, hacia) {
  return Array.isArray(TRANSICIONES[desde]) && TRANSICIONES[desde].includes(hacia);
}

// Valida el cambio de estado pedido. Devuelve { error, estado }.
//   - error con status 422: el estado pedido no existe.
//   - error con status 409: la transición no está permitida.
export function validarCambioEstado(entrada, estadoActual) {
  const nuevo = entrada && typeof entrada === "object" ? entrada.estado : undefined;

  if (typeof nuevo !== "string" || !ESTADOS.includes(nuevo)) {
    return { error: "El estado debe ser PENDIENTE, CONFIRMADA o CANCELADA.", estadoHttp: 422 };
  }
  if (!transicionPermitida(estadoActual, nuevo)) {
    const finales = TRANSICIONES[estadoActual]?.length === 0;
    return {
      error: finales
        ? "Una reserva cancelada no se puede modificar."
        : `No se puede pasar de ${estadoActual} a ${nuevo}.`,
      estadoHttp: 409,
    };
  }
  return { error: null, estado: nuevo };
}

// Valida los datos para crear una reserva.
//   entrada: lo que manda el navegador (se ignora cualquier "precio" o "estado").
//   ahora: { fecha, hora } actuales en la zona del negocio (ver hoyEnNegocio).
// Devuelve { errores, datos } con solo los campos aprobados.
export function validarNuevaReserva(entrada, ahora) {
  const dato = entrada && typeof entrada === "object" ? entrada : {};
  const errores = [];

  const clienteId = typeof dato.clienteId === "string" ? dato.clienteId.toLowerCase() : "";
  if (!esUuid(clienteId)) errores.push("Debes elegir un cliente.");

  let fechaOk = false;
  if (!fechaValida(dato.fecha)) {
    errores.push("La fecha es obligatoria y debe ser válida (AAAA-MM-DD).");
  } else if (dato.fecha < ahora.fecha) {
    errores.push("No se puede reservar en una fecha pasada.");
  } else if (dato.fecha > sumarDias(ahora.fecha, MAX_DIAS_ANTICIPACION)) {
    errores.push(`No se puede reservar con más de ${MAX_DIAS_ANTICIPACION} días de anticipación.`);
  } else {
    fechaOk = true;
  }

  let horaOk = false;
  if (!esBloqueValido(dato.horaInicio)) {
    const bloques = bloquesHorarios();
    errores.push(`La hora debe ser un bloque válido, de ${bloques[0]} a ${bloques[bloques.length - 1]} en punto.`);
  } else {
    horaOk = true;
  }

  // Si la reserva es para hoy, el bloque no puede haber empezado ya.
  if (fechaOk && horaOk && dato.fecha === ahora.fecha && dato.horaInicio <= ahora.hora) {
    errores.push("Ese horario ya pasó. Elige un bloque posterior a la hora actual.");
  }

  return {
    errores,
    datos: { clienteId, fecha: dato.fecha, horaInicio: dato.horaInicio },
  };
}

// Clasifica los bloques de una fecha en libres, ocupados y pasados.
//   horasOcupadas: horas ("HH:MM" o "HH:MM:SS") de las reservas no canceladas de esa fecha.
//   ahora: { fecha, hora } actuales en la zona del negocio.
export function calcularDisponibilidad(fecha, horasOcupadas, ahora) {
  const ocupadasSet = new Set(horasOcupadas.map(recortarHora));
  const libres = [];
  const ocupados = [];
  const pasados = [];

  for (const bloque of bloquesHorarios()) {
    const yaPaso = fecha < ahora.fecha || (fecha === ahora.fecha && bloque <= ahora.hora);
    if (ocupadasSet.has(bloque)) ocupados.push(bloque);
    else if (yaPaso) pasados.push(bloque);
    else libres.push(bloque);
  }
  return { libres, ocupados, pasados };
}

// Semana de disponibilidad para el calendario: 7 días desde "desde", con todos sus bloques.
//   reservas: las NO canceladas de esos 7 días, con { fecha, horaInicio, estado, clienteId }.
//   hoy, horaActual: "AAAA-MM-DD" y "HH:MM" en la zona del negocio.
//   clienteIdSesion: id del CLIENTE de la sesión, o null si quien pide es el personal.
//   esPersonal: true para ADMINISTRADOR y RECEPCIONISTA.
// Estado de cada bloque: LIBRE | OCUPADO | PASADO | PROPIA (las tres primeras salen de calcularDisponibilidad).
//   - PROPIA solo para el cliente y solo en SUS reservas, con su estadoReserva (PENDIENTE o CONFIRMADA).
//   - Para el cliente, una reserva ajena es solo OCUPADO: nunca sale su clienteId, nombre, código ni precio.
//   - Para el personal, OCUPADO trae estadoReserva para distinguir pendientes de confirmadas en la agenda.
// No calcula precios: serían 112 cálculos del Core; el precio se pide al elegir un bloque libre.
export function armarSemana({ desde, reservas, hoy, horaActual, clienteIdSesion = null, esPersonal = false }) {
  const ahora = { fecha: hoy, hora: horaActual };

  // Reserva de cada bloque ocupado, por "fecha hora". Solo se guarda lo que se usa abajo.
  const porBloque = new Map();
  for (const r of reservas) {
    porBloque.set(`${r.fecha} ${recortarHora(r.horaInicio)}`, {
      estado: r.estado,
      propia: clienteIdSesion !== null && r.clienteId === clienteIdSesion,
    });
  }

  const dias = [];
  for (let i = 0; i < 7; i++) {
    const fecha = sumarDias(desde, i);
    const horasOcupadas = reservas.filter((r) => r.fecha === fecha).map((r) => r.horaInicio);
    const { ocupados, pasados } = calcularDisponibilidad(fecha, horasOcupadas, ahora);

    const bloques = bloquesHorarios().map((hora) => {
      if (ocupados.includes(hora)) {
        const reserva = porBloque.get(`${fecha} ${hora}`);
        if (esPersonal) return { hora, estado: "OCUPADO", estadoReserva: reserva.estado };
        if (reserva.propia) return { hora, estado: "PROPIA", estadoReserva: reserva.estado };
        return { hora, estado: "OCUPADO" };
      }
      if (pasados.includes(hora)) return { hora, estado: "PASADO" };
      return { hora, estado: "LIBRE" };
    });

    dias.push({ fecha, nombreDia: NOMBRES_DIA[diaSemanaDe(fecha)], bloques });
  }
  return { desde, dias };
}

// ¿Se puede pedir la semana que empieza en "desde"? Devuelve un mensaje de error o null.
// Límites: no más de MAX_DIAS_ANTICIPACION días en el futuro ni antes de hoy menos 7 días.
export function errorDesdeSemana(desde, hoy) {
  if (!fechaValida(desde)) return "La fecha de inicio de la semana debe ser válida (AAAA-MM-DD).";
  if (desde < sumarDias(hoy, -7)) return "No se puede consultar una semana que empiece hace más de 7 días.";
  if (desde > sumarDias(hoy, MAX_DIAS_ANTICIPACION)) {
    return `No se puede consultar una semana que empiece a más de ${MAX_DIAS_ANTICIPACION} días.`;
  }
  return null;
}

// Alfabeto del sufijo aleatorio del código: sin 0/O ni 1/I para evitar confusiones al dictarlo.
export const ALFABETO_CODIGO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

// Arma el código de reserva: R-AAAAMMDD-HHMM-XXXX.
//   sufijo: 4 caracteres aleatorios (los genera el servidor).
export function construirCodigo(fecha, horaInicio, sufijo) {
  const fechaCompacta = fecha.replaceAll("-", "");
  const horaCompacta = recortarHora(horaInicio).replace(":", "");
  return `R-${fechaCompacta}-${horaCompacta}-${sufijo}`;
}

// ¿Puede este cliente cancelar esta reserva? Devuelve { error: null } o { error, estadoHttp }.
//   ahora: { fecha, hora } actuales en la zona del negocio (ver hoyEnNegocio).
export function validarCancelacionCliente(reserva, clienteIdSesion, ahora) {
  // 404 y no 403: así no se revela que existe una reserva ajena.
  if (!reserva || reserva.clienteId !== clienteIdSesion) {
    return { error: "La reserva no existe", estadoHttp: 404 };
  }
  if (reserva.estado !== "PENDIENTE") {
    return {
      error: "Solo puedes cancelar reservas pendientes. Para una confirmada, comunícate con el local.",
      estadoHttp: 409,
    };
  }
  const yaEmpezo =
    reserva.fecha < ahora.fecha ||
    (reserva.fecha === ahora.fecha && recortarHora(reserva.horaInicio) <= ahora.hora);
  if (yaEmpezo) return { error: "Esa reserva ya pasó.", estadoHttp: 409 };

  return { error: null };
}
