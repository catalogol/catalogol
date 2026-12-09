-- Admin: uma linha por parceiro. "Pelo link" = lojas que ele indicou (link de indicação ou /f/); "Fornecedor" = lojas que usam o estoque dele (só fornecedor de verdade).
update public.fornecedores set loja_id = (
  select l.id from lojas l join auth.users u on u.id = l.dono_id where lower(u.email) = 'ligadosnacopaofc@gmail.com' order by l.criado_em limit 1
) where codigo = 'guigol' and loja_id is null;

drop function if exists public.admin_parceiros();
create or replace function public.admin_parceiros()
returns table (tipo text, id uuid, nome text, codigo text, loja_id uuid, link_ativas int, link_total int, forn_ativas int, forn_total int)
language sql security definer set search_path = public as $$
  select case when f.tipo = 'guigol_api' then 'fornecedor' else 'vendedor' end, f.id, f.nome, f.codigo, f.loja_id,
    (select count(*) from lojas l where l.ativa and (l.indicado_por = f.loja_id or (f.tipo <> 'guigol_api' and l.fornecedor_id = f.id)))::int,
    (select count(*) from lojas l where l.indicado_por = f.loja_id or (f.tipo <> 'guigol_api' and l.fornecedor_id = f.id))::int,
    (select count(*) from lojas l where f.tipo = 'guigol_api' and l.ativa and l.fornecedor_id = f.id)::int,
    (select count(*) from lojas l where f.tipo = 'guigol_api' and l.fornecedor_id = f.id)::int
  from fornecedores f
  where public.eh_admin()
  union all
  select 'vendedor'::text, i.id, i.nome, i.slug, i.id,
    count(*) filter (where l.ativa)::int, count(*)::int, 0, 0
  from lojas i join lojas l on l.indicado_por = i.id
  where public.eh_admin() and i.id not in (select loja_id from fornecedores where loja_id is not null)
  group by i.id, i.nome, i.slug
  order by 7 desc;
$$;
revoke all on function public.admin_parceiros() from public, anon;
grant execute on function public.admin_parceiros() to authenticated;
