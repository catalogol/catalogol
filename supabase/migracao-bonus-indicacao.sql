-- Bônus "Ganhe R$ 100": a cada 5 lojas indicadas que ativaram o plano e seguem ativas há 7 dias.
alter table public.indicacoes add column if not exists bonus_saque_id uuid references public.saques(id) on delete set null;

create or replace function public.meu_bonus() returns json
language plpgsql stable security definer set search_path = public as $$
declare lid uuid; pend int; val int; sac numeric; ana numeric;
begin
  select id into lid from lojas where dono_id = auth.uid() limit 1;
  if lid is null then return null; end if;
  select count(*) into pend from indicacoes where indicador_id = lid and status = 'assinou' and bonus_saque_id is null;
  select count(*) into val from indicacoes i join lojas l on l.id = i.indicado_id
    where i.indicador_id = lid and i.status = 'assinou' and i.bonus_saque_id is null
      and not l.conta_teste and l.ativa and (l.pago_ate is null or l.pago_ate >= current_date)
      and i.recompensado_em <= now() - interval '7 days';
  select coalesce(sum(s.valor) filter (where s.status = 'pago'), 0), coalesce(sum(s.valor) filter (where s.status = 'pendente'), 0)
    into sac, ana from saques s where s.id in (select bonus_saque_id from indicacoes where indicador_id = lid and bonus_saque_id is not null);
  return json_build_object('pendentes', pend, 'validadas', val, 'blocos', val / 5, 'sacado', sac, 'em_analise', ana);
end $$;
revoke all on function public.meu_bonus() from public;
grant execute on function public.meu_bonus() to authenticated;

create or replace function public.solicitar_bonus(p_chave text) returns numeric
language plpgsql security definer set search_path = public as $$
declare lid uuid; modo text; ids uuid[]; blocos int; sid uuid; tot numeric;
begin
  select id, indique_modo into lid, modo from lojas where dono_id = auth.uid() limit 1 for update;
  if lid is null then raise exception 'Loja não encontrada.'; end if;
  if modo = 'comissao' then raise exception 'Seu programa de indicação é por comissão.'; end if;
  if length(trim(coalesce(p_chave, ''))) < 5 then raise exception 'Informe a sua chave Pix.'; end if;
  select array_agg(x.id) into ids from (
    select i.id from indicacoes i join lojas l on l.id = i.indicado_id
    where i.indicador_id = lid and i.status = 'assinou' and i.bonus_saque_id is null
      and not l.conta_teste and l.ativa and (l.pago_ate is null or l.pago_ate >= current_date)
      and i.recompensado_em <= now() - interval '7 days'
    order by i.recompensado_em) x;
  blocos := coalesce(array_length(ids, 1), 0) / 5;
  if blocos < 1 then raise exception 'Você ainda não tem 5 lojas ativas há 7 dias.'; end if;
  tot := blocos * 100;
  insert into saques (loja_id, valor, chave_pix) values (lid, tot, trim(p_chave)) returning id into sid;
  update indicacoes set bonus_saque_id = sid where id = any (ids[1:blocos * 5]);
  update lojas set pix_saque = trim(p_chave) where id = lid;
  return tot;
end $$;
revoke all on function public.solicitar_bonus(text) from public;
grant execute on function public.solicitar_bonus(text) to authenticated;

-- O bônus de R$ 100 substitui os 30 dias grátis: indicar não estende mais o plano de quem indicou.
create or replace function public.lojas_recompensa_indicacao() returns trigger
language plpgsql security definer set search_path = public as $$
declare ind uuid; dias int; m text; p numeric; base numeric;
begin
  if current_setting('catalogol.recompensa', true) = '1' then return new; end if;
  if old.pago_ate is null and new.pago_ate is not null then
    update indicacoes set status = 'assinou', recompensado_em = now()
      where indicado_id = new.id and status = 'cadastrado' returning indicador_id, dias_ganhos into ind, dias;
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
