-- Fornecedor WooCommerce (Rabelo Sports) também aparece como fornecedor no painel do parceiro (/parceiro), igual à Guigol.
create or replace function public.parceiro_resumo() returns json
language plpgsql stable security definer set search_path = public as $$
declare l record; f record; r json;
begin
  select id, nome, slug, indique_modo, indique_pct, (cpf_hash is not null) as cpf_ok into l from lojas where dono_id = auth.uid() limit 1;
  if l.id is null then return null; end if;
  select codigo, tipo, nome into f from fornecedores where loja_id = l.id order by (tipo in ('guigol_api','woocommerce')) desc limit 1;
  if l.indique_modo <> 'comissao' and f.codigo is null then return null; end if;
  select json_build_object(
    'nome', coalesce(f.nome, l.nome), 'slug', l.slug, 'pct', l.indique_pct, 'modo', l.indique_modo, 'cpf_ok', l.cpf_ok,
    'codigo', f.codigo, 'tipo', case when f.tipo in ('guigol_api','woocommerce') then 'fornecedor' else 'lojista' end,
    'lojas', coalesce((select json_agg(json_build_object('nome', x.nome, 'status', case when x.ativa then 'ativa' when x.pago_ate is null then 'aguardando' else 'inativa' end, 'criado_em', x.criado_em) order by x.criado_em desc)
      from lojas x where x.indicado_por = l.id), '[]'::json)
  ) into r;
  return r;
end $$;
revoke all on function public.parceiro_resumo() from public;
grant execute on function public.parceiro_resumo() to authenticated;
