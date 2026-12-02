-- Atualização automática com o Yupoo do fornecedor
alter table public.lojas
  add column if not exists sync_ativo boolean not null default false,
  add column if not exists sync_url text,
  add column if not exists sync_escopo text not null default 'esportivo' check (sync_escopo in ('esportivo','tudo')),
  add column if not exists sync_baseline boolean not null default false,
  add column if not exists sync_ciclo int not null default 1,
  add column if not exists sync_pagina int not null default 1,
  add column if not exists sync_ultimo timestamptz,
  add column if not exists sync_resumo text,
  add column if not exists sync_trava timestamptz;

alter table public.produtos
  add column if not exists sync_ciclo int not null default 0,
  add column if not exists sync_removido boolean not null default false;

create table if not exists public.sync_conhecidos (
  loja_id uuid not null references public.lojas(id) on delete cascade,
  album_id text not null,
  primary key (loja_id, album_id)
);

create table if not exists public.sync_fila (
  loja_id uuid not null references public.lojas(id) on delete cascade,
  album_id text not null,
  url text not null,
  capa text,
  tentativas int not null default 0,
  criado_em timestamptz not null default now(),
  primary key (loja_id, album_id)
);

alter table public.sync_conhecidos enable row level security;
alter table public.sync_fila enable row level security;
-- Só o servidor (service role) escreve. O dono da loja pode ver quantos itens estão na fila.
drop policy if exists sync_fila_dono_le on public.sync_fila;
create policy sync_fila_dono_le on public.sync_fila for select using (loja_id in (select id from public.lojas where dono_id = auth.uid()));
