-- =====================================================================
-- Migración 0002: usuarios y sesiones del inicio de sesión propio.
-- =====================================================================

create table if not exists usuarios (
  id          bigint generated always as identity primary key,
  usuario     text not null unique,
  nombre      text not null default '',
  clave_hash  text not null,
  activo      boolean not null default true,
  creado_en   timestamptz not null default now()
);

create table if not exists sesiones (
  id          bigint generated always as identity primary key,
  token_hash  text not null unique,
  usuario_id  bigint not null references usuarios(id) on delete cascade,
  expira_en   timestamptz not null,
  creado_en   timestamptz not null default now()
);
create index if not exists sesiones_usuario_idx on sesiones(usuario_id);
create index if not exists sesiones_expira_idx  on sesiones(expira_en);

alter table usuarios enable row level security;
alter table sesiones enable row level security;
