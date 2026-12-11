create sequence portal_orden;

create table evaluaciones (
  id text primary key,
  orden bigint not null default nextval('portal_orden'),
  datos jsonb not null,
  folio text generated always as (datos ->> 'folio') stored,
  canal text generated always as (datos ->> 'canal') stored,
  agente_id text generated always as (datos ->> 'agenteId') stored,
  analista_id text generated always as (datos ->> 'analistaId') stored,
  fecha_evaluacion text generated always as (datos ->> 'fechaEvaluacion') stored,
  actualizado_en timestamptz not null default now()
);
create index evaluaciones_agente on evaluaciones (agente_id);
create index evaluaciones_folio on evaluaciones (folio);

create table documentos (
  id text primary key,
  orden bigint not null default nextval('portal_orden'),
  datos jsonb not null,
  folio text generated always as (datos ->> 'folio') stored,
  tipo text generated always as (datos ->> 'tipo') stored,
  agente_id text generated always as (datos ->> 'agenteId') stored,
  evaluacion_id text generated always as (datos ->> 'evaluacionId') stored,
  actualizado_en timestamptz not null default now()
);
create index documentos_agente on documentos (agente_id);

create table agentes (
  id text primary key,
  orden bigint not null default nextval('portal_orden'),
  datos jsonb not null,
  nombre text generated always as (datos ->> 'nombre') stored,
  canal text generated always as (datos ->> 'canal') stored,
  actualizado_en timestamptz not null default now()
);

create table analistas (
  id text primary key,
  orden bigint not null default nextval('portal_orden'),
  datos jsonb not null,
  nombre text generated always as (datos ->> 'nombre') stored,
  actualizado_en timestamptz not null default now()
);

create table seguimientos (
  id text primary key,
  orden bigint not null default nextval('portal_orden'),
  datos jsonb not null,
  actualizado_en timestamptz not null default now()
);

create table actividad (
  id text primary key,
  orden bigint not null default nextval('portal_orden'),
  datos jsonb not null,
  fecha text generated always as (datos ->> 'fecha') stored,
  por text generated always as (datos ->> 'por') stored,
  accion text generated always as (datos ->> 'accion') stored,
  actualizado_en timestamptz not null default now()
);

create table portal_general (
  clave text primary key,
  datos jsonb not null,
  actualizado_en timestamptz not null default now()
);

create table operaciones (
  id bigserial primary key,
  rev integer not null,
  op_id text not null,
  op text not null,
  por text,
  fecha timestamptz not null default now(),
  payload jsonb
);
create index operaciones_rev on operaciones (rev);