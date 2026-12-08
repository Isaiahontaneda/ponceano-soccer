// Funciones de formato para mostrar datos en la interfaz.

export const DIAS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

export const NOMBRE_ESTADO = {
  PENDIENTE: "Pendiente",
  CONFIRMADA: "Confirmada",
  CANCELADA: "Cancelada",
};

export const NOMBRE_ROL = {
  ADMINISTRADOR: "Administrador",
  RECEPCIONISTA: "Recepcionista",
  CLIENTE: "Cliente",
};

// "18:00:00" -> "18:00"
export const hora = (texto) => (texto ? texto.slice(0, 5) : "");

// Decimal -> porcentaje con máximo 1 decimal (0.125 -> 12.5).
export const porcentaje = (decimal) => Math.round(Number(decimal) * 1000) / 10;

// Número -> "$40.00"
export const dolares = (valor) => `$${Number(valor).toFixed(2)}`;

// "2026-11-09" -> "09/11/2026"
export function fechaLegible(fecha) {
  if (typeof fecha !== "string") return "";
  const [anio, mes, dia] = fecha.split("-");
  return `${dia}/${mes}/${anio}`;
}

const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

// Rango de una semana para el encabezado del calendario:
//   mismo mes:  "7 – 13 dic 2026"
//   otro mes:   "30 nov – 6 dic 2026"
//   otro año:   "28 dic 2026 – 3 ene 2027"
export function rangoSemana(desde, hasta) {
  const partes = (fecha) => {
    const [anio, mes, dia] = fecha.split("-").map(Number);
    return { anio, mes: MESES_CORTOS[mes - 1], dia };
  };
  const a = partes(desde);
  const b = partes(hasta);
  if (a.anio !== b.anio) return `${a.dia} ${a.mes} ${a.anio} – ${b.dia} ${b.mes} ${b.anio}`;
  if (a.mes !== b.mes) return `${a.dia} ${a.mes} – ${b.dia} ${b.mes} ${b.anio}`;
  return `${a.dia} – ${b.dia} ${b.mes} ${b.anio}`;
}

// "2026-12-07" -> "07/12" (encabezado de cada día del calendario)
export const diaMes = (fecha) => (typeof fecha === "string" ? `${fecha.slice(8, 10)}/${fecha.slice(5, 7)}` : "");
