# Plan — Registro del cliente, calendario por día y por semana, y aviso de pago

Rama: `registro-y-calendario`, creada desde `main` actualizada (ya incluye reglas de cliente y recuperación).

## Orden de trabajo

1. **Refactor de creación de usuarios** — `backend/modelo/usuarios.js` con `crearCuentaUsuario(admin, datos)`:
   buscar el correo, `auth.admin.createUser`, insertar en `usuarios` y rollback. Devuelve `{ usuario }`,
   `{ conflicto: true }` o `{ error }`. `POST /api/usuarios` la usa y responde igual que antes (mismos códigos,
   mensajes y registros).
2. **Registro (API)** — `backend/validaciones/registro.js` (`validarRegistro`, pura: reutiliza las validaciones de
   `usuario.js`, solo devuelve `{ nombre, apellido, correo, contrasenia }`) y `backend/controladores/auth/registro.js`
   → `POST /api/auth/registro`: campo trampa `sitioWeb`, rol `CLIENTE` fijo en el servidor, 409 si el correo existe,
   e inicio de sesión inmediato con `signInWithPassword`.
3. **Registro (pantalla)** — `/registro` (`frontend/paginas/Registro.js`), enlaces cruzados con el login y `proxy.js`:
   `/registro` es pública; con sesión redirige a `/admin`.
4. **Semana (API)** — `armarSemana` (pura, en `backend/validaciones/reserva.js`, reutiliza `calcularDisponibilidad`)
   y `GET /api/reservas/semana?desde=` con una sola consulta. Al cliente nunca le llegan datos de reservas ajenas:
   solo `OCUPADO`. No se calcula ningún precio.
5. **Calendario (componente y pantallas)** — `frontend/componentes/CalendarioSemanal.js` (tabla HTML con `caption`
   y `th scope`). `/reservar`: pestañas "Día" y "Semana" (por defecto "Semana"); al pulsar una celda libre, el mismo
   panel de precio y "Reservar". `Reservas.js`: agenda semanal de solo lectura; una celda ocupada lleva la vista por
   día a esa fecha, donde ya se confirma o cancela.
6. **Aviso de pago** — `MENSAJE_PAGO` en `backend/configuracion.js`; textos por estado en "Mis reservas", tarjeta
   "Tus próximas reservas confirmadas" (con `GET /api/mis-reservas`) y mensaje al reservar.
7. **Pruebas** — `tests/registro.test.js` y `tests/semana.test.js`.
8. **Documentación** — `README.md`, una línea en `docs/core.md` y `docs/informe-registro-y-calendario.md`.

`backend/core/` y las migraciones no se tocan. Un commit por paso. Al final: `npm run lint`, `npm run build` y
`npm test`.
