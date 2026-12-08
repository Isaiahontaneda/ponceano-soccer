"use client";

import { Suspense, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

// Avisos que llegan por la URL (después de cambiar la contraseña o de abrir un enlace vencido).
// Los textos son fijos: el valor del parámetro nunca se imprime en la pantalla.
const AVISOS = {
  mensaje: { "contrasenia-actualizada": { texto: "Tu contraseña se actualizó. Inicia sesión.", clase: "alerta--ok" } },
  error: { "enlace-invalido": { texto: "El enlace no es válido o ya venció.", clase: "alerta--error" } },
};

// Solo claves propias de AVISOS: un valor como "constructor" no debe encontrar nada heredado.
function buscarAviso(grupo, valor) {
  return valor !== null && Object.hasOwn(AVISOS[grupo], valor) ? AVISOS[grupo][valor] : null;
}

function AvisoUrl() {
  const parametros = useSearchParams();
  const aviso = buscarAviso("mensaje", parametros.get("mensaje")) ?? buscarAviso("error", parametros.get("error"));
  if (!aviso) return null;
  return (
    <p role="status" className={`alerta ${aviso.clase}`}>
      {aviso.texto}
    </p>
  );
}

export default function PaginaLogin() {
  const router = useRouter();
  const [correo, setCorreo] = useState("");
  const [contrasenia, setContrasenia] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);

  async function enviar(evento) {
    evento.preventDefault();
    setError("");
    setCargando(true);

    let respuesta;
    try {
      respuesta = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ correo, contrasenia }),
      });
    } catch {
      setCargando(false);
      setError("No se pudo conectar con el servidor. Revisa tu conexión.");
      return;
    }
    const datos = await respuesta.json().catch(() => ({}));
    setCargando(false);

    if (!respuesta.ok) {
      setError(datos.error || "No se pudo iniciar sesión");
      return;
    }

    router.push(datos.rol === "CLIENTE" ? "/reservar" : "/admin");
    router.refresh();
  }

  return (
    <main className="login">
      <div className="login__tarjeta">
        <Image
          className="login__logo"
          src="/logo.png"
          alt="Ponceano Soccer"
          width={453}
          height={441}
          priority
        />
        <h1>Ponceano Soccer</h1>
        <h2>Iniciar sesión</h2>
        {/* useSearchParams exige un Suspense para que el resto de la página se pueda prerenderizar. */}
        <Suspense fallback={null}>
          <AvisoUrl />
        </Suspense>
        <form onSubmit={enviar} className="formulario">
          <label className="campo">
            Correo electrónico
            <input
              type="email"
              name="correo"
              autoComplete="email"
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
              required
            />
          </label>
          <label className="campo">
            Contraseña
            <input
              type="password"
              name="contrasenia"
              autoComplete="current-password"
              value={contrasenia}
              onChange={(e) => setContrasenia(e.target.value)}
              required
            />
          </label>
          {error && (
            <p role="alert" className="alerta alerta--error">
              {error}
            </p>
          )}
          <button type="submit" className="boton" disabled={cargando}>
            {cargando ? "Ingresando…" : "Ingresar"}
          </button>
          <p>
            <Link href="/recuperar">¿Olvidaste tu contraseña?</Link>
          </p>
          <p>
            <Link href="/registro">¿No tienes cuenta? Crea una</Link>
          </p>
        </form>
      </div>
    </main>
  );
}
