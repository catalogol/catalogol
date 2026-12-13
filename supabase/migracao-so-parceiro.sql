-- Conta que só usa a área do parceiro (/parceiro), sem acesso ao painel da loja.
alter table public.lojas add column if not exists so_parceiro boolean not null default false;
update public.lojas set so_parceiro = true where slug = 'mantos-99';

-- O lojista não pode ligar/desligar sozinho a marcação de só parceiro (entra na lista de campos protegidos).
create or replace function public.lojas_protege_campos() returns trigger
language plpgsql security definer set search_path to 'public' as $$ begin if auth.uid() is not null and not public.eh_admin() then if new.pago_ate is distinct from old.pago_ate or new.plano is distinct from old.plano or new.ativa is distinct from old.ativa or new.cpf_hash is distinct from old.cpf_hash or new.indicado_por is distinct from old.indicado_por or new.indique_modo is distinct from old.indique_modo or new.indique_pct is distinct from old.indique_pct or new.valor_plano is distinct from old.valor_plano or new.conta_teste is distinct from old.conta_teste or new.em_desenvolvimento is distinct from old.em_desenvolvimento or new.so_parceiro is distinct from old.so_parceiro then raise exception 'Alteração não permitida.'; end if; end if; return new; end $$;
