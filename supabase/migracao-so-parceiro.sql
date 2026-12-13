-- Conta que só usa a área do parceiro (/parceiro), sem acesso ao painel da loja.
alter table public.lojas add column if not exists so_parceiro boolean not null default false;
update public.lojas set so_parceiro = true where slug = 'mantos-99';
