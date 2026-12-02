alter table public.lojas add column if not exists recebe jsonb not null default '[]'::jsonb, add column if not exists faq jsonb;
