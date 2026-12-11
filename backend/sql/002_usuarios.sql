create table usuarios (
  id uuid primary key,
  nombre text not null,
  correo text not null,
  rol text not null check (rol in ('admin', 'analista')),
  analista_id text,
  activo boolean not null default true,
  clave_hash text not null,
  debe_cambiar_clave boolean not null default true,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
create unique index usuarios_correo_unico on usuarios (lower(correo));

create table sesiones (
  token_hash text primary key,
  usuario_id uuid not null references usuarios (id) on delete cascade,
  creada_en timestamptz not null default now(),
  ultimo_uso timestamptz not null default now(),
  vence_en timestamptz not null,
  ip text,
  dispositivo text
);
create index sesiones_usuario on sesiones (usuario_id);

alter table operaciones add column usuario_id uuid;