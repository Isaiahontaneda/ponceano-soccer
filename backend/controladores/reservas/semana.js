import { NextResponse } from "next/server";
import { requerirRol } from "@/backend/auth";
import { crearClienteAdmin } from "@/backend/supabase/admin";
import { hoyEnNegocio, sumarDias } from "@/backend/fechas";
import { armarSemana, errorDesdeSemana } from "@/backend/validaciones/reserva";
import { errorInterno, respuestaDenegada } from "@/backend/http";

// Calendario semanal: GET /api/reservas/semana?desde=AAAA-MM-DD (sin "desde": hoy).
// También el cliente: para él, una reserva ajena es solo "OCUPADO" (lo decide armarSemana).
export async function GET(request) {
  const permiso = await requerirRol(["ADMINISTRADOR", "RECEPCIONISTA", "CLIENTE"]);
  if (permiso.error) return respuestaDenegada(permiso);
  const { usuario } = permiso;

  const ahora = hoyEnNegocio();
  const desde = new URL(request.url).searchParams.get("desde") ?? ahora.fecha;
  const error = errorDesdeSemana(desde, ahora.fecha);
  if (error) return NextResponse.json({ error }, { status: 422 });

  // Una sola consulta. Las canceladas liberan el horario. El clienteId se usa aquí, en el servidor,
  // solo para marcar las reservas propias; no sale en la respuesta.
  const { data, error: errorConsulta } = await crearClienteAdmin()
    .from("reservas")
    .select("fecha, horaInicio, estado, clienteId")
    .gte("fecha", desde)
    .lte("fecha", sumarDias(desde, 6))
    .neq("estado", "CANCELADA");
  if (errorConsulta) return errorInterno(errorConsulta, "No se pudo consultar la semana");

  const esCliente = usuario.rol === "CLIENTE";
  const semana = armarSemana({
    desde,
    reservas: data,
    hoy: ahora.fecha,
    horaActual: ahora.hora,
    clienteIdSesion: esCliente ? usuario.id : null,
    esPersonal: !esCliente,
  });
  return NextResponse.json(semana);
}
