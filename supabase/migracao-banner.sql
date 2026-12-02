alter table public.lojas add column if not exists banner_modo text not null default 'contido' check (banner_modo in ('contido','tela_cheia'));
