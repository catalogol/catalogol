create table if not exists public.lojas_frete_fixo (
  loja_id uuid primary key references public.lojas(id) on delete cascade,
  ativo boolean not null default false,
  nome text not null default 'Frete fixo',
  modo text not null default 'brasil',
  valor_unico numeric(10,2),
  prazo_unico int,
  regioes jsonb not null default '{}'::jsonb,
  estados jsonb not null default '{}'::jsonb,
  gratis_acima numeric(10,2),
  atualizado_em timestamptz not null default now(),
  constraint lojas_frete_fixo_modo_ok check (modo in ('brasil','regioes'))
);
alter table public.lojas_frete_fixo enable row level security;
revoke all on public.lojas_frete_fixo from anon, authenticated;
grant all on public.lojas_frete_fixo to service_role;
