-- Padrões do cadastro de produto por foto (preço, descrição e tamanhos aplicados a cada camisa nova).
alter table public.lojas add column if not exists cadastro_preco numeric(10,2);
alter table public.lojas add column if not exists cadastro_descricao text;
alter table public.lojas add column if not exists cadastro_tamanhos text;
