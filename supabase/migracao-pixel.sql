-- Pixels de rastreamento do lojista (Meta, TikTok, Google Analytics 4, Google Ads e Google Tag Manager).
alter table public.lojas add column if not exists pixels jsonb;
