alter table public.lojas add column if not exists dominio_proprio text;
alter table public.lojas add column if not exists dominio_ok boolean not null default false;
create unique index if not exists lojas_dominio_proprio_uq on public.lojas(lower(dominio_proprio)) where dominio_proprio is not null;
