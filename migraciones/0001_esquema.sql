-- =====================================================================
-- El Cuaderno de Isley — migración 0001: tablas, vistas de campos calculados.
-- Basada en datos/esquema_referencia.sql (probado contra los datos reales).
-- Cambio respecto de la referencia: hoy_local() usa America/Guayaquil.
-- Idempotente. Funciona en Postgres 17 (Supabase) y en PGlite.
-- =====================================================================

-- ---------- Tipos enumerados (listas desplegables de Airtable) ----------
do $$ begin
  create type moneda as enum ('Pesos', 'Dólares');
exception when duplicate_object then null; end $$;

do $$ begin
  create type cuaderno as enum ('Isley', 'Antony', 'Luis', 'Antony y Gabriela', 'Yordan');
exception when duplicate_object then null; end $$;

do $$ begin
  create type estado_prestamo as enum ('✅Prestamo Activo', '💸Préstamo Cerrado', '⌛Préstamo Suspendido');
exception when duplicate_object then null; end $$;

-- ---------- Utilidades ----------
-- "Hoy" en la zona horaria del negocio (Ecuador, UTC-5). Equivale a TODAY() de Airtable.
create or replace function hoy_local() returns date
language sql stable as $$
  select (now() at time zone 'America/Guayaquil')::date
$$;

-- ---------- Tablas ----------
create table if not exists clientes (
  id           bigint generated always as identity primary key,
  airtable_id  text unique,
  nombre       text not null default '',
  creado_en    timestamptz not null default now()
);

create table if not exists cuentas (
  id               bigint generated always as identity primary key,
  airtable_id      text unique,
  cliente_id       bigint references clientes(id) on delete restrict,
  prestamo         numeric(14,2) not null check (prestamo >= 0),
  fecha_prestamo   date not null,
  moneda           moneda,
  cuaderno         cuaderno,
  estado_prestamo  estado_prestamo,
  creado_en        timestamptz not null default now()
);
create index if not exists cuentas_cliente_idx on cuentas(cliente_id);
create index if not exists cuentas_estado_idx  on cuentas(estado_prestamo);
create index if not exists cuentas_cuaderno_idx on cuentas(cuaderno);

create table if not exists pagos_mensuales (
  id          bigint generated always as identity primary key,
  airtable_id text unique,
  cuenta_id   bigint references cuentas(id) on delete cascade,
  fecha_pago  date not null,
  pagado      boolean not null default false,
  notas       text,
  creado_en   timestamptz not null default now()
);
create index if not exists pagos_cuenta_idx on pagos_mensuales(cuenta_id);
create index if not exists pagos_fecha_idx  on pagos_mensuales(fecha_pago);

-- ---------- Vistas: campos calculados (fórmulas, lookups, rollups) ----------
create or replace view v_pagos with (security_invoker = true) as
select
  p.id,
  p.airtable_id,
  p.cuenta_id,
  p.fecha_pago,
  p.pagado,
  p.notas,
  p.creado_en,
  c.cliente_id,
  cl.nombre                                   as cliente_nombre,
  round(c.prestamo * 0.12, 2)                 as interes,
  c.estado_prestamo                           as estado_prestamo,
  c.moneda                                    as moneda,
  case
    when p.pagado then 'Pagado'
    when hoy_local() > p.fecha_pago then 'Atrasado'
    else 'Al día'
  end                                         as estado_pago,
  trim(coalesce(cl.nombre, '') || ' ' || coalesce(to_char(c.fecha_prestamo, 'DD/MM/YYYY'), '')) as cuenta_registro
from pagos_mensuales p
left join cuentas  c  on c.id = p.cuenta_id
left join clientes cl on cl.id = c.cliente_id;

create or replace view v_cuentas with (security_invoker = true) as
select
  c.id,
  c.airtable_id,
  c.cliente_id,
  cl.nombre                                   as cliente_nombre,
  c.prestamo,
  c.fecha_prestamo,
  c.moneda,
  c.cuaderno,
  c.estado_prestamo,
  c.creado_en,
  trim(coalesce(cl.nombre, '') || ' ' || coalesce(to_char(c.fecha_prestamo, 'DD/MM/YYYY'), '')) as registro,
  round(c.prestamo * 0.12, 2)                 as interes_auto,
  coalesce(d.debe, 0)                         as debe_intereses,
  coalesce(d.n_pagos, 0)                      as n_pagos,
  d.proximo_pago
from cuentas c
left join clientes cl on cl.id = c.cliente_id
left join lateral (
  select
    sum(vp.interes) filter (where not vp.pagado and vp.estado_pago = 'Atrasado') as debe,
    count(*)                                                                   as n_pagos,
    min(vp.fecha_pago) filter (where not vp.pagado)                            as proximo_pago
  from v_pagos vp
  where vp.cuenta_id = c.id
) d on true;

create or replace view v_clientes with (security_invoker = true) as
select
  k.id,
  k.airtable_id,
  k.nombre,
  k.creado_en,
  coalesce(a.capital, 0)                              as capital_prestado,
  coalesce(a.intereses, 0)                            as intereses_sumados,
  coalesce(a.capital, 0) + coalesce(a.intereses, 0)   as total,
  coalesce(a.n_cuentas, 0)                            as n_cuentas,
  coalesce(a.n_activas, 0)                            as n_cuentas_activas
from clientes k
left join lateral (
  select
    sum(vc.prestamo) filter (where vc.estado_prestamo = '✅Prestamo Activo') as capital,
    sum(vc.debe_intereses)                                                as intereses,
    count(*)                                                              as n_cuentas,
    count(*) filter (where vc.estado_prestamo = '✅Prestamo Activo')        as n_activas
  from v_cuentas vc
  where vc.cliente_id = k.id
) a on true;

create or replace view v_tablero_cuadernos with (security_invoker = true) as
select
  vc.moneda,
  vc.cuaderno,
  count(*)                             as prestamos_activos,
  coalesce(sum(vc.prestamo), 0)        as prestado,
  coalesce(sum(vc.interes_auto), 0)    as interes_mensual,
  coalesce(sum(vc.debe_intereses), 0)  as deben_de_intereses
from v_cuentas vc
where vc.estado_prestamo = '✅Prestamo Activo'
group by vc.moneda, vc.cuaderno;

-- ---------- Seguridad ----------
-- RLS activado sin políticas para anon/authenticated: nadie lee por la API pública de Supabase.
alter table clientes        enable row level security;
alter table cuentas         enable row level security;
alter table pagos_mensuales enable row level security;
