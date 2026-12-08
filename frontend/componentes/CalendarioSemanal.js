"use client";

import { MAX_DIAS_ANTICIPACION } from "@/backend/configuracion";
import { lunesDe, sumarDias } from "@/backend/fechas";
import { diaMes, NOMBRE_ESTADO, rangoSemana } from "@/frontend/utilidades/formato";

// Calendario de una semana (7 columnas × 16 bloques). Lo usan el cliente (/reservar) y el personal (agenda).
//   semana: respuesta de GET /api/reservas/semana ({ desde, dias }).
//   hoy: "AAAA-MM-DD" en la zona del negocio (para los límites de los botones).
//   modo: "cliente" (se pulsan las celdas libres) o "personal" (se pulsan las ocupadas, solo lectura).
//   seleccion: { fecha, hora } elegida, para resaltarla (opcional).
//   alElegirBloque(fecha, hora) y alCambiarSemana(nuevoDesde).
// Cada celda dice su estado con texto, no solo con color.
export default function CalendarioSemanal({ semana, hoy, modo, seleccion, alElegirBloque, alCambiarSemana }) {
  const { desde, dias } = semana;
  const hasta = sumarDias(desde, 6);
  const anterior = sumarDias(desde, -7);
  const siguiente = sumarDias(desde, 7);
  // Límites: desde la semana actual hasta MAX_DIAS_ANTICIPACION días (los mismos que acepta la API).
  const hayAnterior = anterior >= lunesDe(hoy);
  const haySiguiente = siguiente <= sumarDias(hoy, MAX_DIAS_ANTICIPACION);
  const rango = rangoSemana(desde, hasta);

  return (
    <div className="calendario">
      <div className="calendario__navegacion">
        <button
          type="button"
          className="boton boton--secundario boton--pequeno"
          disabled={!hayAnterior}
          onClick={() => alCambiarSemana(anterior)}
        >
          Semana anterior
        </button>
        <p className="calendario__rango" aria-live="polite">
          <strong>{rango}</strong>
        </p>
        <button
          type="button"
          className="boton boton--secundario boton--pequeno"
          disabled={!haySiguiente}
          onClick={() => alCambiarSemana(siguiente)}
        >
          Semana siguiente
        </button>
      </div>

      <div className="tabla-contenedor">
        <table className="tabla calendario__tabla">
          <caption>Disponibilidad de la semana del {rango}</caption>
          <thead>
            <tr>
              <th scope="col">Hora</th>
              {dias.map((d) => (
                <th scope="col" key={d.fecha}>
                  {d.nombreDia} {diaMes(d.fecha)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {dias[0].bloques.map(({ hora }, fila) => (
              <tr key={hora}>
                <th scope="row">{hora}</th>
                {dias.map((d) => (
                  <Celda
                    key={d.fecha}
                    dia={d}
                    bloque={d.bloques[fila]}
                    modo={modo}
                    elegida={seleccion?.fecha === d.fecha && seleccion?.hora === hora}
                    alElegir={() => alElegirBloque(d.fecha, hora)}
                  />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// Texto de una celda según el estado del bloque y quién mira.
function textoCelda(bloque, modo) {
  switch (bloque.estado) {
    case "LIBRE":
      return "Libre";
    case "PASADO":
      return "Pasado";
    case "PROPIA":
      return `Tu reserva (${NOMBRE_ESTADO[bloque.estadoReserva].toLowerCase()})`;
    default:
      // OCUPADO: el personal ve si está pendiente o confirmada; el cliente, solo "Ocupado".
      return modo === "personal" && bloque.estadoReserva ? NOMBRE_ESTADO[bloque.estadoReserva] : "Ocupado";
  }
}

function Celda({ dia, bloque, modo, elegida, alElegir }) {
  const texto = textoCelda(bloque, modo);
  // El cliente pulsa una celda libre para ver el precio; el personal, una ocupada para ir a la vista por día.
  const sePulsa = modo === "cliente" ? bloque.estado === "LIBRE" : bloque.estado === "OCUPADO";
  const clase = `calendario__celda calendario__celda--${bloque.estado}${
    bloque.estadoReserva ? ` calendario__celda--${bloque.estadoReserva}` : ""
  }`;

  return (
    <td className={clase}>
      {sePulsa ? (
        <button
          type="button"
          className="calendario__boton"
          aria-pressed={elegida}
          aria-label={`${texto}: ${dia.nombreDia} ${diaMes(dia.fecha)} a las ${bloque.hora}`}
          onClick={alElegir}
        >
          {texto}
        </button>
      ) : (
        texto
      )}
    </td>
  );
}
