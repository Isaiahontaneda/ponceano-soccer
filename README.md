<h1 align="center">Ponceano Soccer</h1>

<p align="center">
  <img src="public/logo.png" alt="Logo de Ponceano Soccer: letras P y S naranja y verde junto a un balón, con el lema Vive, disfruta, juega" width="220">
</p>

<p align="center">
  <img src="https://img.shields.io/badge/STATUS-EN%20DESARROLLO-green" alt="Estado del proyecto: en desarrollo">
  <img src="https://img.shields.io/badge/Next.js-16-black?logo=nextdotjs" alt="Next.js 16">
  <img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black" alt="React 19">
  <img src="https://img.shields.io/badge/Supabase-PostgreSQL%20%2B%20Auth-3ECF8E?logo=supabase&logoColor=white" alt="Supabase">
  <img src="https://img.shields.io/badge/Node-%E2%89%A5%2020-339933?logo=nodedotjs&logoColor=white" alt="Node 20 o superior">
</p>

> Sistema web para gestionar las reservas de una cancha sintética de fútbol, con precios calculados automáticamente.

## Índice

- [Descripción del proyecto](#descripción-del-proyecto)
- [Estado del proyecto](#estado-del-proyecto)
- [Funcionalidades](#funcionalidades)
- [Acceso al proyecto](#acceso-al-proyecto)
- [Abre y ejecuta el proyecto](#abre-y-ejecuta-el-proyecto)
- [Base de datos](#base-de-datos)
- [Tecnologías utilizadas](#tecnologías-utilizadas)
- [Arquitectura MVC](#arquitectura-mvc)
- [El Core: cómo se calcula el precio](#el-core-cómo-se-calcula-el-precio)
- [Horario de la cancha](#horario-de-la-cancha)
- [Roles](#roles)
- [Seguridad](#seguridad)
- [Revisión del código](#revisión-del-código)
- [Autor](#autor)

## Descripción del proyecto

Ponceano Soccer permite administrar las reservas de una cancha sintética de fútbol desde un panel web. El precio de
cada reserva no se escribe a mano: se calcula automáticamente a partir de reglas de tarifas (franja horaria, día de la
semana y feriados), el historial de demanda y las reglas de fidelidad del cliente, que el administrador mantiene en el
mismo panel.

Proyecto de la UDLA, curso Ingeniería Web (Tarea 8, Administración MVC).

## Estado del proyecto

![Badge en desarrollo](https://img.shields.io/badge/STATUS-EN%20DESARROLLO-green)

Proyecto académico en desarrollo. 

- Sitio desplegado: <https://ponceano-soccer-ltmnjcv3z-ontanedaisaiah-3553s-projects.vercel.app/login>
- Video explicativo: <https://youtu.be/jd6V3jbnMDs>

## Funcionalidades

- **Reservas:** agenda semanal y lista del día, creación de reservas y cambio de estado, sin permitir fechas pasadas
  ni dos reservas activas en el mismo horario. En la agenda semanal, el personal ve las pendientes y las confirmadas;
  al pulsar una, la lista del día pasa a esa fecha para confirmarla o cancelarla.
- **Cálculo automático del precio** con desglose paso a paso (ver [El Core](#el-core-cómo-se-calcula-el-precio)).
- **Calculadora:** simula el precio de una reserva y muestra qué reglas se aplicaron.
- **Tarifas:** el administrador crea y edita las reglas de precio sin tocar el código.
- **Reglas de cliente (fidelidad):** tarjeta de sellos, bienvenida, reserva anticipada y horario de baja demanda. El
  administrador las crea, edita, activa o desactiva en `/admin/reglas-cliente`. Los descuentos no se acumulan: se
  aplica solo el mayor, y cada reserva guarda qué regla le dio el descuento.
- **Usuarios y roles:** administrador, recepcionista y cliente, con permisos distintos.
- **Registro del cliente:** en `/registro` el cliente crea su cuenta (nombre, apellido, correo y contraseña) y entra
  de inmediato a `/reservar`. Siempre se crea con rol Cliente.
- **Recuperación de contraseña:** desde "¿Olvidaste tu contraseña?" en el login, el usuario recibe un enlace por
  correo y elige una contraseña nueva (ver [docs/recuperacion-contrasenia.md](docs/recuperacion-contrasenia.md)).
- **Panel de administración** con resumen de reservas del día y aviso si falta la tarifa base.
- **Reservas del cliente:** el cliente inicia sesión, ve los horarios libres, ocupados y pasados en dos vistas, **por
  semana** (por defecto) y **por día**, consulta el precio y reserva en `/reservar`. En la semana ve también sus
  propias reservas ("Tu reserva (pendiente)" o "(confirmada)"); las de otros clientes aparecen solo como "Ocupado". Ve el precio final y, si lo hay, el descuento que recibe, pero **no** el desglose ni los
  datos de demanda. En "Tus beneficios" ve su tarjeta de sellos y las reglas activas. La reserva queda pendiente hasta que el local la confirma. También ve sus
  reservas, con el descuento aplicado en cada una, y puede cancelar las pendientes que aún no empiezan. Tiene un tope de 3 reservas pendientes.
- **Aviso de pago en la cancha:** cuando el local confirma una reserva, el cliente ve "Reserva confirmada" y el aviso
  "El pago se realiza en la cancha al terminar tu reserva." (`MENSAJE_PAGO` en `backend/configuracion.js`), también
  en la tarjeta "Tus próximas reservas confirmadas" y al reservar.
- **Reporte de ingresos:** el administrador elige un rango de fechas y ve lo confirmado, lo pendiente y el total
  esperado, por día o por mes.



## Acceso al proyecto

- Sitio desplegado: <https://ponceano-soccer-ltmnjcv3z-ontanedaisaiah-3553s-projects.vercel.app/login>
- Repositorio: <https://github.com/Isaiahontaneda/ponceano-soccer>

Para descargarlo:

```bash
git clone https://github.com/Isaiahontaneda/ponceano-soccer.git
cd ponceano-soccer
```

## Abre y ejecuta el proyecto

Requisitos: **Node ≥ 20** y un proyecto de [Supabase](https://supabase.com/).

```bash
npm install
cp .env.example .env.local   # completa los valores (ver abajo)
npm run dev                  # http://localhost:3000
```

Variables de `.env.local` (el archivo no se sube a Git):

| Variable | Uso |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto de Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Llave pública, sin permisos sobre las tablas |
| `SUPABASE_SECRET_KEY` | Solo servidor, nunca con prefijo `NEXT_PUBLIC_` |
| `SITIO_URL` | URL pública del sitio, sin `/` al final (`http://localhost:3000` en local; el dominio de producción en Vercel). Arma el enlace del correo de recuperación |
| `DEMO_CONTRASENIA` | Solo en local y opcional: contraseña de los usuarios de demostración (ver abajo). No se sube a Vercel |

La recuperación de contraseña necesita además configurar Supabase (URL de redirección y plantilla del correo): ver
[docs/recuperacion-contrasenia.md](docs/recuperacion-contrasenia.md).

### Base de datos

Las tablas (`tiposTarifa`, `usuarios`, `tarifas`, `reservas`, `tiposReglaCliente` y `reglasCliente`) se crean en el SQL Editor de Supabase, con RLS
activado y sin políticas: solo el servidor accede.

**Primer administrador:** en Authentication → Users crea el usuario (con *Auto Confirm User*) y luego ejecuta:

```sql
insert into "usuarios" ("id", "correo", "nombre", "apellido", "rol")
select "id", "email", 'NOMBRE', 'APELLIDO', 'ADMINISTRADOR'
from auth.users where "email" = 'CORREO-DEL-ADMIN';
```

Después, los demás usuarios (incluidos más administradores) se crean desde **Usuarios** en el panel; los clientes
también pueden crear su cuenta en `/registro`.
Desactiva también el registro público en Authentication → Sign In / Providers: el registro de `/registro` lo hace el
servidor con la llave secreta, así que no lo necesita.

**Usuarios y reservas de demostración (opcional):**

1. En `.env.local` agrega `DEMO_CONTRASENIA` con una contraseña que cumpla las reglas (mínimo 10 caracteres, con
   mayúscula, minúscula y número). Es la contraseña de todos los usuarios de demostración; no la escribas en el código.
2. Ejecuta `npm run sembrar:usuarios`. Crea 2 recepcionistas (`recepcion1@ponceano.test` y
   `recepcion2@ponceano.test`) y 15 clientes (`cliente01@ponceano.test` … `cliente15@ponceano.test`). Se puede
   ejecutar varias veces: salta los que ya existen.
3. Después, ejecuta la migración `005_reservas_demo_clientes.sql` (ver [Migraciones](#migraciones)).

## Tecnologías utilizadas

| Tecnología | Para qué se usa |
| --- | --- |
| [Next.js 16](https://nextjs.org/) (App Router, JavaScript) | Rutas, páginas y API |
| [React 19](https://react.dev/) | Interfaz del panel |
| [Supabase](https://supabase.com/) (PostgreSQL + Auth) | Base de datos y autenticación |
| [ESLint](https://eslint.org/) | Revisión del código |

## Arquitectura MVC

| Capa | Dónde |
| --- | --- |
| Modelo | Supabase, accedido solo desde el servidor (`backend/supabase/`, `backend/modelo/`) |
| Vista | `frontend/paginas/` |
| Controlador | `backend/controladores/` |
| Core (cálculo de precio) | `backend/core/` |
| Validaciones (funciones puras) | `backend/validaciones/` |

El código está dividido en dos carpetas: `backend/` (lógica que corre solo en el servidor) y `frontend/` (pantallas,
componentes y estilos). La carpeta `app/` es obligatoria en Next.js para definir las rutas: cada archivo de ahí tiene
una sola línea que apunta a su controlador (`app/api/**/route.js`) o a su pantalla (`**/page.js`).

## El Core: cómo se calcula el precio

El Core es el módulo que decide cuánto cuesta una reserva. Está en `backend/core/calcularPrecio.js` y es una
**función pura**: no lee la base de datos ni la hora del servidor. `backend/core/servicioPrecio.js` le entrega las
tarifas, dos historiales de demanda, las reglas de fidelidad y los datos del cliente (reservas previas, confirmadas
desde el último sello y días de anticipación). Los parámetros (umbrales, ajustes y
rangos) están en `backend/configuracion.js`.

El cálculo tiene **4 etapas** y **5 comparaciones**:

```
ETAPA 1  Reglas de tarifas       subtotal = base × (1 + recargos)            comparaciones 1 y 2
ETAPA 2  Historial               ajustado = subtotal × (1 + ajuste)          comparaciones 3 y 4
ETAPA 3  Rango publicado         acotado  = ajustado limitado al rango de su franja
ETAPA 4  Beneficios del cliente  precio   = acotado × (1 − mayor descuento)  comparación 5
```

1. **Reglas de tarifas** (`tarifas.forEach`): se compara la hora contra cada **franja horaria** (comparación 1), y
   el día de la semana y la fecha contra las reglas de **calendario** (comparación 2). Los recargos se suman.
2. **Historial** (`historiales.forEach`): la ocupación del mismo bloque se clasifica en Alta (≥ 70 %), Normal, Baja
   (≤ 25 %) o Sin datos, en el **historial antiguo** (3 años, misma temporada; comparación 3) y en el **historial
   actual** (últimas 8 semanas; comparación 4). Solo si **ambos coinciden** se ajusta el precio: +5 % o +10 % (muy
   alta, promedio ≥ 85 %), y −5 % o −12.5 % (muy baja, promedio ≤ 15 %). Si no coinciden o falta un historial, no
   hay ajuste.
3. **Rango publicado:** el precio se limita al rango de su franja: Mañana $35–$40, Tarde $38–$45, Noche $45–$50
   (hasta $55 solo con demanda muy alta).
4. **Beneficios del cliente** (`reglasCliente.forEach`, comparación 5): una regla aplica si está activa, vigente en
   la fecha de la reserva y el cliente cumple su condición (3 confirmadas desde el último sello, primera reserva, 7
   días de anticipación u horario de baja demanda según la etapa 2). Se aplica **solo el mayor** descuento, después
   del rango; por eso un cliente puede pagar menos que el mínimo publicado. Con "Sin cliente" no hay beneficios.

Todo se calcula con enteros (centavos y milésimas) y se redondea **una sola vez**, al final, a 2 decimales con la
mitad hacia arriba. La explicación detallada, con números de línea y una guía de demostración, está en
[docs/core.md](docs/core.md).

> Los datos históricos son **simulados** para la demostración.

### Tipos de tarifa

| Tipo | Qué guarda | Cómo se escribe el valor |
| --- | --- | --- |
| Tarifa base | Precio por hora | Dólares (ej. `40`) |
| Franja horaria | Hora de inicio y de fin | Porcentaje de recargo (ej. `25`) |
| Día de la semana | Un día (domingo a sábado) | Porcentaje de recargo |
| Fecha especial | Una fecha (ej. un feriado) | Porcentaje de recargo |

En el panel, los porcentajes se escriben con máximo 1 decimal (ej. `12.5`) y el servidor los guarda como decimal
(`0.125`). La tarifa base lleva máximo 2 decimales. El antiguo tipo "Cliente frecuente" se retiró: lo reemplaza la
regla de cliente "Tarjeta de sellos".

### Reglas de cliente

| Tipo | Parámetro | Regla inicial |
| --- | --- | --- |
| Tarjeta de sellos | Cada N reservas confirmadas (1 a 50) | −15 % cada 3 reservas |
| Bienvenida | — | −10 % en la primera reserva |
| Reserva anticipada | Días de anticipación (1 a 365) | −5 % con 7 días o más |
| Horario valle | — | −10 % con demanda baja o muy baja |

El descuento se escribe en porcentaje (0.1 a 50, máximo 1 decimal). Solo puede haber una regla activa por tipo, el
tipo no cambia al editar y una regla que ya se aplicó en reservas no se borra: se desactiva.

### Ejemplo con las tarifas del negocio

Base $40; Día 08:00–17:59 (0 %); Hora pico 18:00–21:59 (+25 %); Noche 22:00–23:59 (+12.5 %); Sábado (+10 %);
Feriado 2026-11-02 (+20 %). Reglas de cliente: las 4 iniciales.

| Reserva | Cálculo | Precio |
| --- | --- | --- |
| Lunes 2026-11-09, 10:00 | 40 | $40.00 |
| Lunes 2026-11-09, 19:00 | 40 × 1.25 | $50.00 |
| Lunes 2026-11-09, 22:00 | 40 × 1.125 | $45.00 |
| Sábado 2026-11-07, 10:00 | 40 × 1.10 = 44 → máximo de la mañana | $40.00 |
| Sábado 2026-11-07, 19:00 | 40 × 1.35 = 54 → máximo de la noche | $50.00 |
| Sábado 19:00 con demanda muy alta | 54 × 1.10 = 59.40 → máximo alto | $55.00 |
| Lunes 22:00 con demanda alta | 45 × 1.05 | $47.25 |
| Lunes 09:00 con demanda muy baja | 40 × 0.875 | $35.00 |
| Lunes 2026-11-30, 10:00, primera reserva del cliente | 40 × 0.90 (bienvenida) | $36.00 |
| Lunes 10:00, 3 sellos y 9 días de anticipación | gana el mayor: 40 × 0.85 | $34.00 |
| Sábado 2026-12-05, 19:00, 7 días de anticipación | 54 → 50 × 0.95 | $47.50 |
| Sábado 19:00, demanda muy alta y 3 sellos | 55 × 0.85 | $46.75 |
| Lunes 09:00, demanda muy baja (horario valle) | 35 × 0.90 | $31.50 |

Sin historial (o con historiales que no coinciden) no hay ajuste por demanda.

### Migraciones

Se ejecutan a mano en el SQL Editor de Supabase, **en este orden**:

1. `supabase/migraciones/001_historial_reservas.sql`: crea la tabla `historialReservas` (3 años de reservas
   simuladas) y la vista `ocupacionHistorica`. Sin ella, no se puede calcular ningún precio.
2. `supabase/migraciones/002_reservas_recientes_demo.sql`: antes, cambia `CORREO-CLIENTE-DEMO` por el correo de un
   usuario con rol Cliente. Crea reservas confirmadas desde el 2026-11-01 hasta ayer, a nombre de ese cliente
   (alimentan el historial actual y cuentan para la tarjeta de sellos de ese cliente).
3. `supabase/migraciones/003_reglas_cliente.sql`: crea `tiposReglaCliente`, `reglasCliente` (con las 4 reglas
   iniciales) y las columnas `reglaClienteId` y `descuento` en `reservas`. Se ejecuta **antes** de desplegar el
   código nuevo, que ya lee esas tablas.
4. `supabase/migraciones/004_retirar_cliente_frecuente.sql`: borra las tarifas y el tipo `CLIENTE_FRECUENTE`. Se
   ejecuta **después** de desplegar el código nuevo en producción, que ya ignora esas tarifas. Si se ejecuta antes, el
   sitio en producción (código viejo) pierde el descuento de cliente frecuente.
5. `supabase/migraciones/005_reservas_demo_clientes.sql` (opcional): se ejecuta **después** de
   `npm run sembrar:usuarios`. Crea reservas confirmadas pasadas, repartidas de forma desigual entre los clientes
   `@ponceano.test` (frecuentes, con pocas y nuevos), y reservas futuras pendientes y confirmadas para los próximos 14
   días. Cuentan para el historial reciente y para el reporte de ingresos. Al final del archivo está, comentado, el SQL
   para borrarlas.

### Reglas que protegen el cálculo

- No se puede eliminar la tarifa base ni la última regla de cada grupo (franja o calendario); así
  siempre hay algo contra lo que comparar.
- Las franjas horarias no pueden cruzarse, y no se repiten ni el día de la semana ni la fecha especial.
- El precio de una reserva lo calcula siempre el servidor; el que envíe el navegador se ignora.
- Los rangos publicados están en un solo lugar (`RANGOS_PRECIO`), que usan el Core y la sección "Tarifas estándar".

## Horario de la cancha

Bloques de 1 hora, con inicio de 08:00 a 23:00, en la zona horaria `America/Guayaquil`. Se pueden cambiar en
`backend/configuracion.js`. No se puede reservar en fechas pasadas ni en bloques que ya empezaron, y un mismo horario no
admite dos reservas activas.

## Roles

| Acción | Administrador | Recepcionista | Cliente |
| --- | :---: | :---: | :---: |
| Tarifas, reglas de cliente y usuarios | ✔ | — | — |
| Reporte de ingresos | ✔ | — | — |
| Reservas (crear, confirmar, cancelar) y calculadora, con todas las reglas de cliente evaluadas y su motivo | ✔ | ✔ | — |
| Agenda semanal con pendientes y confirmadas (solo lectura; se confirma desde la lista del día) | ✔ | ✔ | — |
| Crear su cuenta en `/registro` | — | — | ✔ |
| Ver la semana y el día (libre, ocupado, pasado y sus propias reservas), reservar para sí mismo, ver sus reservas y cancelar sus pendientes | — | — | ✔ |
| Ver "Reserva confirmada" y el aviso de pago en la cancha | — | — | ✔ |
| Ver sus beneficios (sellos, reglas activas y descuento aplicado), sin datos de demanda | — | — | ✔ |

Al iniciar sesión, el personal entra a `/admin` y el cliente a `/reservar`. Los clientes crean su cuenta en
`/registro` (o los crea el administrador desde **Usuarios**). El personal (administradores y recepcionistas) solo lo
crea el administrador.

El rol se lee siempre de la tabla `usuarios`, nunca del navegador. Un administrador no puede eliminarse ni quitarse
el rol a sí mismo, y no se puede eliminar ni degradar al último administrador.

## Seguridad

- Sesión validada en el servidor y respuestas 401/403 en cada ruta de la API.
- Validación completa en el servidor; solo se guardan los campos aprobados.
- Control de `Origin` en todas las escrituras (defensa contra CSRF).
- La llave secreta solo existe en código de servidor; el navegador nunca habla directo con Supabase.
- En las rutas del cliente (`/api/mis-reservas`), el dueño de la reserva es siempre el usuario de la sesión: se
  ignora cualquier `clienteId`, `precio`, `estado` o `rol` que mande el navegador.
- Si un cliente intenta cancelar una reserva ajena recibe 404 (igual que si no existiera), para no revelar reservas
  de otras personas.
- El reporte de ingresos solo responde al administrador (403 para los demás roles).
- El cliente recibe del cálculo de precio **solo** `{ precio, beneficio }`: el desglose, el historial, el rango y las
  reglas evaluadas (datos del negocio) se filtran en el servidor, no solo en la pantalla.
- `GET /api/mis-beneficios` usa siempre el cliente de la sesión, nunca un id enviado por el navegador, y no devuelve
  ocupaciones ni datos del historial.
- El precio, el descuento y la regla aplicada los decide siempre el servidor; se ignora cualquier `precio`,
  `descuento`, `reglaClienteId` o `estado` que envíe el navegador.
- Las rutas de reglas de cliente (`/api/reglas-cliente`, `/api/tipos-regla-cliente`) solo responden al
  administrador. Los errores de la base de datos nunca se muestran: borrar una regla ya usada responde 409.
- **Recuperación de contraseña:**
  - `POST /api/auth/recuperar` responde siempre el mismo mensaje, exista o no el correo, para que nadie pueda
    averiguar qué correos tienen cuenta (sin enumeración de usuarios).
  - El enlace del correo se arma con `SITIO_URL` y no con la cabecera `Host`, que el navegador puede falsificar
    para que el enlace apunte a otro sitio.
  - `/auth/confirmar` redirige siempre a un destino fijo (`/nueva-contrasenia` o el login): no acepta un destino en
    la URL, así que no sirve para redirigir a otro sitio (sin open redirect).
  - Al guardar la contraseña nueva se cierra la sesión: hay que entrar con la contraseña nueva y no queda viva la
    sesión temporal de recuperación.
- **Registro del cliente:**
  - Lo hace el servidor con la llave secreta (`auth.admin.createUser`); el registro público de Supabase sigue
    desactivado.
  - El rol es siempre `CLIENTE`: se escribe en el servidor y se ignora cualquier `rol` que envíe el navegador.
  - Campo trampa (honeypot) `sitioWeb`, oculto para las personas: si llega con texto, se responde como si todo saliera
    bien y no se crea nada.
  - Mismas validaciones que el panel de usuarios, y la cuenta de Auth y la fila de `usuarios` se crean juntas, con
    rollback.
- **Calendario semanal** (`GET /api/reservas/semana`): al cliente, una reserva ajena le llega solo como `OCUPADO`,
  sin `clienteId`, nombre, código ni precio. Solo sus propias reservas llevan su estado.
- Los usuarios de demostración usan el dominio reservado `.test` y su contraseña sale de `DEMO_CONTRASENIA`
  (`.env.local`): no está en el repositorio.
- `historialReservas`, `ocupacionHistorica`, `tiposReglaCliente` y `reglasCliente` no tienen permisos para `anon` ni `authenticated`: solo el servidor las
  lee, con la llave secreta.

## Revisión del código

```bash
npm run lint
npm run build
npm test
```

## Autor

<table>
  <tr>
    <td align="center">
      <a href="https://github.com/Isaiahontaneda">
        <img src="https://github.com/Isaiahontaneda.png" width="115" alt="Foto de perfil de Isaiah Ontaneda"><br>
        <sub>Isaiah Ontaneda</sub>
      </a>
    </td>
  </tr>
</table>
