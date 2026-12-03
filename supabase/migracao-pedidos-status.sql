-- Pedidos: garante todas as colunas usadas pelo checkout e amplia os status do funil de vendas.
-- Pode rodar quantas vezes quiser (idempotente).
alter table public.pedidos add column if not exists cliente_nome text;
alter table public.pedidos add column if not exists status text not null default 'novo';
alter table public.pedidos add column if not exists numero serial;
alter table public.pedidos add column if not exists cliente jsonb;
alter table public.pedidos add column if not exists notificado_em timestamptz;

alter table public.pedidos drop constraint if exists pedidos_status_ok;
alter table public.pedidos add constraint pedidos_status_ok
  check (status in ('novo','negociacao','pago','atendido','perdido','cancelado'));

drop policy if exists pedidos_dono_atualiza on public.pedidos;
create policy pedidos_dono_atualiza on public.pedidos for update using (
  exists (select 1 from public.lojas l where l.id = loja_id and (l.dono_id = auth.uid() or public.eh_admin()))
);
drop policy if exists pedidos_dono_apaga on public.pedidos;
create policy pedidos_dono_apaga on public.pedidos for delete using (
  exists (select 1 from public.lojas l where l.id = loja_id and l.dono_id = auth.uid())
);
grant insert on public.pedidos to anon, authenticated;
grant select, update, delete on public.pedidos to authenticated;
