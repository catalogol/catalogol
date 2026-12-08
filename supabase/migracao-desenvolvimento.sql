-- Loja criada pelo admin para um cliente: o painel fica liberado sem pagamento enquanto em_desenvolvimento = true.
-- Ao entregar (em_desenvolvimento = false) a loja volta a exigir o pagamento da hospedagem no primeiro acesso.
alter table public.lojas add column if not exists em_desenvolvimento boolean not null default false;
-- (lojas_protege_campos também bloqueia o lojista de mexer em em_desenvolvimento)
