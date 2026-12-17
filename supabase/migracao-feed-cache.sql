-- Cópia do catálogo de cada fornecedor, compartilhada por todas as lojas (evita sobrecarregar a API do fornecedor).
create table if not exists fornecedor_feed_cache (
  fornecedor_id uuid primary key references fornecedores(id) on delete cascade,
  feed jsonb not null default '[]'::jsonb,
  atualizado_em timestamptz not null default now(),
  erro text,
  erro_em timestamptz
);
alter table fornecedor_feed_cache enable row level security; -- sem policies: só o servidor (service role) acessa
