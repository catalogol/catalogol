-- Admin: quantas lojas cada parceiro trouxe pelo link (fornecedor /f/codigo ou indicação de lojista).
create or replace function public.admin_parceiros()
returns table (tipo text, id uuid, nome text, codigo text, total int, ativas int, aguardando int, inativas int)
language sql security definer set search_path = public as $$
  select 'fornecedor'::text, f.id, f.nome, f.codigo,
    count(l.id)::int,
    count(*) filter (where l.ativa)::int,
    count(*) filter (where not l.ativa and l.pago_ate is null)::int,
    count(*) filter (where not l.ativa and l.pago_ate is not null)::int
  from fornecedores f left join lojas l on l.fornecedor_id = f.id
  where public.eh_admin() group by f.id, f.nome, f.codigo
  union all
  select 'indicacao'::text, i.id, i.nome, i.slug,
    count(l.id)::int,
    count(*) filter (where l.ativa)::int,
    count(*) filter (where not l.ativa and l.pago_ate is null)::int,
    count(*) filter (where not l.ativa and l.pago_ate is not null)::int
  from lojas i join lojas l on l.indicado_por = i.id
  where public.eh_admin() group by i.id, i.nome, i.slug
  order by 5 desc;
$$;
revoke all on function public.admin_parceiros() from public, anon;
grant execute on function public.admin_parceiros() to authenticated;
