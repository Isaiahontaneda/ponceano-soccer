# Informe — Recuperación de contraseña y datos de demostración

Rama `recuperacion-y-datos`, creada desde `reglas-cliente`.

## 1. Archivos creados y modificados

**Creados**

| Archivo | Para qué |
| --- | --- |
| `docs/plan-recuperacion-y-datos.md` | Plan corto de trabajo. |
| `backend/sitio.js` | `sitioUrl()`: lee `SITIO_URL`, le quita la `/` final y falla con un mensaje claro si falta (`server-only`). |
| `backend/validaciones/recuperacion.js` | `validarNuevaContrasenia` (pura): `validarContrasenia` más la confirmación. |
| `backend/controladores/auth/recuperar.js` | `POST /api/auth/recuperar`. |
| `backend/controladores/auth/confirmar.js` | `GET /auth/confirmar`. |
| `backend/controladores/auth/nuevaContrasenia.js` | `POST /api/auth/nueva-contrasenia`. |
| `app/api/auth/recuperar/route.js`, `app/api/auth/nueva-contrasenia/route.js`, `app/auth/confirmar/route.js` | Rutas de una línea. |
| `app/recuperar/{layout,page}.js`, `app/nueva-contrasenia/{layout,page}.js` | Páginas con su `metadata.title`. |
| `frontend/paginas/Recuperar.js`, `frontend/paginas/NuevaContrasenia.js` | Pantallas. |
| `scripts/sembrar-usuarios.mjs` | 2 recepcionistas y 15 clientes `@ponceano.test`. |
| `supabase/migraciones/005_reservas_demo_clientes.sql` | Reservas de demostración. **No ejecutada.** |
| `tests/recuperacion.test.js` | 10 pruebas nuevas. |
| `docs/recuperacion-contrasenia.md` | Configuración en Supabase y prueba manual. |
| `docs/informe-recuperacion-y-datos.md` | Este informe. |

**Modificados**

| Archivo | Cambio |
| --- | --- |
| `frontend/paginas/Login.js` | Enlace "¿Olvidaste tu contraseña?" y avisos con textos fijos (`AvisoUrl`, dentro de `<Suspense>`). |
| `backend/validaciones/usuario.js` | Se exportan `MIN_CONTRASENIA` y `MAX_CONTRASENIA` (para mostrar las reglas en la pantalla). |
| `.env.example` | `SITIO_URL`. |
| `package.json` | Script `sembrar:usuarios`. |
| `README.md` | Funcionalidades, variables, pasos de demostración, migración 005 y seguridad. |

`proxy.js` **no cambió**: solo redirige `/admin`, `/reservar` y `/`, así que `/recuperar`, `/nueva-contrasenia` y
`/auth/confirmar` ya son públicas. `.env.local` sigue en `.gitignore` (regla `.env*`) y no se leyó ni se modificó.

## 2. Salida real de las verificaciones

```
$ npm run lint
> eslint
(sin errores ni advertencias)

$ npm run build
✓ Compiled successfully in 840ms
✓ Generating static pages using 19 workers (34/34) in 596ms
(rutas nuevas: ƒ /api/auth/recuperar, ƒ /api/auth/nueva-contrasenia, ƒ /auth/confirmar, ○ /recuperar,
 ○ /nueva-contrasenia; /login sigue prerenderizada)

$ npm test
ℹ tests 113
ℹ pass 113
ℹ fail 0
```

No se ejecutó el script de usuarios ni la migración 005, y no se probó contra Supabase: las llamadas a Auth se prueban
a mano con `docs/recuperacion-contrasenia.md`. La migración 005 se revisó leyéndola, pero no se ejecutó en ninguna base.

## 3. Desviaciones respecto al documento

1. **`sitioUrl()` está en `backend/sitio.js`, no en `backend/configuracion.js`.** El documento pide las dos cosas a la
   vez (ponerla en `configuracion.js` y en un archivo `server-only`), y `configuracion.js` lo importan las pruebas
   puras y el Core. Se eligió el archivo de servidor aparte.
2. **El correo se valida con `validarCorreo` de `usuario.js`**, que ya hacía lo pedido (`trim().toLowerCase()`,
   máximo 254 y formato básico). No se creó una segunda función; las pruebas la cubren en `recuperacion.test.js`.
3. **Si falta `SITIO_URL`, `POST /api/auth/recuperar` responde 500** ("No se pudo enviar el correo de recuperación").
   Es igual para cualquier correo, así que no revela nada.
4. **Rechazos de `updateUser`:** `same_password` → 422 "La nueva contraseña debe ser distinta de la anterior.";
   `weak_password` u otro 422 → 422 "No se pudo usar esa contraseña. Prueba con otra."; 401/403 → 401 (enlace
   vencido); el resto → 500 con `errorInterno`.
5. **`/auth/confirmar` rechaza un `token_hash` vacío o de más de 512 caracteres** sin llamar a Supabase.
6. **Script de usuarios:** si la cuenta existe en Auth pero no en `usuarios` (por ejemplo, tras un rollback fallido),
   no se adopta: se cuenta como fallido y se indica borrarla en Supabase → Authentication. Es lo más seguro: no se
   reutiliza una cuenta cuya contraseña no se conoce. Sale con código 1 si hubo fallidos.
7. **Migración 005, idempotencia:** si los clientes `@ponceano.test` ya tienen alguna reserva, no inserta nada (con
   un aviso). Barajar con la misma semilla no basta: en la segunda ejecución los bloques libres ya son otros y saldrían
   reservas nuevas. Para regenerar, primero se usa el bloque de borrado del final. Además, cada inserción usa
   `on conflict do nothing`.
8. **Migración 005, precio:** se calcula leyendo la tabla `tarifas` (base, franja, día de la semana y fecha especial,
   igual que la etapa 1), no con números fijos como en la 002. Así respeta las tarifas actuales aunque cambien.
9. **Migración 005, "hoy":** se usa la fecha de Ecuador (`now() at time zone 'America/Guayaquil'`) y no
   `current_date`, que en Supabase está en UTC (después de las 19:00 en Ecuador ya sería mañana). Hoy no recibe
   reservas, porque algunos bloques ya empezaron.
10. **Reparto exacto de la 005:** en lugar de repartir con `random()` por bloque, cada cliente tiene un número fijo de
    reservas (tabla al inicio del archivo) y recibe un tramo de bloques libres barajados. Así los clientes nuevos tienen
    exactamente 0 reservas (bienvenida), `cliente08` exactamente 3 (tarjeta de sellos) y nadie pasa de 3 pendientes.

## 4. Limitaciones conocidas

- **Correo de Supabase sin SMTP propio:** solo llega a los miembros del equipo de la organización y con un límite muy
  bajo por hora. Para usuarios reales hay que configurar un SMTP propio (Resend, Brevo u otro).
- **Tiempo de respuesta:** el mensaje es siempre el mismo, pero Supabase tarda algo más cuando el correo existe (porque
  lo envía). Medir esa diferencia de forma confiable es difícil, y evitarla del todo exigiría enviar los correos en
  segundo plano.
- **Cualquier sesión válida puede cambiar la contraseña** en `/api/auth/nueva-contrasenia`, no solo la de
  recuperación (el documento pide `getClaims`). Se recomienda activar "Secure password change" en Supabase (detalle
  en `docs/recuperacion-contrasenia.md`).
- **Datos de demostración simplificados:** precio sin ajuste histórico ni beneficios (`reglaClienteId` null y
  `descuento` 0), y `fechaCreacion` igual al momento de ejecutar la migración. Las reservas cuentan para el historial
  reciente (comparación 4) y para el reporte de ingresos de noviembre y diciembre; es lo esperado.
- **Los clientes `@ponceano.test` no reciben correos:** para probar la recuperación hay que usar una cuenta con un
  correo real del equipo.

## 5. Pasos para el usuario, en orden

1. Agrega a `.env.local` `SITIO_URL=http://localhost:3000` y `DEMO_CONTRASENIA=<una contraseña que cumpla las reglas>`.
2. En Vercel, agrega `SITIO_URL` con el dominio de producción (sin `/` al final). `DEMO_CONTRASENIA` **no** va en
   Vercel.
3. En Supabase, sigue `docs/recuperacion-contrasenia.md`: Site URL, las dos Redirect URLs y la plantilla "Reset
   Password" con `{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=recovery`.
4. Ejecuta `npm run sembrar:usuarios` y revisa el resumen (creados, ya existentes, fallidos).
5. Ejecuta `supabase/migraciones/005_reservas_demo_clientes.sql` en el SQL Editor y revisa el `select` final: reservas
   por cliente y por estado.
6. Prueba la recuperación con el correo del dueño del proyecto, siguiendo la sección "Cómo probarlo" de
   `docs/recuperacion-contrasenia.md`.
7. Para la demostración: `cliente01` a `cliente03` son frecuentes, `cliente08` tiene la tarjeta de sellos justa,
   `cliente09` tiene 2 confirmadas y 1 pendiente, y `cliente13` a `cliente15` son nuevos (bienvenida). Las
   pendientes de los próximos días las puede confirmar `recepcion1` o `recepcion2`.
