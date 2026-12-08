-- Fornecedores integrados por API (catálogo + estoque). Invisíveis entre si: sem listagem pública.
create table if not exists public.fornecedores (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,            -- código do link de divulgação: /f/<codigo>
  nome text not null,
  nome_busca text not null,               -- nome normalizado (sem acento) para a busca exata
  feed_url text not null,
  custos jsonb not null default '{}'::jsonb,   -- { principais: 75.9, exclusivas: 89.9, retro: 92.9, jogador: 90.9 }
  ativo boolean not null default true,
  ultimo_feed timestamptz,
  criado_em timestamptz not null default now()
);
alter table public.fornecedores enable row level security;  -- sem policies: só o servidor (service role) lê

alter table public.lojas
  add column if not exists fornecedor_id uuid references public.fornecedores(id) on delete set null,
  add column if not exists forn_intervalo int not null default 24 check (forn_intervalo in (2,12,24)),
  add column if not exists forn_margem numeric(10,2) not null default 20,
  add column if not exists forn_proximo timestamptz,
  add column if not exists forn_ultimo timestamptz,
  add column if not exists forn_resumo text;

alter table public.produtos
  add column if not exists forn_ref text,
  add column if not exists forn_custo numeric(10,2),
  add column if not exists preco_manual boolean not null default false;
create unique index if not exists produtos_forn_ref_uq on public.produtos(loja_id, forn_ref) where forn_ref is not null;

insert into public.fornecedores (codigo, nome, nome_busca, feed_url, custos)
values ('guigol', 'Guigol Sports', 'guigol sports', 'https://catalogodecamisas.com/api/catalogo',
        '{"principais":75.9,"exclusivas":89.9,"retro":92.9,"jogador":90.9}')
on conflict (codigo) do nothing;

-- Um fornecedor por loja: só o servidor (service role) vincula ou troca.
create or replace function public.lojas_trava_fornecedor() returns trigger
language plpgsql as $$
begin
  if new.fornecedor_id is distinct from old.fornecedor_id and coalesce(auth.role(),'service_role') <> 'service_role' then
    raise exception 'Para trocar de fornecedor, fale com o suporte.';
  end if;
  return new;
end $$;
drop trigger if exists lojas_trava_fornecedor_t on public.lojas;
create trigger lojas_trava_fornecedor_t before update on public.lojas for each row execute function public.lojas_trava_fornecedor();

-- Se o lojista mexer no preço de um produto do fornecedor, a atualização automática deixa de sobrescrever esse preço.
create or replace function public.produtos_preco_manual() returns trigger
language plpgsql as $$
begin
  if new.forn_ref is not null and new.preco is distinct from old.preco and coalesce(auth.role(),'service_role') <> 'service_role' then
    new.preco_manual := true;
  end if;
  return new;
end $$;
drop trigger if exists produtos_preco_manual_t on public.produtos;
create trigger produtos_preco_manual_t before update on public.produtos for each row execute function public.produtos_preco_manual();

-- API oficial de parceiro: a chave fica só no ambiente do servidor (variável indicada em chave_env).
alter table public.fornecedores add column if not exists tipo text not null default 'catalogo';
alter table public.fornecedores add column if not exists chave_env text;
update public.fornecedores set tipo = 'guigol_api', chave_env = 'GUIGOL_API_KEY',
  feed_url = 'https://guigolsports.com/wp-json/guigol/v1/parceiro' where codigo = 'guigol';

-- Preço: "margem" (custo + margem automática) ou "manual" (o lojista define todos os preços).
alter table public.lojas add column if not exists forn_preco_modo text not null default 'margem' check (forn_preco_modo in ('margem','manual'));
grant select, insert, update, delete on public.fornecedores to service_role;
grant select, insert, update, delete on public.produtos, public.produto_fotos, public.lojas to service_role;

-- Logo e nome do fornecedor da própria loja (a tabela em si continua fechada).
alter table public.fornecedores add column if not exists logo_url text;
update public.fornecedores set logo_url = 'https://guigolsports.com/wp-content/uploads/2021/08/IMG_7895-430x430.png.webp' where codigo = 'guigol';
create or replace function public.meu_fornecedor() returns table (nome text, logo_url text)
language sql security definer set search_path = public as $$
  select f.nome, f.logo_url from lojas l join fornecedores f on f.id = l.fornecedor_id where l.dono_id = auth.uid();
$$;
revoke all on function public.meu_fornecedor() from public;
grant execute on function public.meu_fornecedor() to authenticated;
