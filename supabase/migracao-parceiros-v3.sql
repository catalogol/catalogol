-- Parceiros v3: tipo do parceiro (fornecedor / web designer), lojas de cliente feitas pelo web designer e métricas completas.
alter table public.lojas add column if not exists parceiro_tipo text;
alter table public.lojas drop constraint if exists lojas_parceiro_tipo_ok;
alter table public.lojas add constraint lojas_parceiro_tipo_ok check (parceiro_tipo is null or parceiro_tipo in ('fornecedor','webdesigner'));
alter table public.lojas add column if not exists designer_id uuid references public.lojas(id) on delete set null; -- web designer que montou a loja
alter table public.lojas add column if not exists entregue_em timestamptz;                                        -- quando o designer entregou ao cliente

-- Lojista não mexe nesses campos (só o servidor / admin).
create or replace function public.lojas_protege_campos() returns trigger
language plpgsql security definer set search_path to 'public' as $$ begin if auth.uid() is not null and not public.eh_admin() then if new.pago_ate is distinct from old.pago_ate or new.plano is distinct from old.plano or new.ativa is distinct from old.ativa or new.cpf_hash is distinct from old.cpf_hash or new.indicado_por is distinct from old.indicado_por or new.indique_modo is distinct from old.indique_modo or new.indique_pct is distinct from old.indique_pct or new.valor_plano is distinct from old.valor_plano or new.conta_teste is distinct from old.conta_teste or new.em_desenvolvimento is distinct from old.em_desenvolvimento or new.so_parceiro is distinct from old.so_parceiro or new.parceiro_tipo is distinct from old.parceiro_tipo or new.designer_id is distinct from old.designer_id or new.entregue_em is distinct from old.entregue_em then raise exception 'Alteração não permitida.'; end if; end if; return new; end $$;

-- Resumo do painel do parceiro, agora com tipo, link sincronizado e métricas por loja (todos os pedidos, menos os cancelados).
create or replace function public.parceiro_resumo() returns json
language plpgsql stable security definer set search_path = public as $$
declare l record; f record; r json;
begin
  select id, nome, slug, indique_modo, indique_pct, parceiro_tipo, (cpf_hash is not null or parceiro_tipo is not null) as cpf_ok into l from lojas where dono_id = auth.uid() limit 1;
  if l.id is null then return null; end if;
  select codigo, tipo, nome, id into f from fornecedores where loja_id = l.id order by (tipo in ('guigol_api','woocommerce')) desc limit 1;
  if l.indique_modo <> 'comissao' and f.codigo is null and l.parceiro_tipo is null then return null; end if;
  select json_build_object(
    'nome', coalesce(f.nome, l.nome), 'slug', l.slug, 'pct', l.indique_pct, 'modo', l.indique_modo, 'cpf_ok', l.cpf_ok,
    'codigo', case when f.tipo in ('guigol_api','woocommerce') then f.codigo else null end,
    'tipo', coalesce(l.parceiro_tipo, case when f.tipo in ('guigol_api','woocommerce') then 'fornecedor' else 'lojista' end),
    'lojas', coalesce((
      select json_agg(json_build_object(
        'id', x.id, 'nome', x.nome, 'slug', x.slug,
        'status', case when x.em_desenvolvimento then 'desenvolvimento' when x.ativa then 'ativa' when x.pago_ate is null then 'aguardando' else 'inativa' end,
        'criado_em', x.criado_em, 'via', case when x.designer_id = l.id then 'designer' when x.indicado_por = l.id then 'indicacao' else 'sincronizado' end,
        'entregue_em', x.entregue_em, 'em_dev', (x.designer_id = l.id and x.entregue_em is null),
        'email', case when x.designer_id = l.id then (select u.email from auth.users u where u.id = x.dono_id) else null end,
        'pedidos', coalesce(m.pedidos, 0), 'faturamento', coalesce(m.fat, 0), 'ultimo_pedido', m.ultimo
      ) order by x.criado_em desc)
      from lojas x
      left join lateral (
        select count(*)::int as pedidos, sum(coalesce(p.total, 0) - coalesce(p.desconto, 0) + coalesce(p.frete_valor, 0)) as fat, max(p.criado_em) as ultimo
        from pedidos p where p.loja_id = x.id and p.status is distinct from 'cancelado'
      ) m on true
      where (x.indicado_por = l.id or x.designer_id = l.id or (f.id is not null and f.tipo in ('guigol_api','woocommerce') and x.fornecedor_id = f.id)) and not coalesce(x.conta_teste, false)
    ), '[]'::json)
  ) into r;
  return r;
end $$;
revoke all on function public.parceiro_resumo() from public;
grant execute on function public.parceiro_resumo() to authenticated;
