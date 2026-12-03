-- Feedbacks editáveis e seções da home (ligas, categorias, feedbacks) que o lojista liga/desliga em Aparência.
-- Rode uma vez no SQL Editor do Supabase.
alter table public.lojas
  add column if not exists depoimentos jsonb,
  add column if not exists vitrine jsonb not null default '{}'::jsonb;
