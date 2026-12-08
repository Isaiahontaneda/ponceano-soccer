"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { bloquesHorarios, MENSAJE_PAGO } from "@/backend/configuracion";
import { hoyEnNegocio, lunesDe } from "@/backend/fechas";
import { dolares, fechaLegible, hora, NOMBRE_ESTADO, porcentaje } from "@/frontend/utilidades/formato";
import { llamarApi, mensajesDeError } from "@/frontend/utilidades/api";
import Alertas from "@/frontend/componentes/Alertas";
import Confirmacion from "@/frontend/componentes/Confirmacion";
import TarifasEstandar from "@/frontend/componentes/TarifasEstandar";
import CalendarioSemanal from "@/frontend/componentes/CalendarioSemanal";

const BLOQUES = bloquesHorarios();

// ¿La reserva sigue pendiente y todavía no empieza? (El servidor lo vuelve a comprobar.)
function sePuedeCancelar(reserva, ahora) {
  return reserva.estado === "PENDIENTE" && esFutura(reserva, ahora);
}

// "Llevas 2 de 3 reservas: te falta 1 para tu 15 % de descuento"
function textoSellos({ acumulados, necesarios, faltan, descuento }) {
  const inicio = `Llevas ${acumulados} de ${necesarios} reservas`;
  if (faltan === 0) return `${inicio}: tu próxima reserva tiene ${porcentaje(descuento)} % de descuento`;
  return `${inicio}: te falta${faltan === 1 ? "" : "n"} ${faltan} para tu ${porcentaje(descuento)} % de descuento`;
}

// Beneficios del cliente: solo sus reglas y sus sellos (nunca datos de demanda).
function TusBeneficios({ beneficios }) {
  if (!beneficios) return null;
  return (
    <section className="tarjeta">
      <h2>Tus beneficios</h2>
      {beneficios.sellos && (
        <p>
          <strong>Tarjeta de sellos:</strong> {textoSellos(beneficios.sellos)}.
        </p>
      )}
      {beneficios.reglas.length > 0 ? (
        <ul>
          {beneficios.reglas.map((r) => (
            <li key={r.nombre}>
              <strong>{r.nombre}:</strong> {r.descripcion}
            </li>
          ))}
        </ul>
      ) : (
        <p>Por ahora no hay beneficios disponibles.</p>
      )}
      <p className="campo__ayuda">Los descuentos no se acumulan: en cada reserva se aplica el mayor.</p>
    </section>
  );
}

// "Tarjeta de sellos (−15 %)", o "—" si la reserva no tuvo descuento.
function textoDescuento(r) {
  if (!(Number(r.descuento) > 0)) return "—";
  return `${r.beneficio ?? "Descuento"} (−${porcentaje(r.descuento)} %)`;
}

// Estado de una reserva para el cliente, con lo que significa para él.
function EstadoReserva({ estado }) {
  if (estado === "PENDIENTE") {
    return (
      <>
        <span className="etiqueta etiqueta--PENDIENTE">Pendiente:</span> el local revisará tu reserva.
      </>
    );
  }
  if (estado === "CONFIRMADA") {
    return (
      <>
        <span className="etiqueta etiqueta--CONFIRMADA">Reserva confirmada.</span> {MENSAJE_PAGO}
      </>
    );
  }
  return <span className={`etiqueta etiqueta--${estado}`}>{NOMBRE_ESTADO[estado] ?? estado}</span>;
}

// ¿La reserva todavía no empieza? (Compara con la hora del negocio.)
function esFutura(reserva, ahora) {
  return (
    reserva.fecha > ahora.fecha ||
    (reserva.fecha === ahora.fecha && hora(reserva.horaInicio) > ahora.hora)
  );
}

// Tarjeta "Tus próximas reservas confirmadas": sale de /api/mis-reservas, sin rutas nuevas.
function ProximasConfirmadas({ reservas, ahora }) {
  const proximas = reservas
    .filter((r) => r.estado === "CONFIRMADA" && esFutura(r, ahora))
    .sort((a, b) => (a.fecha + a.horaInicio).localeCompare(b.fecha + b.horaInicio));
  if (proximas.length === 0) return null;

  return (
    <section className="tarjeta">
      <h2>Tus próximas reservas confirmadas</h2>
      <ul>
        {proximas.map((r) => (
          <li key={r.id}>
            {fechaLegible(r.fecha)} a las {hora(r.horaInicio)} — {dolares(r.precio)}
          </li>
        ))}
      </ul>
      <p>
        <strong>{MENSAJE_PAGO}</strong>
      </p>
    </section>
  );
}

function TablaMisReservas({ reservas, ahora, onCancelar }) {
  if (reservas.length === 0) return <p>Todavía no tienes reservas.</p>;

  return (
    <div className="tabla-contenedor">
      <table className="tabla">
        <thead>
          <tr>
            <th scope="col">Código</th>
            <th scope="col">Fecha</th>
            <th scope="col">Hora</th>
            <th scope="col">Estado</th>
            <th scope="col">Precio</th>
            <th scope="col">Descuento</th>
            <th scope="col">Acciones</th>
          </tr>
        </thead>
        <tbody>
          {reservas.map((r) => (
            <tr key={r.id}>
              <td>{r.codigo}</td>
              <td>{fechaLegible(r.fecha)}</td>
              <td>{hora(r.horaInicio)}</td>
              <td>
                <EstadoReserva estado={r.estado} />
              </td>
              <td>{dolares(r.precio)}</td>
              <td>{textoDescuento(r)}</td>
              <td>
                {sePuedeCancelar(r, ahora) ? (
                  <button
                    type="button"
                    className="boton boton--peligro boton--pequeno"
                    onClick={() => onCancelar(r)}
                  >
                    Cancelar
                  </button>
                ) : (
                  "—"
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function PaginaReservar() {
  const router = useRouter();
  const [ahora, setAhora] = useState(null); // { fecha, hora } en la zona del negocio
  const [fecha, setFecha] = useState("");
  const [horaInicio, setHoraInicio] = useState("");
  const [disponibilidad, setDisponibilidad] = useState(null); // { libres, ocupados, pasados }
  const [vista, setVista] = useState("SEMANA"); // "SEMANA" o "DIA"
  const [semana, setSemana] = useState(null); // respuesta de /api/reservas/semana
  const [precio, setPrecio] = useState(null); // { precio, beneficio }: el servidor no le envía el desglose
  const [beneficios, setBeneficios] = useState(null); // { sellos, reglas }
  const [reservas, setReservas] = useState([]);
  const [errores, setErrores] = useState([]);
  const [mensaje, setMensaje] = useState("");
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [confirmacion, setConfirmacion] = useState(null);

  // Contadores para ignorar respuestas atrasadas cuando el usuario cambia los datos rápido.
  const idDisponibilidad = useRef(0);
  const idSemana = useRef(0);
  const idPrecio = useRef(0);

  const irALogin = useCallback(() => router.push("/login"), [router]);

  const cargarReservas = useCallback(async () => {
    const res = await llamarApi("/api/mis-reservas");
    if (res.estado === 401) return irALogin();
    if (!res.ok) {
      setErrores(mensajesDeError(res.datos, "No se pudieron cargar tus reservas."));
      return;
    }
    setAhora(hoyEnNegocio());
    setReservas(res.datos.reservas);
  }, [irALogin]);

  const cargarBeneficios = useCallback(async () => {
    const res = await llamarApi("/api/mis-beneficios");
    if (res.estado === 401) return irALogin();
    if (res.ok) setBeneficios(res.datos);
    else setErrores(mensajesDeError(res.datos, "No se pudieron cargar tus beneficios."));
  }, [irALogin]);

  const cargarDisponibilidad = useCallback(
    async (fechaElegida) => {
      const id = ++idDisponibilidad.current;
      if (!fechaElegida) {
        setDisponibilidad(null);
        return;
      }
      const res = await llamarApi(
        `/api/reservas/disponibilidad?fecha=${encodeURIComponent(fechaElegida)}`
      );
      if (id !== idDisponibilidad.current) return; // llegó tarde: ya hay otra consulta más reciente
      if (res.estado === 401) return irALogin();
      setDisponibilidad(res.ok ? res.datos : null);
      if (!res.ok) setErrores(mensajesDeError(res.datos, "No se pudo consultar la disponibilidad."));
    },
    [irALogin]
  );

  const cargarSemana = useCallback(
    async (desde) => {
      const id = ++idSemana.current;
      const res = await llamarApi(`/api/reservas/semana?desde=${encodeURIComponent(desde)}`);
      if (id !== idSemana.current) return; // llegó tarde: ya hay otra consulta más reciente
      if (res.estado === 401) return irALogin();
      if (res.ok) setSemana(res.datos);
      else setErrores(mensajesDeError(res.datos, "No se pudo consultar la semana."));
    },
    [irALogin]
  );

  useEffect(() => {
    // Carga inicial desde la API al abrir la página: uso legítimo de un efecto.
    // (Los setState ocurren después de esperar las respuestas, no de forma síncrona.)
    async function iniciar() {
      const hoy = hoyEnNegocio();
      await Promise.all([
        cargarReservas(),
        cargarDisponibilidad(hoy.fecha),
        cargarSemana(lunesDe(hoy.fecha)),
        cargarBeneficios(),
      ]);
      setAhora(hoy);
      setFecha(hoy.fecha);
      setCargando(false);
    }
    iniciar();
  }, [cargarReservas, cargarDisponibilidad, cargarSemana, cargarBeneficios]);

  // Recarga lo que cambia después de reservar o cancelar (incluida la semana que se está viendo).
  function recargarTodo() {
    const recargas = [cargarReservas(), cargarDisponibilidad(fecha), cargarBeneficios()];
    if (semana) recargas.push(cargarSemana(semana.desde));
    return Promise.all(recargas);
  }

  function limpiarEleccion() {
    idPrecio.current++;
    setHoraInicio("");
    setPrecio(null);
    setErrores([]);
    setMensaje("");
  }

  function cambiarVista(nueva) {
    limpiarEleccion();
    setVista(nueva);
  }

  function cambiarSemana(desde) {
    limpiarEleccion();
    cargarSemana(desde);
  }

  // Celda libre de la semana: queda elegida esa fecha (también para la vista por día) y se pide el precio.
  function elegirDesdeSemana(fechaBloque, bloque) {
    if (fechaBloque !== fecha) {
      setFecha(fechaBloque);
      cargarDisponibilidad(fechaBloque);
    }
    elegirBloque(bloque, fechaBloque);
  }

  function elegirFecha(nuevaFecha) {
    // Al cambiar la fecha, la hora elegida deja de ser válida.
    idPrecio.current++;
    setFecha(nuevaFecha);
    setHoraInicio("");
    setPrecio(null);
    setErrores([]);
    setMensaje("");
    cargarDisponibilidad(nuevaFecha);
  }

  async function elegirBloque(bloque, fechaBloque = fecha) {
    const id = ++idPrecio.current;
    setHoraInicio(bloque);
    setPrecio(null);
    setErrores([]);
    setMensaje("");

    const res = await llamarApi("/api/precio/calcular", {
      metodo: "POST",
      cuerpo: { fecha: fechaBloque, horaInicio: bloque },
    });
    if (id !== idPrecio.current) return;
    if (res.estado === 401) return irALogin();
    if (res.ok) setPrecio(res.datos);
    else setErrores(mensajesDeError(res.datos, "No se pudo calcular el precio."));
  }

  async function reservar() {
    setErrores([]);
    setMensaje("");
    setGuardando(true);

    // No se envía precio ni cliente: los pone el servidor.
    const res = await llamarApi("/api/mis-reservas", {
      metodo: "POST",
      cuerpo: { fecha, horaInicio },
    });
    setGuardando(false);

    if (res.estado === 401) return irALogin();
    setHoraInicio("");
    setPrecio(null);
    if (!res.ok) {
      setErrores(mensajesDeError(res.datos, "No se pudo crear la reserva."));
      cargarDisponibilidad(fecha); // por si el horario se ocupó mientras tanto
      if (semana) cargarSemana(semana.desde);
      return;
    }
    setMensaje(`Reserva enviada. Quedará confirmada cuando el local la revise. ${MENSAJE_PAGO}`);
    await recargarTodo();
  }

  function pedirCancelacion(reserva) {
    setConfirmacion({
      mensaje: `¿Quieres cancelar la reserva ${reserva.codigo}?`,
      accion: () => cancelar(reserva),
    });
  }

  async function cancelar(reserva) {
    setErrores([]);
    setMensaje("");

    const res = await llamarApi(`/api/mis-reservas/${reserva.id}`, {
      metodo: "PATCH",
      cuerpo: { estado: "CANCELADA" },
    });
    if (res.estado === 401) return irALogin();
    if (res.ok) setMensaje(`Reserva ${reserva.codigo}: cancelada.`);
    else setErrores(mensajesDeError(res.datos, "No se pudo cancelar la reserva."));
    await recargarTodo();
  }

  if (cargando) return <p className="cargando">Cargando…</p>;

  // Texto del estado de un bloque: no depende solo del color.
  function estadoBloque(bloque) {
    if (disponibilidad.ocupados.includes(bloque)) return "Ocupado";
    if (disponibilidad.pasados.includes(bloque)) return "Pasado";
    return "";
  }

  return (
    <div className="pagina">
      <div className="pagina__cabecera">
        <h1>Reservar la cancha</h1>
        <p className="pagina__intro">Tu reserva queda pendiente hasta que el local la confirme.</p>
      </div>

      <Alertas errores={errores} mensaje={mensaje} />

      <ProximasConfirmadas reservas={reservas} ahora={ahora} />

      <TusBeneficios beneficios={beneficios} />

      <TarifasEstandar />

      <section className="tarjeta">
        <h2>Nueva reserva</h2>
        <div role="group" aria-label="Vista de la disponibilidad" className="pestanas">
          {[
            ["SEMANA", "Semana"],
            ["DIA", "Día"],
          ].map(([valor, texto]) => (
            <button
              key={valor}
              type="button"
              className={`boton boton--pequeno ${vista === valor ? "" : "boton--secundario"}`}
              aria-pressed={vista === valor}
              onClick={() => cambiarVista(valor)}
            >
              {texto}
            </button>
          ))}
        </div>

        {vista === "SEMANA" && semana && (
          <CalendarioSemanal
            semana={semana}
            hoy={ahora.fecha}
            modo="cliente"
            seleccion={horaInicio ? { fecha, hora: horaInicio } : null}
            alElegirBloque={elegirDesdeSemana}
            alCambiarSemana={cambiarSemana}
          />
        )}

        {vista === "DIA" && (
          <>
            <div className="formulario formulario--filtro">
              <label className="campo">
                Fecha
                <input
                  type="date"
                  value={fecha}
                  min={ahora.fecha}
                  onChange={(e) => elegirFecha(e.target.value)}
                />
              </label>
            </div>

            {disponibilidad && (
              <div className="formulario--filtro">
                <p id="titulo-horas" className="campo">
                  Hora
                </p>
                <div role="group" aria-labelledby="titulo-horas" className="acciones">
                  {BLOQUES.map((bloque) => {
                    const estado = estadoBloque(bloque);
                    const elegido = bloque === horaInicio;
                    return (
                      <button
                        key={bloque}
                        type="button"
                        className={`boton boton--pequeno ${elegido ? "" : "boton--secundario"}`}
                        aria-pressed={elegido}
                        disabled={estado !== ""}
                        onClick={() => elegirBloque(bloque)}
                      >
                        {bloque}
                        {estado && ` · ${estado}`}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}

        {precio && (
          <>
            <p aria-live="polite">
              {fechaLegible(fecha)} a las {horaInicio}. Precio por hora: <strong className="precio-grande">{dolares(precio.precio)}</strong>
              {precio.beneficio && (
                <>
                  {" "}
                  — Descuento aplicado: {precio.beneficio.nombre} (−{porcentaje(precio.beneficio.descuento)} %)
                </>
              )}
            </p>
            <button type="button" className="boton" onClick={reservar} disabled={guardando}>
              {guardando ? "Reservando…" : "Reservar"}
            </button>
          </>
        )}
      </section>

      <section className="tarjeta">
        <h2>Mis reservas</h2>
        <TablaMisReservas reservas={reservas} ahora={ahora} onCancelar={pedirCancelacion} />
      </section>

      <Confirmacion confirmacion={confirmacion} onCerrar={() => setConfirmacion(null)} />
    </div>
  );
}
