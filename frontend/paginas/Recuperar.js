"use client";

import { useState } from "react";
import Link from "next/link";
import { llamarApi, mensajesDeError } from "@/frontend/utilidades/api";
import Alertas from "@/frontend/componentes/Alertas";

// Pide el enlace de recuperación. El servidor responde siempre el mismo mensaje, exista o no el correo.
export default function PaginaRecuperar() {
  const [correo, setCorreo] = useState("");
  const [errores, setErrores] = useState([]);
  const [mensaje, setMensaje] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function enviar(evento) {
    evento.preventDefault();
    setErrores([]);
    setMensaje("");
    setEnviando(true);

    const { ok, datos } = await llamarApi("/api/auth/recuperar", { metodo: "POST", cuerpo: { correo } });
    setEnviando(false);

    if (!ok) {
      setErrores(mensajesDeError(datos, "No se pudo enviar el enlace."));
      return;
    }
    setMensaje(datos.mensaje);
  }

  return (
    <main className="login">
      <div className="login__tarjeta">
        <h1>Ponceano Soccer</h1>
        <h2>Recuperar contraseña</h2>
        <form onSubmit={enviar} className="formulario">
          <p>Escribe el correo de tu cuenta y te enviaremos un enlace para crear una contraseña nueva.</p>
          <label className="campo">
            Correo electrónico
            <input
              type="email"
              name="correo"
              autoComplete="email"
              maxLength={254}
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
              required
            />
          </label>
          <Alertas errores={errores} mensaje={mensaje} />
          <button type="submit" className="boton" disabled={enviando}>
            {enviando ? "Enviando…" : "Enviar enlace"}
          </button>
          <p>
            <Link href="/login">Volver al inicio de sesión</Link>
          </p>
        </form>
      </div>
    </main>
  );
}
