alter table public.lojas add column if not exists notificacoes jsonb not null default '{}'::jsonb;
