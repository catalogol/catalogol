-- Cobrança da mensalidade do Catalogol pela conta do Mercado Pago da plataforma (Pix e cartão).
create table if not exists public.assinatura_pagamentos (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.lojas(id) on delete cascade,
  plano text not null check (plano in ('mensal','anual')),
  valor numeric(10,2) not null,
  mp_id text unique,
  status text not null default 'pending',
  meio text,
  aplicado boolean not null default false,
  criado_em timestamptz not null default now(),
  pago_em timestamptz
);
create index if not exists assinatura_pagamentos_loja on public.assinatura_pagamentos (loja_id, criado_em desc);
alter table public.assinatura_pagamentos enable row level security;
drop policy if exists assinatura_pagamentos_le on public.assinatura_pagamentos;
create policy assinatura_pagamentos_le on public.assinatura_pagamentos for select
  using (exists (select 1 from public.lojas l where l.id = loja_id and l.dono_id = auth.uid()) or public.eh_admin());
revoke all on public.assinatura_pagamentos from anon, authenticated;
grant select on public.assinatura_pagamentos to authenticated;
grant all on public.assinatura_pagamentos to service_role;
