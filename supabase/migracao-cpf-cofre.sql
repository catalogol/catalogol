-- CPF do lojista guardado CRIPTOGRAFADO (AES-256-GCM, chave só no servidor), para pré-preencher o Pix Automático.
-- Fica numa tabela à parte, sem nenhuma permissão para o navegador: só o servidor lê e grava.
create table if not exists public.lojas_cpf (
  loja_id uuid primary key references public.lojas(id) on delete cascade,
  cifrado text not null,
  atualizado_em timestamptz not null default now()
);
alter table public.lojas_cpf enable row level security;
revoke all on public.lojas_cpf from anon, authenticated;
grant all on public.lojas_cpf to service_role;
