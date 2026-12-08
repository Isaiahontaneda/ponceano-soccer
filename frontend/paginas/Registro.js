"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MAX_CONTRASENIA, MIN_CONTRASENIA } from "@/backend/validaciones/usuario";
import { llamarApi, mensajesDeError } from "@/frontend/utilidades/api";
import Alertas from "@/frontend/componentes/Alertas";

const VACIO = { nombre: "", apellido: "", correo: "", contrasenia: "", confirmacion: "", sitioWeb: "" };

// El cliente crea su cuenta y entra de inmediato. No se envía ningún rol: el servidor siempre crea un CLIENTE.
export default function PaginaRegistro() {
  const router = useRouter();
  const [datos, setDatos] = useState(VACIO);
  const [errores, setErrores] = useState([]);
  const [enviando, setEnviando] = useState(false);

  const cambiar = (campo) => (e) => setDatos((d) => ({ ...d, [campo]: e.target.value }));

  async function enviar(evento) {
    evento.preventDefault();
    setErrores([]);
    setEnviando(true);

    const res = await llamarApi("/api/auth/registro", { metodo: "POST", cuerpo: datos });
    setEnviando(false);

    if (!res.ok) {
      setErrores(mensajesDeError(res.datos, "No se pudo crear la cuenta."));
      return;
    }
    router.push("/reservar");
    router.refresh();
  }

  return (
    <main className="login">
      <div className="login__tarjeta">
        <h1>Ponceano Soccer</h1>
        <h2>Crear cuenta</h2>
        <form onSubmit={enviar} className="formulario">
          <label className="campo">
            Nombre
            <input
              name="nombre"
              autoComplete="given-name"
              maxLength={60}
              value={datos.nombre}
              onChange={cambiar("nombre")}
              required
            />
          </label>
          <label className="campo">
            Apellido
            <input
              name="apellido"
              autoComplete="family-name"
              maxLength={60}
              value={datos.apellido}
              onChange={cambiar("apellido")}
              required
            />
          </label>
          <label className="campo">
            Correo electrónico
            <input
              type="email"
              name="correo"
              autoComplete="email"
              maxLength={254}
              value={datos.correo}
              onChange={cambiar("correo")}
              required
            />
          </label>
          <p id="reglas-contrasenia" className="campo__ayuda">
            La contraseña debe tener entre {MIN_CONTRASENIA} y {MAX_CONTRASENIA} caracteres, con al menos una
            mayúscula, una minúscula y un número.
          </p>
          <label className="campo">
            Contraseña
            <input
              type="password"
              name="contrasenia"
              autoComplete="new-password"
              aria-describedby="reglas-contrasenia"
              minLength={MIN_CONTRASENIA}
              maxLength={MAX_CONTRASENIA}
              value={datos.contrasenia}
              onChange={cambiar("contrasenia")}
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
              value={datos.confirmacion}
              onChange={cambiar("confirmacion")}
              required
            />
          </label>

          {/* Campo trampa contra bots: oculto para las personas (CSS y lectores de pantalla). Si llega con
              texto, el servidor no crea la cuenta. */}
          <div className="campo-trampa" aria-hidden="true">
            <label>
              Sitio web
              <input
                name="sitioWeb"
                tabIndex={-1}
                autoComplete="off"
                value={datos.sitioWeb}
                onChange={cambiar("sitioWeb")}
              />
            </label>
          </div>

          <Alertas errores={errores} />
          <button type="submit" className="boton" disabled={enviando}>
            {enviando ? "Creando cuenta…" : "Crear cuenta"}
          </button>
          <p>
            <Link href="/login">¿Ya tienes cuenta? Inicia sesión</Link>
          </p>
        </form>
      </div>
    </main>
  );
}
