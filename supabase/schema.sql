-- Corazón de Papel · esquema para Supabase (Postgres)
--
-- Ejecuta este archivo una vez en el SQL Editor de tu proyecto de Supabase.
-- El servidor Node usa la service_role key, así que RLS queda activado sin políticas
-- públicas: el navegador nunca consulta la base directamente.

create table if not exists public.accounts (
  id            text primary key,
  email         text not null unique,
  salt          text not null,
  password_hash text not null,
  created_at    timestamptz not null default now()
);

create table if not exists public.gifts (
  id                   text primary key,
  token                text not null unique,
  account_id           text not null references public.accounts (id) on delete cascade,
  email                text not null,
  kind                 text not null default 'romantic',
  theme                text,
  template             text,
  to_name              text not null,
  from_name            text not null default '',
  headline             text not null default '',
  message              text not null default '',
  gift_date            text not null default '',
  place                text not null default '',
  photos               jsonb not null default '[]'::jsonb,
  music                text not null default '',
  status               text not null default 'review'
                         check (status in ('review', 'approved', 'rejected')),
  payment_method       text,
  payment_reference    text not null default '',
  payment_proof        text,
  payment_submitted_at timestamptz,
  payment_reviewed_at  timestamptz,
  payment_note         text not null default '',
  qr_sent_at           timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

create index if not exists gifts_account_id_idx on public.gifts (account_id);
create index if not exists gifts_status_created_idx on public.gifts (status, created_at desc);

create table if not exists public.sessions (
  sid        text primary key,
  account_id text not null references public.accounts (id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists sessions_account_id_idx on public.sessions (account_id);

alter table public.accounts enable row level security;
alter table public.gifts enable row level security;
alter table public.sessions enable row level security;

-- Permisos para los roles de la API (PostgREST).
-- RLS sigue activo y sin políticas públicas, así que anon/authenticated no ven filas;
-- la app accede con la service_role key, que además omite RLS.
-- Se aplican solo si el rol existe (en Supabase existen por defecto).
do $$
declare
  rol text;
begin
  foreach rol in array array['anon', 'authenticated', 'service_role'] loop
    if exists (select 1 from pg_roles where rolname = rol) then
      execute format('grant usage on schema public to %I', rol);
      execute format('grant usage, select on all sequences in schema public to %I', rol);
      if rol = 'anon' then
        execute format('grant select on all tables in schema public to %I', rol);
        execute format('alter default privileges in schema public grant select on tables to %I', rol);
      else
        execute format('grant select, insert, update, delete on all tables in schema public to %I', rol);
        execute format('alter default privileges in schema public grant select, insert, update, delete on tables to %I', rol);
      end if;
      execute format('alter default privileges in schema public grant usage, select on sequences to %I', rol);
    end if;
  end loop;
end
$$;
