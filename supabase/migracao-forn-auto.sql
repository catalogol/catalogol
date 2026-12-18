-- Lojista pode pausar a atualização automática do catálogo do fornecedor.
alter table public.lojas add column if not exists forn_auto boolean not null default true;
