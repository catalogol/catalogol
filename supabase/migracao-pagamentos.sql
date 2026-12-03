-- Pagamentos online (Mercado Pago: Pix e cartão). Rode uma vez no SQL Editor.
-- Tokens do lojista ficam em tabela SEM acesso pelo navegador (só o servidor, via service role).
create table if not exists public.lojas_mp (
  loja_id uuid primary key references public.lojas(id) on delete cascade,
  access_token text not null,
  refresh_token text,
  mp_user_id text,
  expira_em timestamptz,
  atualizado_em timestamptz not null default now()
);
alter table public.lojas_mp enable row level security;
revoke all on public.lojas_mp from anon, authenticated;
grant all on public.lojas_mp to service_role;

-- Indicador público (o catálogo só mostra "Pagar agora" se estiver ligado)
alter table public.lojas add column if not exists pagamentos_ativo boolean not null default false;

-- Dados do pagamento em cada pedido
alter table public.pedidos add column if not exists pagamento_id text;
alter table public.pedidos add column if not exists pagamento_status text;
alter table public.pedidos add column if not exists pagamento_meio text;
alter table public.pedidos add column if not exists valor_pago numeric(10,2);
alter table public.pedidos add column if not exists pago_em timestamptz;

-- O servidor (service role) precisa poder atualizar lojas e pedidos ao conectar o Mercado Pago e confirmar pagamentos.
grant all on public.lojas, public.pedidos to service_role;
