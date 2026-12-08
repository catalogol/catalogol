-- Valor que cada loja paga (null = preço padrão do plano; 0 = gratuita/parceria) e contas de teste (fora dos números).
alter table public.lojas add column if not exists valor_plano numeric(10,2) check (valor_plano is null or valor_plano >= 0);
alter table public.lojas add column if not exists conta_teste boolean not null default false;

create or replace function public.lojas_protege_campos() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.eh_admin() then
    if new.pago_ate is distinct from old.pago_ate or new.plano is distinct from old.plano or new.ativa is distinct from old.ativa
       or new.cpf_hash is distinct from old.cpf_hash or new.indicado_por is distinct from old.indicado_por
       or new.indique_modo is distinct from old.indique_modo or new.indique_pct is distinct from old.indique_pct
       or new.valor_plano is distinct from old.valor_plano or new.conta_teste is distinct from old.conta_teste then
      raise exception 'Alteração não permitida.';
    end if;
  end if;
  return new;
end $$;

-- Comissão passa a usar o valor que a loja indicada paga (gratuita ou de teste não gera comissão).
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
  if new.indicado_por is not null and new.pago_ate is not null and not new.conta_teste and (old.pago_ate is null or new.pago_ate > old.pago_ate) then
    select indique_modo, indique_pct into m, p from lojas where id = new.indicado_por;
    base := coalesce(new.valor_plano, case new.plano when 'anual' then 397 else 47 end);
    if m = 'comissao' and p > 0 and base > 0 then
      insert into comissoes (indicador_id, indicado_id, base, pct, valor) values (new.indicado_por, new.id, base, p, round(base * p / 100, 2));
    end if;
  end if;
  return new;
end $$;

-- Lojas já conhecidas: duas de teste e a Mantos 99 (parceria gratuita).
update public.lojas set conta_teste = true where slug in ('felippe-gabriel', 'demonstracao');
update public.lojas set valor_plano = 0 where id in (select loja_id from public.fornecedores where codigo = 'mantos99' and loja_id is not null);
select slug, nome, conta_teste, valor_plano from public.lojas where conta_teste or valor_plano is not null;
