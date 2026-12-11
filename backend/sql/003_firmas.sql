create table enlaces_firma (
  id uuid primary key,
  token_hash text not null unique,
  documento_id text not null,
  firmante text not null,
  creado_por text not null,
  creado_por_id uuid references usuarios (id) on delete set null,
  creado_en timestamptz not null default now(),
  vence_en timestamptz not null,
  usado_en timestamptz,
  revocado_en timestamptz,
  ip text,
  dispositivo text
);
create index enlaces_firma_documento on enlaces_firma (documento_id);

create table firmas_guardadas (
  usuario_id uuid primary key references usuarios (id) on delete cascade,
  img text not null,
  actualizado_en timestamptz not null default now()
);