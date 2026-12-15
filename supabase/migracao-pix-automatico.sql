-- Pix Automático pela Sync Pay: a renovação automática da loja passa a poder ser do Mercado Pago (cartão) ou da Sync Pay (Pix Automático).
alter table public.assinatura_recorrente add column if not exists provedor text not null default 'mp';
alter table public.assinatura_recorrente add column if not exists qr text;
-- Plano da Sync Pay de cada periodicidade (criado sozinho na primeira adesão; refeito se o preço mudar).
create table if not exists public.syncpay_planos (
  plano text primary key check (plano in ('mensal','anual')),
  valor numeric(10,2) not null,
  token text not null,
  criado_em timestamptz not null default now()
);
alter table public.syncpay_planos enable row level security;
revoke all on public.syncpay_planos from anon, authenticated;
grant all on public.syncpay_planos to service_role;
