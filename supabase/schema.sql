-- LimonRoto · Base de datos
-- Pega todo este archivo en Supabase → SQL Editor → New query → Run.
-- Se puede ejecutar más de una vez sin problema.

create table if not exists pedidos (
  id              uuid primary key default gen_random_uuid(),
  cliente         text not null,
  telefono        text,
  cantidad        integer not null default 1 check (cantidad > 0),
  entrega         text not null default 'retiro' check (entrega in ('retiro','domicilio')),
  direccion       text,
  precio_unitario numeric(10,2) not null,
  pagado          boolean not null default false,
  recibio         smallint check (recibio in (1,2)),      -- quién recibió el Bizum
  fecha_pedido    date not null default current_date,
  fecha_entrega   date,
  estado          text not null default 'pendiente'
                  check (estado in ('pendiente','listo','entregado','cancelado')),
  notas           text,
  created_at      timestamptz not null default now()
);

create table if not exists gastos (
  id          uuid primary key default gen_random_uuid(),
  fecha       date not null default current_date,
  monto       numeric(10,2) not null check (monto >= 0),
  descripcion text,
  categoria   text not null default 'Ingredientes',
  pago        smallint check (pago in (1,2)),             -- quién pagó el gasto
  created_at  timestamptz not null default now()
);

create table if not exists ajustes (
  id    integer primary key default 1 check (id = 1),
  datos jsonb not null default '{}'::jsonb
);
insert into ajustes (id) values (1) on conflict (id) do nothing;

-- Seguridad: solo usuarios con sesión iniciada (ustedes dos) pueden leer y escribir.
alter table pedidos enable row level security;
alter table gastos  enable row level security;
alter table ajustes enable row level security;

drop policy if exists socios on pedidos;
drop policy if exists socios on gastos;
drop policy if exists socios on ajustes;
create policy socios on pedidos for all to authenticated using (true) with check (true);
create policy socios on gastos  for all to authenticated using (true) with check (true);
create policy socios on ajustes for all to authenticated using (true) with check (true);

-- Permisos de la API para usuarios con sesión iniciada
-- (necesario si el proyecto se creó sin "Grant API access to new tables automatically").
grant usage on schema public to authenticated;
grant select, insert, update, delete on pedidos, gastos, ajustes to authenticated;
