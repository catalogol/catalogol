-- Fornecedor "parceiro" (sem integração de catálogo): só divulga o link /f/<codigo> e vincula a loja.
-- A loja não vê a aba Fornecedor nem "use o nosso"; importa de qualquer fornecedor (Yupoo/CSV).
insert into public.fornecedores (codigo, nome, nome_busca, feed_url, custos, tipo)
values ('mantos99', 'Mantos 99', 'mantos 99', '', '{}'::jsonb, 'parceiro')
on conflict (codigo) do nothing;

create or replace function public.forn_integrado() returns boolean
language sql security definer set search_path = public as $$
  select coalesce((select f.tipo is distinct from 'parceiro' from lojas l join fornecedores f on f.id = l.fornecedor_id where l.dono_id = auth.uid()), false);
$$;
revoke all on function public.forn_integrado() from public, anon;
grant execute on function public.forn_integrado() to authenticated;
