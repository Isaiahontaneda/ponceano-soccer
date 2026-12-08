"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MAX_CONTRASENIA, MIN_CONTRASENIA } from "@/backend/validaciones/usuario";
import { llamarApi, mensajesDeError } from "@/frontend/utilidades/api";
import Alertas from "@/frontend/componentes/Alertas";

// Se llega aquí desde el enlace del correo (/auth/confirmar), con una sesión temporal de recuperación.
export default function PaginaNuevaContrasenia() {
  const router = useRouter();
  const [contrasenia, setContrasenia] = useState("");
  const [confirmacion, setConfirmacion] = useState("");
  const [errores, setErrores] = useState([]);
  const [vencido, setVencido] = useState(false);
  const [enviando, setEnviando] = useState(false);

  async function enviar(evento) {
    evento.preventDefault();
    setErrores([]);
    setEnviando(true);

    const { ok, estado, datos } = await llamarApi("/api/auth/nueva-contrasenia", {
      metodo: "POST",
      cuerpo: { contrasenia, confirmacion },
    });
    setEnviando(false);

    if (estado === 401) {
      setVencido(true);
      return;
    }
    if (!ok) {
      setErrores(mensajesDeError(datos, "No se pudo actualizar la contraseña."));
      return;
    }
    router.push("/login?mensaje=contrasenia-actualizada");
  }

  return (
    <main className="login">
      <div className="login__tarjeta">
        <h1>Ponceano Soccer</h1>
        <h2>Nueva contraseña</h2>
        {vencido ? (
          <>
            <p role="alert" className="alerta alerta--error">
              El enlace venció. Solicita uno nuevo.
            </p>
            <p>
              <Link href="/recuperar">Solicitar un enlace nuevo</Link>
            </p>
          </>
        ) : (
          <form onSubmit={enviar} className="formulario">
            <p id="reglas-contrasenia">
              Entre {MIN_CONTRASENIA} y {MAX_CONTRASENIA} caracteres, con al menos una mayúscula, una minúscula y un
              número.
            </p>
            <label className="campo">
              Nueva contraseña
              <input
                type="password"
                name="contrasenia"
                autoComplete="new-password"
                aria-describedby="reglas-contrasenia"
                minLength={MIN_CONTRASENIA}
                maxLength={MAX_CONTRASENIA}
                value={contrasenia}
                onChange={(e) => setContrasenia(e.target.value)}
                required
              />
            </label>
            <label className="campo">
              Repite la contraseña
              <input
                type="password"
                name="confirmacion"
                autoComplete="new-password"
                maxLength={MAX_CONTRASENIA}
                value={confirmacion}
                onChange={(e) => setConfirmacion(e.target.value)}
                required
              />
            </label>
            <Alertas errores={errores} />
            <button type="submit" className="boton" disabled={enviando}>
              {enviando ? "Guardando…" : "Guardar contraseña"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
