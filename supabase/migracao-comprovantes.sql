-- Comprovantes de pagamento: o lojista envia o comprovante do Pix direto na página de assinatura
-- e o admin aprova em 1 clique (libera a loja e define o vencimento).
create table if not exists public.comprovantes_pagamento (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.lojas(id) on delete cascade,
  plano text not null check (plano in ('mensal','anual')),
  valor numeric(10,2) not null,
  arquivo text not null,
  status text not null default 'pendente' check (status in ('pendente','aprovado','recusado')),
  motivo_recusa text,
  notificado_em timestamptz,
  criado_em timestamptz not null default now(),
  analisado_em timestamptz
);
create index if not exists comprovantes_loja_idx on public.comprovantes_pagamento(loja_id, criado_em desc);
create index if not exists comprovantes_status_idx on public.comprovantes_pagamento(status, criado_em desc);

alter table public.comprovantes_pagamento enable row level security;
drop policy if exists comprovantes_le on public.comprovantes_pagamento;
drop policy if exists comprovantes_cria on public.comprovantes_pagamento;
create policy comprovantes_le on public.comprovantes_pagamento for select using (public.dono_da_loja(loja_id) or public.eh_admin());
create policy comprovantes_cria on public.comprovantes_pagamento for insert with check (public.dono_da_loja(loja_id) and status = 'pendente');
grant select, insert on public.comprovantes_pagamento to authenticated;
grant all on public.comprovantes_pagamento to service_role;

-- Pasta privada para os arquivos (cada lojista só mexe na pasta da própria loja; o admin vê tudo).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('comprovantes', 'comprovantes', false, 5242880, array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do update set public = false, file_size_limit = 5242880, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists comprovantes_arq_envia on storage.objects;
drop policy if exists comprovantes_arq_le on storage.objects;
create policy comprovantes_arq_envia on storage.objects for insert to authenticated
  with check (bucket_id = 'comprovantes' and public.dono_da_loja(((storage.foldername(name))[1])::uuid));
create policy comprovantes_arq_le on storage.objects for select to authenticated
  using (bucket_id = 'comprovantes' and (public.dono_da_loja(((storage.foldername(name))[1])::uuid) or public.eh_admin()));

-- Aprovar: libera a loja e soma 1 mês (mensal) ou 12 meses (anual) a partir do vencimento atual ou de hoje.
create or replace function public.aprovar_comprovante(p_id uuid) returns void
  language plpgsql security definer set search_path = public as $$
declare c public.comprovantes_pagamento; base date; novo date;
begin
  if not public.eh_admin() then raise exception 'Só o administrador aprova comprovantes.'; end if;
  select * into c from public.comprovantes_pagamento where id = p_id for update;
  if not found then raise exception 'Comprovante não encontrado.'; end if;
  if c.status <> 'pendente' then raise exception 'Este comprovante já foi analisado.'; end if;
  select greatest(coalesce(pago_ate, current_date), current_date) into base from public.lojas where id = c.loja_id;
  novo := (base + case when c.plano = 'anual' then interval '12 months' else interval '1 month' end)::date;
  update public.lojas set ativa = true, plano = c.plano, pago_ate = novo where id = c.loja_id;
  update public.comprovantes_pagamento set status = 'aprovado', analisado_em = now(), motivo_recusa = null where id = p_id;
end $$;

create or replace function public.recusar_comprovante(p_id uuid, p_motivo text) returns void
  language plpgsql security definer set search_path = public as $$
begin
  if not public.eh_admin() then raise exception 'Só o administrador recusa comprovantes.'; end if;
  update public.comprovantes_pagamento
     set status = 'recusado', analisado_em = now(), motivo_recusa = nullif(trim(p_motivo), '')
   where id = p_id and status = 'pendente';
  if not found then raise exception 'Comprovante não encontrado ou já analisado.'; end if;
end $$;

grant execute on function public.aprovar_comprovante(uuid) to authenticated;
grant execute on function public.recusar_comprovante(uuid, text) to authenticated;
