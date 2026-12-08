# Plan — Recuperación de contraseña y datos de demostración

Rama: `recuperacion-y-datos`, creada desde `reglas-cliente`.

## Orden de trabajo

1. **Recuperación (API)**
   - `backend/sitio.js` (`server-only`): `sitioUrl()` lee `SITIO_URL`, le quita la `/` final y falla con un mensaje
     claro si falta. Va aparte de `backend/configuracion.js` porque ese módulo lo importan las pruebas puras.
   - `backend/validaciones/recuperacion.js` (pura): `validarNuevaContrasenia` reutiliza `validarContrasenia` y exige
     que la confirmación coincida. El correo se valida con `validarCorreo`, que ya existe en `usuario.js`.
   - `backend/controladores/auth/recuperar.js` → `POST /api/auth/recuperar`: `resetPasswordForEmail` con el cliente
     de servidor (llave publishable). Siempre la misma respuesta 200; solo el 429 de Supabase se distingue.
   - `backend/controladores/auth/confirmar.js` → `GET /auth/confirmar`: solo `type=recovery`, `verifyOtp` con
     `token_hash`, destino fijo `/nueva-contrasenia` o `/login?error=enlace-invalido`.
   - `backend/controladores/auth/nuevaContrasenia.js` → `POST /api/auth/nueva-contrasenia`: sesión con `getClaims`,
     validación, `updateUser({ password })` y `signOut()`.
   - `.env.example`: `SITIO_URL`.
2. **Recuperación (pantallas)** — `frontend/paginas/Recuperar.js` y `NuevaContrasenia.js` con sus páginas en `app/`.
   `Login.js`: enlace "¿Olvidaste tu contraseña?" y avisos con textos fijos, en un componente envuelto en
   `<Suspense>` (lo exige `useSearchParams` al prerenderizar). `proxy.js` no cambia: solo redirige `/admin`,
   `/reservar` y `/`.
3. **Script de usuarios** — `scripts/sembrar-usuarios.mjs`: 2 recepcionistas y 15 clientes `@ponceano.test`; la
   contraseña sale de `DEMO_CONTRASENIA`; mismo patrón que `usuarios.js` (con rollback); salta los correos que ya
   existen. Script `sembrar:usuarios` en `package.json`.
4. **Migración 005** — `supabase/migraciones/005_reservas_demo_clientes.sql` (se escribe, no se ejecuta): reservas
   pasadas confirmadas, repartidas de forma desigual entre los clientes, y futuras pendientes y confirmadas (máximo 3
   pendientes por cliente), con `setseed` fijo y `on conflict do nothing`.
5. **Pruebas** — `tests/recuperacion.test.js`: correo y nueva contraseña con confirmación.
6. **Documentación** — `docs/recuperacion-contrasenia.md`, `README.md` y `docs/informe-recuperacion-y-datos.md`.

Un commit por paso. Al final: `npm run lint`, `npm run build` y `npm test`.
