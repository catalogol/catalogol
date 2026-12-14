-- Renovação automática no cartão (assinatura do Mercado Pago). Uma por loja.
create table if not exists public.assinatura_recorrente (
  loja_id uuid primary key references public.lojas(id) on delete cascade,
  plano text not null check (plano in ('mensal','anual')),
  mp_id text not null unique,
  status text not null default 'pending',
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
alter table public.assinatura_recorrente enable row level security;
drop policy if exists assinatura_recorrente_le on public.assinatura_recorrente;
create policy assinatura_recorrente_le on public.assinatura_recorrente for select
  using (exists (select 1 from public.lojas l where l.id = loja_id and l.dono_id = auth.uid()) or public.eh_admin());
revoke all on public.assinatura_recorrente from anon, authenticated;
grant select on public.assinatura_recorrente to authenticated;
grant all on public.assinatura_recorrente to service_role;
