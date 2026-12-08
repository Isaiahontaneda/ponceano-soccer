# Informe — Registro del cliente, calendario por día y por semana, y aviso de pago

Rama `registro-y-calendario`, creada desde `main` actualizada (`git pull`; ya incluía reglas de cliente y
recuperación de contraseña).

## 1. Archivos creados y modificados

**Creados**

| Archivo | Para qué |
| --- | --- |
| `docs/plan-registro-y-calendario.md` | Plan corto de trabajo. |
| `backend/modelo/usuarios.js` | `crearCuentaUsuario`: Auth + fila en `usuarios` + rollback. Devuelve `{ usuario }`, `{ conflicto: true }` o `{ error }`. |
| `backend/validaciones/registro.js` | `validarRegistro` (pura). |
| `backend/controladores/auth/registro.js`, `app/api/auth/registro/route.js` | `POST /api/auth/registro`. |
| `app/registro/{layout,page}.js`, `frontend/paginas/Registro.js` | Pantalla `/registro`. |
| `backend/controladores/reservas/semana.js`, `app/api/reservas/semana/route.js` | `GET /api/reservas/semana?desde=`. |
| `frontend/componentes/CalendarioSemanal.js` | Tabla de la semana, compartida por el cliente y el personal. |
| `tests/registro.test.js`, `tests/semana.test.js` | 18 pruebas nuevas. |
| `docs/informe-registro-y-calendario.md` | Este informe. |

**Modificados**

| Archivo | Cambio |
| --- | --- |
| `backend/controladores/usuarios/usuarios.js` | `POST` usa `crearCuentaUsuario`; mismos códigos, mensajes y registros que antes. |
| `backend/validaciones/usuario.js` | Se exporta `validarNombrePersona` (para el registro). |
| `backend/validaciones/reserva.js` | `armarSemana` (reutiliza `calcularDisponibilidad`) y `errorDesdeSemana`. |
| `backend/fechas.js` | `NOMBRES_DIA` y `lunesDe`. |
| `backend/configuracion.js` | `MENSAJE_PAGO`. |
| `proxy.js` | `/registro` con sesión redirige a `/admin` (que lleva al cliente a `/reservar`). |
| `frontend/paginas/Login.js` | Enlace "¿No tienes cuenta? Crea una". |
| `frontend/paginas/Reservar.js` | Pestañas "Semana" (por defecto) y "Día"; estados de "Mis reservas" con el aviso de pago; tarjeta "Tus próximas reservas confirmadas"; mensaje al reservar. |
| `frontend/paginas/Reservas.js` | "Agenda de la semana" (solo lectura); una celda ocupada lleva la lista del día a esa fecha. |
| `frontend/utilidades/formato.js` | `rangoSemana` ("7 – 13 dic 2026") y `diaMes`. |
| `frontend/estilos/globals.css` | Estilos del calendario, de las pestañas y del campo trampa. |
| `README.md`, `docs/core.md` | Funcionalidades, roles y seguridad; una línea: la semana no usa el Core. |

Sin cambios: `backend/core/`, `supabase/migraciones/`, `package.json` (sin dependencias nuevas) y `.env.local`
(no se leyó ni se modificó).

## 2. Salida real de las verificaciones

```
$ npm run lint
> eslint
(sin errores ni advertencias)

$ npm run build
✓ Compiled successfully in 1256ms
✓ Generating static pages using 19 workers (37/37) in 658ms
(rutas nuevas: ƒ /api/auth/registro, ƒ /api/reservas/semana, ○ /registro)

$ npm test
ℹ tests 131
ℹ pass 131
ℹ fail 0
```

No se probó contra Supabase ni en el navegador: el flujo completo se prueba a mano con la sección 5.

## 3. Desviaciones respecto al documento

1. **`armarSemana` recibe además `esPersonal`.** La firma del documento no distingue al personal, y hace falta saber
   si `OCUPADO` lleva `estadoReserva`. Un parámetro explícito es más claro que deducirlo de `clienteIdSesion`.
2. **Límites de "desde" en una función pura aparte** (`errorDesdeSemana`), probada, en lugar de dentro del
   controlador.
3. **La semana empieza el lunes en las pantallas** (`lunesDe`), aunque la API acepta cualquier fecha como `desde`. El
   botón "Semana anterior" no baja de la semana actual, y "Semana siguiente" no pasa de los 365 días; son los
   mismos límites que acepta la API.
4. **Respuesta del campo trampa:** 200 con el mismo cuerpo de éxito (`{ ok: true, rol: "CLIENTE" }`), sin crear
   nada. La pantalla de un bot iría a `/reservar`, y el proxy la manda al login porque no hay sesión.
5. **Si la cuenta se crea pero el inicio de sesión inmediato falla,** se responde 201 igual y se registra el error
   (sin datos personales). La pantalla va a `/reservar` y, sin sesión, el proxy la lleva al login, donde la cuenta ya
   funciona.
6. **Las pestañas "Día" y "Semana" son botones con `aria-pressed`** (un grupo de dos botones), no el patrón ARIA
   completo de pestañas, que exige manejar las flechas del teclado. Es más simple y es accesible.
7. **Una reserva propia ya pasada** se sigue mostrando como "Tu reserva", no como "Pasado": así el cliente ve lo que
   reservó en la semana.
8. **El campo trampa se oculta fuera de la pantalla** (`position: absolute; left: -10000px`) y con `aria-hidden`, no
   con `display: none`, que algunos bots detectan.
9. **Al elegir una celda de la semana,** esa fecha queda elegida también en la vista por día, para que el panel de
   precio diga siempre la fecha y la hora correctas.

## 4. Limitaciones conocidas

- **Sin confirmación de correo ni avisos por correo.** La cuenta se crea con `email_confirm: true` y no se avisa por
  correo cuando el local confirma: el correo de Supabase sin SMTP propio solo llega a los miembros del equipo. Con un
  SMTP propio se podrían exigir la confirmación y enviar los avisos.
- **El registro revela si un correo ya existe** (409 "No se pudo crear la cuenta con ese correo…"). Es inevitable en
  un registro. La recuperación de contraseña, en cambio, sigue sin revelarlo.
- **Varias cuentas para usar la bienvenida varias veces:** alguien podría crear cuentas nuevas para repetir el 10 %.
  Las mitigaciones actuales son el campo trampa y que **el personal confirma cada reserva**. Con SMTP propio, la
  confirmación de correo lo reduciría más.
- **Sin límite de intentos en el registro:** el campo trampa frena a los bots simples, no a uno hecho a medida. Si
  fuera un problema, haría falta un límite por IP o un captcha.
- **La agenda semanal del personal no muestra nombres:** para ver quién reservó, se pulsa la celda y se usa la lista
  del día (a propósito, para mantener la vista simple).

## 5. Cómo probar el flujo completo

1. **Registro:** cierra sesión, abre `/login` y entra en "¿No tienes cuenta? Crea una". Prueba primero con dos
   contraseñas distintas (aparece el error), luego con datos válidos. Llegas a `/reservar` con la sesión abierta.
   - Con un correo ya registrado: aparece "No se pudo crear la cuenta con ese correo…".
   - En **Usuarios** (como administrador), la cuenta nueva tiene rol **Cliente**.
   - Con la sesión abierta, abre `/registro`: te lleva a `/reservar`.
2. **Beneficios:** en "Tus beneficios", el cliente nuevo ve la bienvenida y su tarjeta de sellos en 0.
3. **Semana:** la pestaña "Semana" está elegida. Se ven el rango ("7 – 13 dic 2026"), los bloques de hoy que ya
   empezaron como "Pasado" y los de otros clientes como "Ocupado". "Semana anterior" está deshabilitado.
   - En las herramientas del navegador, la respuesta de `/api/reservas/semana` no trae ningún `clienteId`, nombre,
     código ni precio.
4. **Reservar:** pulsa una celda "Libre": aparecen la fecha y la hora, "Precio por hora" (con la bienvenida) y
   "Reservar". Al reservar aparece "Reserva enviada. Quedará confirmada cuando el local la revise. El pago se realiza
   en la cancha al terminar tu reserva." y la celda pasa a "Tu reserva (pendiente)". En "Mis reservas" dice
   "Pendiente: el local revisará tu reserva."
5. **El recepcionista confirma:** entra como recepcionista a **Reservas**. En "Agenda de la semana", la celda dice
   "Pendiente". Al pulsarla, "Reservas del día" pasa a esa fecha; ahí pulsa "Confirmar".
6. **El cliente ve la confirmación:** vuelve a entrar como cliente a `/reservar`. Arriba aparece "Tus próximas
   reservas confirmadas" con la fecha, la hora, el precio y "El pago se realiza en la cancha al terminar tu reserva.".
   En "Mis reservas" dice "Reserva confirmada." más el mismo aviso, y en la semana, "Tu reserva (confirmada)".
