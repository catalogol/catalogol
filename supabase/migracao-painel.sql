-- Painel do lojista: pedidos registrados com status e nome do cliente.
alter table public.pedidos add column if not exists cliente_nome text;
alter table public.pedidos add column if not exists status text not null default 'novo';
alter table public.pedidos add column if not exists numero serial;
do $$ begin
  alter table public.pedidos add constraint pedidos_status_ok check (status in ('novo','atendido','cancelado'));
exception when duplicate_object then null; end $$;

drop policy if exists pedidos_dono_atualiza on public.pedidos;
create policy pedidos_dono_atualiza on public.pedidos for update using (
  exists (select 1 from public.lojas l where l.id = loja_id and (l.dono_id = auth.uid() or public.eh_admin()))
);
drop policy if exists pedidos_dono_apaga on public.pedidos;
create policy pedidos_dono_apaga on public.pedidos for delete using (
  exists (select 1 from public.lojas l where l.id = loja_id and l.dono_id = auth.uid())
);
grant update, delete on public.pedidos to authenticated;

-- Página de produto: preço "de" (riscado) e descrição própria.
alter table public.produtos add column if not exists preco_antigo numeric(10,2);
alter table public.produtos add column if not exists descricao text;

-- Personalização (nome/número): desligada por padrão; o lojista liga e define o valor.
alter table public.lojas add column if not exists personalizacao_ativa boolean not null default false;
alter table public.lojas add column if not exists personalizacao_valor numeric(10,2) not null default 0;
alter table public.pedidos add column if not exists cliente jsonb; -- dados de entrega do cliente (checkout)
