-- =====================================================================
-- Ponceano Soccer — Historial de reservas (datos SIMULADOS de demostración)
-- Ejecutar completo en Supabase → SQL Editor.
--
-- Qué crea:
--   1. Tabla "historialReservas": reservas de los 3 años antes del sistema
--      (01-11-2023 al 31-10-2026). Son datos GENERADOS, no reales.
--   2. Datos generados con patrones (temporada, día, franja) y precios
--      entre $35 y $55.
--   3. Vista "ocupacionHistorica": ocupación y precio promedio por
--      día de la semana + hora + temporada (lo que leerá el Core).
--
-- Se puede volver a ejecutar: borra y regenera la tabla y la vista.
-- Gracias a setseed(), siempre genera exactamente los mismos datos.
-- =====================================================================

drop view if exists "ocupacionHistorica";
drop table if exists "historialReservas";

-- ---------------------------------------------------------------------
-- 1. Tabla
-- ---------------------------------------------------------------------
-- Llave primaria (fecha, horaInicio): un bloque solo puede reservarse una vez.
-- No hay columna id ni secuencia: no hace falta.
create table "historialReservas" (
  "fecha"      date         not null,
  "horaInicio" time         not null,
  "precio"     numeric(7,2) not null,
  primary key ("fecha", "horaInicio"),
  constraint "historialReservas_bloque_valido"
    check ("horaInicio" between time '08:00' and time '23:00'
           and extract(minute from "horaInicio") = 0
           and extract(second from "horaInicio") = 0),
  constraint "historialReservas_precio_rango"
    check ("precio" between 35 and 55),
  constraint "historialReservas_antes_del_sistema"
    check ("fecha" between date '2023-11-01' and date '2026-10-31')
);

comment on table "historialReservas" is
  'Reservas de los 3 años anteriores al sistema. DATOS SIMULADOS para demostración.';

-- Igual que las otras tablas: RLS activado, sin políticas.
-- Solo el servidor (secret key) puede leerla.
alter table "historialReservas" enable row level security;
revoke all on table "historialReservas" from anon, authenticated;

-- ---------------------------------------------------------------------
-- 2. Datos generados
-- ---------------------------------------------------------------------
-- Semilla fija: mismos datos en cada ejecución (demostración repetible).
select setseed(0.42);

insert into "historialReservas" ("fecha", "horaInicio", "precio")
with bloques as (
  select
    d::date                              as fecha,
    h                                    as hora,
    extract(isodow from d)::int          as dia,       -- 1 = lunes ... 7 = domingo
    extract(month  from d)::int          as mes
  from generate_series(date '2023-11-01', date '2026-10-31', interval '1 day') as d
  cross join generate_series(8, 23) as h               -- bloques 08:00 a 23:00
),
probabilidades as (
  select
    fecha, hora, dia, mes,
    -- Probabilidad base según franja y día
    case
      -- Mañana (08:00–11:00): muy baja
      when hora < 12 then
        case when dia in (6, 7)    then 0.30           -- sábado y domingo
             when dia in (2, 4, 5) then 0.15           -- martes, jueves, viernes
             else 0.10 end                             -- lunes, miércoles
      -- Tarde (12:00–17:00): media
      when hora < 18 then
        case when dia in (6, 7)    then 0.50
             when dia in (2, 4, 5) then 0.35
             else 0.30 end
      -- Noche (18:00–23:00): alta en martes, jueves, viernes, sábado y domingo
      else
        case when dia in (2, 4, 5, 6, 7) then 0.85
             else 0.45 end
    end
    *
    -- Temporada: invierno (época lluviosa, diciembre a mayo) más ocupación
    case when mes in (12, 1, 2, 3, 4, 5) then 1.15 else 0.85 end
    as probabilidad
  from bloques
),
ocupados as (
  select * from probabilidades
  where random() < least(probabilidad, 0.95)           -- tope de 95 %
)
select
  fecha,
  make_time(hora, 0, 0),
  -- Precio = base del año × (1 + recargo de franja + recargo de sábado)
  least(55, greatest(35, round(
    case
      when fecha < date '2024-11-01' then 35          -- año 1
      when fecha < date '2025-11-01' then 38          -- año 2
      else 40                                         -- año 3
    end
    * (1
       + case when hora between 18 and 21 then 0.25   -- hora pico
              when hora >= 22             then 0.125  -- noche
              else 0 end                              -- día
       + case when dia = 6 then 0.10 else 0 end       -- sábado
      ), 2)))
from ocupados;

-- ---------------------------------------------------------------------
-- 3. Vista para el Core
-- ---------------------------------------------------------------------
-- Ocupación = bloques ocupados / días de ese tipo en esa temporada.
-- diaSemana usa la MISMA convención que el Core: 0 = domingo ... 6 = sábado.
-- security_invoker: la vista respeta los permisos de quien la consulta
-- (sin esto, una vista en Postgres podría saltarse RLS).
create view "ocupacionHistorica" with (security_invoker = true) as
with dias as (
  select
    extract(dow from d)::int as "diaSemana",
    case when extract(month from d) in (12, 1, 2, 3, 4, 5)
         then 'INVIERNO' else 'VERANO' end as "temporada",
    count(*) as "diasPosibles"
  from generate_series(date '2023-11-01', date '2026-10-31', interval '1 day') as d
  group by 1, 2
),
reservas as (
  select
    extract(dow from "fecha")::int as "diaSemana",
    case when extract(month from "fecha") in (12, 1, 2, 3, 4, 5)
         then 'INVIERNO' else 'VERANO' end as "temporada",
    "horaInicio",
    count(*)                  as "reservas",
    round(avg("precio"), 2)   as "precioPromedio"
  from "historialReservas"
  group by 1, 2, 3
)
select
  r."diaSemana",
  r."horaInicio",
  r."temporada",
  d."diasPosibles",
  r."reservas",
  round(r."reservas"::numeric / d."diasPosibles", 4) as "ocupacion",   -- 0.8650 = 86.5 %
  r."precioPromedio"
from reservas r
join dias d using ("diaSemana", "temporada");

revoke all on table "ocupacionHistorica" from anon, authenticated;

-- ---------------------------------------------------------------------
-- 4. Verificación (revisa los resultados abajo en el SQL Editor)
-- ---------------------------------------------------------------------
-- Total de filas y rango de precios
select count(*) as total_reservas,
       min("precio") as precio_minimo,
       max("precio") as precio_maximo,
       min("fecha")  as desde,
       max("fecha")  as hasta
from "historialReservas";