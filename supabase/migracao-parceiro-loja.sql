-- Parceiro fornecedor que também é lojista: junta as duas pontas (link /f/<codigo> e indicação) numa linha só.
alter table public.fornecedores add column if not exists loja_id uuid references public.lojas(id) on delete set null;
update public.fornecedores set loja_id = (select id from public.lojas where lower(nome) = 'mantos 99' order by criado_em limit 1) where codigo = 'mantos99';

create or replace function public.admin_parceiros()
returns table (tipo text, id uuid, nome text, codigo text, total int, ativas int, aguardando int, inativas int)
language sql security definer set search_path = public as $$
  select 'fornecedor'::text, f.id, f.nome, f.codigo,
    count(l.id)::int,
    count(*) filter (where l.ativa)::int,
    count(*) filter (where not l.ativa and l.pago_ate is null)::int,
    count(*) filter (where not l.ativa and l.pago_ate is not null)::int
  from fornecedores f left join lojas l on l.fornecedor_id = f.id or (f.loja_id is not null and l.indicado_por = f.loja_id)
  where public.eh_admin() group by f.id, f.nome, f.codigo
  union all
  select 'indicacao'::text, i.id, i.nome, i.slug,
    count(l.id)::int,
    count(*) filter (where l.ativa)::int,
    count(*) filter (where not l.ativa and l.pago_ate is null)::int,
    count(*) filter (where not l.ativa and l.pago_ate is not null)::int
  from lojas i join lojas l on l.indicado_por = i.id
  where public.eh_admin() and i.id not in (select loja_id from fornecedores where loja_id is not null)
  group by i.id, i.nome, i.slug
  order by 5 desc;
$$;

-- Loja ligada a um parceiro (pelo link /f/ ou por indicação de um fornecedor): não mostra "use o nosso fornecedor".
create or replace function public.tem_parceiro() returns boolean
language sql security definer set search_path = public as $$
  select coalesce((select l.fornecedor_id is not null
      or exists (select 1 from fornecedores f where f.loja_id is not null and f.loja_id = l.indicado_por)
    from lojas l where l.dono_id = auth.uid()), false);
$$;
revoke all on function public.tem_parceiro() from public, anon;
grant execute on function public.tem_parceiro() to authenticated;
