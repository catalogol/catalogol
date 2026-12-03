-- Frete (SuperFrete) e cupons de desconto.

-- Configuração de frete de cada loja. O token fica só no servidor (ninguém no navegador lê esta tabela).
create table if not exists public.lojas_frete (
  loja_id uuid primary key references public.lojas(id) on delete cascade,
  token text,
  cep_origem text,
  peso_g int not null default 300,
  altura_cm numeric not null default 4,
  largura_cm numeric not null default 25,
  comprimento_cm numeric not null default 30,
  servicos text[] not null default '{1,2,3,31,33}',
  gratis_acima numeric(10,2),
  prazo_extra int not null default 0,
  atualizado_em timestamptz not null default now()
);
alter table public.lojas_frete enable row level security;
revoke all on public.lojas_frete from anon, authenticated;
grant all on public.lojas_frete to service_role;

alter table public.lojas add column if not exists frete_ativo boolean not null default false;

-- Cupons
create table if not exists public.cupons (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.lojas(id) on delete cascade,
  codigo text not null,
  tipo text not null default 'percentual',
  valor numeric(10,2) not null default 0,
  minimo numeric(10,2) not null default 0,
  inicio timestamptz,
  fim timestamptz,
  limite_usos int,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  constraint cupons_tipo_ok check (tipo in ('percentual','valor','frete')),
  constraint cupons_codigo_unico unique (loja_id, codigo)
);
alter table public.cupons enable row level security;
drop policy if exists cupons_dono on public.cupons;
create policy cupons_dono on public.cupons for all
  using (exists (select 1 from public.lojas l where l.id = loja_id and l.dono_id = auth.uid()))
  with check (exists (select 1 from public.lojas l where l.id = loja_id and l.dono_id = auth.uid()));
revoke all on public.cupons from anon;
grant select, insert, update, delete on public.cupons to authenticated;
grant all on public.cupons to service_role;

-- Dados de frete e cupom em cada pedido
alter table public.pedidos add column if not exists cupom_codigo text;
alter table public.pedidos add column if not exists desconto numeric(10,2);
alter table public.pedidos add column if not exists frete_servico text;
alter table public.pedidos add column if not exists frete_nome text;
alter table public.pedidos add column if not exists frete_valor numeric(10,2);
alter table public.pedidos add column if not exists frete_prazo int;
