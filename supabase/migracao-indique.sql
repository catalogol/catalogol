-- Indique e Ganhe: 30 dias grátis por lojista indicado que assinar, 1 conta por CPF, ranking e premiações.
alter table public.lojas add column if not exists cpf_hash text;
alter table public.lojas add column if not exists indicado_por uuid references public.lojas(id) on delete set null;
create unique index if not exists lojas_cpf_hash_unico on public.lojas (cpf_hash) where cpf_hash is not null;

create table if not exists public.indicacoes (
  id uuid primary key default gen_random_uuid(),
  indicador_id uuid not null references public.lojas(id) on delete cascade,
  indicado_id uuid not null unique references public.lojas(id) on delete cascade,
  status text not null default 'cadastrado',
  dias_ganhos int not null default 30,
  criado_em timestamptz not null default now(),
  recompensado_em timestamptz,
  constraint indicacoes_status_ok check (status in ('cadastrado','assinou'))
);
alter table public.indicacoes enable row level security;
drop policy if exists indicacoes_dono_le on public.indicacoes;
create policy indicacoes_dono_le on public.indicacoes for select using (exists (select 1 from public.lojas l where l.id = indicador_id and l.dono_id = auth.uid()) or public.eh_admin());
revoke all on public.indicacoes from anon, authenticated;
grant select on public.indicacoes to authenticated;
grant all on public.indicacoes to service_role;

-- Premiações do ranking (texto definido pelo admin).
create table if not exists public.indique_premios (
  posicao int primary key check (posicao between 1 and 10),
  titulo text not null,
  atualizado_em timestamptz not null default now()
);
alter table public.indique_premios enable row level security;
drop policy if exists premios_le on public.indique_premios;
create policy premios_le on public.indique_premios for select using (auth.uid() is not null);
drop policy if exists premios_admin on public.indique_premios;
create policy premios_admin on public.indique_premios for all using (public.eh_admin()) with check (public.eh_admin());
revoke all on public.indique_premios from anon;
grant select, insert, update, delete on public.indique_premios to authenticated;
grant all on public.indique_premios to service_role;

-- Só o admin (ou o servidor) mexe em plano, vencimento, status e nos campos de indicação.
create or replace function public.lojas_protege_campos() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.eh_admin() then
    if new.pago_ate is distinct from old.pago_ate or new.plano is distinct from old.plano or new.ativa is distinct from old.ativa
       or new.cpf_hash is distinct from old.cpf_hash or new.indicado_por is distinct from old.indicado_por then
      raise exception 'Alteração não permitida.';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists lojas_protege_campos_t on public.lojas;
create trigger lojas_protege_campos_t before update on public.lojas for each row execute function public.lojas_protege_campos();

-- Quando a loja indicada assina (vencimento definido pela primeira vez), quem indicou ganha 30 dias.
create or replace function public.lojas_recompensa_indicacao() returns trigger
language plpgsql security definer set search_path = public as $$
declare ind uuid; dias int;
begin
  if current_setting('catalogol.recompensa', true) = '1' then return new; end if;
  if old.pago_ate is null and new.pago_ate is not null then
    update indicacoes set status = 'assinou', recompensado_em = now()
      where indicado_id = new.id and status = 'cadastrado' returning indicador_id, dias_ganhos into ind, dias;
    if ind is not null then
      perform set_config('catalogol.recompensa', '1', true);
      update lojas set pago_ate = greatest(coalesce(pago_ate, current_date), current_date) + dias, ativa = true where id = ind;
      perform set_config('catalogol.recompensa', '0', true);
    end if;
  end if;
  return new;
end $$;
drop trigger if exists lojas_recompensa_indicacao_t on public.lojas;
create trigger lojas_recompensa_indicacao_t after update of pago_ate on public.lojas for each row execute function public.lojas_recompensa_indicacao();

-- Ranking (mês ou geral): só nome da loja e quantidade.
create or replace function public.ranking_indicacoes(p_periodo text) returns table (posicao bigint, loja text, indicacoes bigint, voce boolean)
language sql stable security definer set search_path = public as $$
  with conta as (
    select i.indicador_id, count(*) as qtd
    from indicacoes i
    where i.status = 'assinou'
      and (p_periodo <> 'mes' or i.recompensado_em >= date_trunc('month', (now() at time zone 'America/Sao_Paulo')) at time zone 'America/Sao_Paulo')
    group by i.indicador_id
  )
  select row_number() over (order by c.qtd desc, l.nome) as posicao, l.nome, c.qtd,
         exists (select 1 from lojas m where m.id = c.indicador_id and m.dono_id = auth.uid()) as voce
  from conta c join lojas l on l.id = c.indicador_id
  order by c.qtd desc, l.nome limit 20;
$$;
revoke all on function public.ranking_indicacoes(text) from public;
grant execute on function public.ranking_indicacoes(text) to authenticated;

-- Quem eu indiquei (nome da loja indicada e situação).
create or replace function public.minhas_indicacoes() returns table (loja text, status text, criado_em timestamptz, recompensado_em timestamptz)
language sql stable security definer set search_path = public as $$
  select l.nome, i.status, i.criado_em, i.recompensado_em
  from indicacoes i join lojas l on l.id = i.indicado_id
  where i.indicador_id = (select id from lojas where dono_id = auth.uid() limit 1)
  order by i.criado_em desc;
$$;
revoke all on function public.minhas_indicacoes() from public;
grant execute on function public.minhas_indicacoes() to authenticated;

-- Nome de quem indicou (para a tela de cadastro mostrar "indicado por").
create or replace function public.nome_indicador(p_slug text) returns text
language sql stable security definer set search_path = public as $$
  select nome from lojas where slug = p_slug and cpf_hash is not null limit 1;
$$;
revoke all on function public.nome_indicador(text) from public;
grant execute on function public.nome_indicador(text) to anon, authenticated;
