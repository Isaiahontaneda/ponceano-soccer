-- =============================================================================================
-- 005 — Reservas de DEMOSTRACIÓN para los clientes @ponceano.test
--
-- Se ejecuta a mano en el SQL Editor de Supabase, DESPUÉS de crear los usuarios con
--   npm run sembrar:usuarios
-- Si no hay clientes @ponceano.test, el script se detiene con un mensaje claro.
--
-- Qué inserta (con semilla fija, así el resultado se repite igual cada vez):
--   1. Reservas pasadas CONFIRMADAS, desde el 2026-11-01 hasta ayer (hora de Ecuador), en bloques libres. Repartidas de forma
--      DESIGUAL a propósito: unos clientes frecuentes (muchas), otros con 1 a 3 y otros nuevos (ninguna).
--      Así se demuestran la tarjeta de sellos y la bienvenida con clientes distintos.
--   2. Reservas futuras en los próximos 14 días: algunas PENDIENTES (para que el recepcionista las confirme
--      en la demostración) y algunas CONFIRMADAS. Ningún cliente pasa de 3 pendientes
--      (MAX_PENDIENTES_POR_CLIENTE en backend/configuracion.js).
--
-- Reparto por cliente (en orden de correo: cliente01, cliente02, ...):
--   cliente   pasadas  pendientes  futuras confirmadas   para demostrar
--   01        14       2           1                     frecuente
--   02        12       1           1                     frecuente
--   03        10       1           0                     frecuente
--   04         8       0           1
--   05         6       1           0
--   06         5       0           1
--   07         4       1           0
--   08         3       0           0                     tarjeta de sellos justa (3 confirmadas)
--   09         2       1           0                     le falta 1 sello
--   10         2       0           0
--   11         1       0           0
--   12         1       0           0
--   13 a 15    0       0           0                     nuevos: bienvenida
--
-- SIMPLIFICACIÓN de los datos de demostración: el precio sale de las tarifas actuales de la tabla "tarifas"
-- (base + franja + día de la semana + fecha especial) limitado al rango publicado NORMAL de su franja, sin
-- ajuste histórico y sin beneficios del cliente ("reglaClienteId" null y "descuento" 0).
--
-- ⚠ Estas reservas cuentan para el historial reciente (comparación 4) y para el reporte de ingresos de
--   noviembre y diciembre. Es lo esperado: son datos de demostración.
--
-- Se puede ejecutar varias veces sin duplicar: si los clientes de demostración ya tienen reservas, no
-- inserta nada (para volver a generarlas, usa primero el bloque de borrado del final). Además, cada
-- inserción usa "on conflict do nothing" para no chocar con reservas reales ni con el índice de horario único.
-- =============================================================================================

do $$
declare
  total_clientes integer;
  -- "Hoy" en la zona del negocio: la base trabaja en UTC y por la noche ya sería mañana.
  hoy date := (now() at time zone 'America/Guayaquil')::date;
begin
  select count(*) into total_clientes
  from "usuarios"
  where "correo" like '%@ponceano.test' and "rol" = 'CLIENTE';

  if total_clientes = 0 then
    raise exception 'No hay clientes de demostración (correo @ponceano.test con rol CLIENTE). Ejecuta primero "npm run sembrar:usuarios" en local.';
  end if;

  if exists (
    select 1
    from "reservas" r
    join "usuarios" u on u."id" = r."clienteId"
    where u."correo" like '%@ponceano.test'
  ) then
    raise notice 'Los clientes de demostración ya tienen reservas: no se inserta nada. Para regenerarlas, ejecuta primero el bloque de borrado del final.';
    return;
  end if;

  perform setseed(0.5); -- semilla fija: mismas reservas en cada ejecución

  -- Un solo INSERT con CTE: en PL/pgSQL la variable "hoy" no se sustituye dentro de CREATE TABLE AS.
  insert into "reservas" ("codigo", "fecha", "horaInicio", "estado", "precio", "clienteId", "reglaClienteId", "descuento")
  with reparto as (
    -- El reparto de arriba (n = posición del cliente por correo).
    select c."id" as cliente_id, v.n, v.pasadas, v.pendientes, v.confirmadas
    from (
      select "id", row_number() over (order by "correo") as n
      from "usuarios"
      where "correo" like '%@ponceano.test' and "rol" = 'CLIENTE'
    ) c
    join (values
      (1, 14, 2, 1), (2, 12, 1, 1), (3, 10, 1, 0), (4, 8, 0, 1), (5, 6, 1, 0),
      (6, 5, 0, 1),  (7, 4, 1, 0),  (8, 3, 0, 0),  (9, 2, 1, 0), (10, 2, 0, 0),
      (11, 1, 0, 0), (12, 1, 0, 0), (13, 0, 0, 0), (14, 0, 0, 0), (15, 0, 0, 0)
    ) as v(n, pasadas, pendientes, confirmadas) on v.n = c.n
  ),
  tramos as (
    -- Cada cliente recibe un tramo seguido de bloques barajados: dos clientes nunca piden el mismo bloque.
    select cliente_id, pasadas, pendientes, confirmadas,
      sum(pasadas) over (order by n) - pasadas as desde_pasadas,
      sum(pendientes + confirmadas) over (order by n) - (pendientes + confirmadas) as desde_futuras
    from reparto
  ),
  bloques as (
    -- Bloques libres (sin reserva activa) del pasado y de los próximos 14 días, barajados con la semilla.
    select
      d::date as fecha,
      h as hora,
      d::date < hoy as pasado,
      row_number() over (partition by d::date < hoy order by random()) as orden
    from generate_series(date '2026-11-01', hoy + 14, interval '1 day') as d
    cross join generate_series(8, 23) as h
    where d::date <> hoy -- hoy no: algunos bloques ya empezaron
      and not exists (
        select 1 from "reservas" r
        where r."fecha" = d::date
          and r."horaInicio" = make_time(h, 0, 0)
          and r."estado" <> 'CANCELADA'
      )
  ),
  elegidas as (
    -- Pasadas: CONFIRMADAS. Futuras: primero las pendientes del cliente y después sus confirmadas.
    select t.cliente_id, b.fecha, b.hora, false as pendiente
    from tramos t
    join bloques b
      on b.pasado and b.orden > t.desde_pasadas and b.orden <= t.desde_pasadas + t.pasadas
    union all
    select t.cliente_id, b.fecha, b.hora, b.orden <= t.desde_futuras + t.pendientes
    from tramos t
    join bloques b
      on not b.pasado
     and b.orden > t.desde_futuras
     and b.orden <= t.desde_futuras + t.pendientes + t.confirmadas
  )
  select
    -- R-AAAAMMDD-HHMM-XXXX, igual que en la 002; el sufijo sale de md5, con el alfabeto sin 0/O ni 1/I.
    'R-' || to_char(e.fecha, 'YYYYMMDD') || '-' || lpad(e.hora::text, 2, '0') || '00-' || (
      select string_agg(
        substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789',
               get_byte(decode(md5('demo5-' || e.fecha::text || '-' || e.hora::text), 'hex'), i) % 32 + 1, 1),
        '' order by i)
      from generate_series(0, 3) as i
    ),
    e.fecha,
    make_time(e.hora, 0, 0),
    (case when e.pendiente then 'PENDIENTE' else 'CONFIRMADA' end)::"estadoReserva",
    round(least(greatest(p.precio_tarifas, p.minimo), p.maximo), 2), -- rango publicado normal
    e.cliente_id,
    null,
    0
  from elegidas e
  cross join lateral (
    -- Precio con las tarifas actuales: base × (1 + franja + día de la semana + fecha especial).
    select
      (select t."valor" from "tarifas" t join "tiposTarifa" tt on tt."id" = t."tipoId"
        where tt."codigo" = 'BASE' order by t."id" limit 1)
      * (1
        + coalesce((select t."valor" from "tarifas" t join "tiposTarifa" tt on tt."id" = t."tipoId"
            where tt."codigo" = 'FRANJA_HORARIA'
              and make_time(e.hora, 0, 0) between t."horaInicio"::time and t."horaFin"::time
            order by t."id" limit 1), 0)
        + coalesce((select sum(t."valor") from "tarifas" t join "tiposTarifa" tt on tt."id" = t."tipoId"
            where (tt."codigo" = 'DIA_SEMANA' and t."diaSemana" = extract(dow from e.fecha)::int)
               or (tt."codigo" = 'FECHA_ESPECIAL' and t."fecha" = e.fecha)), 0)
      ) as precio_tarifas,
      case when e.hora < 12 then 35 when e.hora < 18 then 38 else 45 end as minimo,
      case when e.hora < 12 then 40 when e.hora < 18 then 45 else 50 end as maximo
  ) p
  on conflict do nothing; -- no choca con reservas reales ni con el índice de horario único

  raise notice 'Reservas de demostración insertadas para % clientes.', total_clientes;
end $$;

-- Verificación: reservas de los clientes de demostración por cliente y por estado.
select
  u."correo",
  count(*) filter (where r."estado" = 'CONFIRMADA' and r."fecha" < (now() at time zone 'America/Guayaquil')::date) as "confirmadasPasadas",
  count(*) filter (where r."estado" = 'CONFIRMADA' and r."fecha" >= (now() at time zone 'America/Guayaquil')::date) as "confirmadasFuturas",
  count(*) filter (where r."estado" = 'PENDIENTE') as "pendientes",
  count(*) filter (where r."estado" = 'CANCELADA') as "canceladas"
from "usuarios" u
left join "reservas" r on r."clienteId" = u."id"
where u."correo" like '%@ponceano.test' and u."rol" = 'CLIENTE'
group by u."correo"
order by u."correo";

-- =============================================================================================
-- BORRAR los datos de demostración (descomenta y ejecuta solo si los quieres quitar).
-- Borra TODAS las reservas de los clientes @ponceano.test (incluidas las que se hayan hecho a mano en la
-- demostración). NO borra las cuentas: esas se borran desde la pantalla Usuarios del panel o desde
-- Supabase → Authentication (y su fila en "usuarios").
-- =============================================================================================
-- delete from "reservas"
-- where "clienteId" in (select "id" from "usuarios" where "correo" like '%@ponceano.test');