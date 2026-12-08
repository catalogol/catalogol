-- Indique e Ganhe com comissão: o admin escolhe, por lojista, "30 dias grátis" ou "% das mensalidades".
alter table public.lojas
  add column if not exists indique_modo text not null default 'dias' check (indique_modo in ('dias','comissao')),
  add column if not exists indique_pct numeric(5,2) not null default 0 check (indique_pct between 0 and 100),
  add column if not exists pix_saque text;

create table if not exists public.saques (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.lojas(id) on delete cascade,
  valor numeric(10,2) not null check (valor > 0),
  chave_pix text not null,
  status text not null default 'pendente' check (status in ('pendente','pago')),
  criado_em timestamptz not null default now(),
  pago_em timestamptz
);
create table if not exists public.comissoes (
  id uuid primary key default gen_random_uuid(),
  indicador_id uuid not null references public.lojas(id) on delete cascade,
  indicado_id uuid not null references public.lojas(id) on delete cascade,
  base numeric(10,2) not null,
  pct numeric(5,2) not null,
  valor numeric(10,2) not null,
  criado_em timestamptz not null default now(),
  liberado_em timestamptz not null default (now() + interval '7 days'),
  saque_id uuid references public.saques(id) on delete set null
);
create index if not exists comissoes_indicador_idx on public.comissoes(indicador_id);
create index if not exists saques_loja_idx on public.saques(loja_id);

alter table public.saques enable row level security;
alter table public.comissoes enable row level security;
drop policy if exists saques_le on public.saques;
create policy saques_le on public.saques for select using (exists (select 1 from public.lojas l where l.id = loja_id and l.dono_id = auth.uid()) or public.eh_admin());
drop policy if exists saques_admin on public.saques;
create policy saques_admin on public.saques for update using (public.eh_admin()) with check (public.eh_admin());
drop policy if exists comissoes_le on public.comissoes;
create policy comissoes_le on public.comissoes for select using (exists (select 1 from public.lojas l where l.id = indicador_id and l.dono_id = auth.uid()) or public.eh_admin());
revoke all on public.saques, public.comissoes from anon, authenticated;
grant select on public.saques, public.comissoes to authenticated;
grant update on public.saques to authenticated;
grant all on public.saques, public.comissoes to service_role;

-- O lojista não mexe na própria recompensa nem no percentual.
create or replace function public.lojas_protege_campos() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.eh_admin() then
    if new.pago_ate is distinct from old.pago_ate or new.plano is distinct from old.plano or new.ativa is distinct from old.ativa
       or new.cpf_hash is distinct from old.cpf_hash or new.indicado_por is distinct from old.indicado_por
       or new.indique_modo is distinct from old.indique_modo or new.indique_pct is distinct from old.indique_pct then
      raise exception 'Alteração não permitida.';
    end if;
  end if;
  return new;
end $$;

-- Pagamento confirmado da loja indicada: 30 dias grátis (modo "dias") ou comissão sobre CADA mensalidade (modo "comissao").
-- Valores dos planos: mensal R$ 47, anual R$ 397 (se mudar o preço, atualize aqui).
create or replace function public.lojas_recompensa_indicacao() returns trigger
language plpgsql security definer set search_path = public as $$
declare ind uuid; dias int; m text; p numeric; base numeric;
begin
  if current_setting('catalogol.recompensa', true) = '1' then return new; end if;
  if old.pago_ate is null and new.pago_ate is not null then
    update indicacoes set status = 'assinou', recompensado_em = now()
      where indicado_id = new.id and status = 'cadastrado' returning indicador_id, dias_ganhos into ind, dias;
    if ind is not null then
      select indique_modo into m from lojas where id = ind;
      if m = 'dias' then
        perform set_config('catalogol.recompensa', '1', true);
        update lojas set pago_ate = greatest(coalesce(pago_ate, current_date), current_date) + dias, ativa = true where id = ind;
        perform set_config('catalogol.recompensa', '0', true);
      end if;
    end if;
  end if;
  if new.indicado_por is not null and new.pago_ate is not null and (old.pago_ate is null or new.pago_ate > old.pago_ate) then
    select indique_modo, indique_pct into m, p from lojas where id = new.indicado_por;
    if m = 'comissao' and p > 0 then
      base := case new.plano when 'anual' then 397 else 47 end;
      insert into comissoes (indicador_id, indicado_id, base, pct, valor) values (new.indicado_por, new.id, base, p, round(base * p / 100, 2));
    end if;
  end if;
  return new;
end $$;

create or replace function public.meu_saldo() returns table (modo text, pct numeric, disponivel numeric, a_liberar numeric, em_analise numeric, sacado numeric, minimo numeric, pix text)
language sql stable security definer set search_path = public as $$
  with l as (select id, indique_modo, indique_pct, pix_saque from lojas where dono_id = auth.uid() limit 1)
  select l.indique_modo, l.indique_pct,
    coalesce((select sum(valor) from comissoes c where c.indicador_id = l.id and c.saque_id is null and c.liberado_em <= now()), 0),
    coalesce((select sum(valor) from comissoes c where c.indicador_id = l.id and c.saque_id is null and c.liberado_em > now()), 0),
    coalesce((select sum(valor) from saques s where s.loja_id = l.id and s.status = 'pendente'), 0),
    coalesce((select sum(valor) from saques s where s.loja_id = l.id and s.status = 'pago'), 0),
    100::numeric, l.pix_saque
  from l;
$$;
revoke all on function public.meu_saldo() from public;
grant execute on function public.meu_saldo() to authenticated;

create or replace function public.minhas_comissoes() returns table (loja text, valor numeric, pct numeric, criado_em timestamptz, liberado_em timestamptz, sacada boolean)
language sql stable security definer set search_path = public as $$
  select l.nome, c.valor, c.pct, c.criado_em, c.liberado_em, c.saque_id is not null
  from comissoes c join lojas l on l.id = c.indicado_id
  where c.indicador_id = (select id from lojas where dono_id = auth.uid() limit 1)
  order by c.criado_em desc limit 100;
$$;
revoke all on function public.minhas_comissoes() from public;
grant execute on function public.minhas_comissoes() to authenticated;

-- Pede o saque de todo o saldo já liberado (7 dias após o pagamento). Mínimo R$ 100.
create or replace function public.solicitar_saque(p_chave text) returns numeric
language plpgsql security definer set search_path = public as $$
declare lid uuid; tot numeric; sid uuid;
begin
  select id into lid from lojas where dono_id = auth.uid() limit 1 for update;
  if lid is null then raise exception 'Loja não encontrada.'; end if;
  if length(trim(coalesce(p_chave, ''))) < 5 then raise exception 'Informe a sua chave Pix.'; end if;
  select coalesce(sum(valor), 0) into tot from comissoes where indicador_id = lid and saque_id is null and liberado_em <= now();
  if tot < 100 then raise exception 'O saque mínimo é R$ 100,00.'; end if;
  insert into saques (loja_id, valor, chave_pix) values (lid, tot, trim(p_chave)) returning id into sid;
  update comissoes set saque_id = sid where indicador_id = lid and saque_id is null and liberado_em <= now();
  update lojas set pix_saque = trim(p_chave) where id = lid;
  return tot;
end $$;
revoke all on function public.solicitar_saque(text) from public;
grant execute on function public.solicitar_saque(text) to authenticated;
