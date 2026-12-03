-- Métricas, meta do mês, tamanhos e medidas e serviços extras.
alter table public.lojas add column if not exists meta_mensal numeric(12,2);
alter table public.lojas add column if not exists medidas jsonb;

-- Visualizações de produto por dia (contador; quem registra é só a função abaixo).
create table if not exists public.produto_views_dia (
  loja_id uuid not null references public.lojas(id) on delete cascade,
  produto_id uuid not null references public.produtos(id) on delete cascade,
  dia date not null default current_date,
  views int not null default 0,
  primary key (loja_id, produto_id, dia)
);
alter table public.produto_views_dia enable row level security;
drop policy if exists views_dono_le on public.produto_views_dia;
create policy views_dono_le on public.produto_views_dia for select using (exists (select 1 from public.lojas l where l.id = loja_id and l.dono_id = auth.uid()));
revoke all on public.produto_views_dia from anon, authenticated;
grant select on public.produto_views_dia to authenticated;
grant all on public.produto_views_dia to service_role;

create or replace function public.registra_view(p_loja uuid, p_produto uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from produtos where id = p_produto and loja_id = p_loja and ativo) then
    insert into produto_views_dia (loja_id, produto_id, dia, views)
    values (p_loja, p_produto, (now() at time zone 'America/Sao_Paulo')::date, 1)
    on conflict (loja_id, produto_id, dia) do update set views = produto_views_dia.views + 1;
  end if;
end $$;
revoke all on function public.registra_view(uuid, uuid) from public;
grant execute on function public.registra_view(uuid, uuid) to anon, authenticated;

-- Carrinhos dos visitantes (para saber quantos foram abandonados).
create table if not exists public.carrinhos (
  loja_id uuid not null references public.lojas(id) on delete cascade,
  visitante text not null,
  itens jsonb not null default '[]',
  total numeric(10,2),
  convertido boolean not null default false,
  atualizado_em timestamptz not null default now(),
  primary key (loja_id, visitante)
);
alter table public.carrinhos enable row level security;
drop policy if exists carrinhos_dono_le on public.carrinhos;
create policy carrinhos_dono_le on public.carrinhos for select using (exists (select 1 from public.lojas l where l.id = loja_id and l.dono_id = auth.uid()));
revoke all on public.carrinhos from anon, authenticated;
grant select on public.carrinhos to authenticated;
grant all on public.carrinhos to service_role;

create or replace function public.salva_carrinho(p_loja uuid, p_visitante text, p_itens jsonb, p_total numeric) returns void
language plpgsql security definer set search_path = public as $$
begin
  if length(p_visitante) < 8 or length(p_visitante) > 64 or jsonb_typeof(p_itens) <> 'array' or jsonb_array_length(p_itens) > 60 then return; end if;
  if not exists (select 1 from lojas where id = p_loja and ativa) then return; end if;
  insert into carrinhos (loja_id, visitante, itens, total, convertido, atualizado_em)
  values (p_loja, p_visitante, p_itens, p_total, false, now())
  on conflict (loja_id, visitante) do update set
    -- depois de virar pedido, o mesmo carrinho não volta a contar como abandonado
    convertido = case when carrinhos.convertido and carrinhos.itens = excluded.itens then true else false end,
    itens = excluded.itens, total = excluded.total,
    atualizado_em = case when carrinhos.convertido and carrinhos.itens = excluded.itens then carrinhos.atualizado_em else now() end;
end $$;
revoke all on function public.salva_carrinho(uuid, text, jsonb, numeric) from public;
grant execute on function public.salva_carrinho(uuid, text, jsonb, numeric) to anon, authenticated;

create or replace function public.fecha_carrinho(p_loja uuid, p_visitante text) returns void
language sql security definer set search_path = public as $$
  update carrinhos set convertido = true where loja_id = p_loja and visitante = p_visitante;
$$;
revoke all on function public.fecha_carrinho(uuid, text) from public;
grant execute on function public.fecha_carrinho(uuid, text) to anon, authenticated;

-- Pedidos de serviços extras (banners feitos pela equipe).
create table if not exists public.servicos_extras (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.lojas(id) on delete cascade,
  servico text not null,
  briefing text,
  contato text,
  status text not null default 'solicitado',
  criado_em timestamptz not null default now(),
  constraint servicos_extras_status_ok check (status in ('solicitado','em_andamento','entregue','cancelado'))
);
alter table public.servicos_extras enable row level security;
drop policy if exists servicos_dono on public.servicos_extras;
create policy servicos_dono on public.servicos_extras for select using (exists (select 1 from public.lojas l where l.id = loja_id and l.dono_id = auth.uid()) or public.eh_admin());
drop policy if exists servicos_dono_cria on public.servicos_extras;
create policy servicos_dono_cria on public.servicos_extras for insert with check (exists (select 1 from public.lojas l where l.id = loja_id and l.dono_id = auth.uid()));
drop policy if exists servicos_admin_atualiza on public.servicos_extras;
create policy servicos_admin_atualiza on public.servicos_extras for update using (public.eh_admin());
revoke all on public.servicos_extras from anon;
grant select, insert, update on public.servicos_extras to authenticated;
grant all on public.servicos_extras to service_role;
