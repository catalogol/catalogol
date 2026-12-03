-- Suporte: o lojista abre chamados e conversa com a equipe pelo painel.
create table if not exists public.chamados (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity,
  loja_id uuid not null references public.lojas(id) on delete cascade,
  motivo text not null,
  status text not null default 'aguardando_equipe' check (status in ('aguardando_equipe','aguardando_lojista','resolvido')),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create table if not exists public.chamado_mensagens (
  id uuid primary key default gen_random_uuid(),
  chamado_id uuid not null references public.chamados(id) on delete cascade,
  autor text not null check (autor in ('lojista','equipe')),
  texto text not null default '',
  anexos jsonb not null default '[]'::jsonb,
  criado_em timestamptz not null default now()
);
create index if not exists chamados_loja_idx on public.chamados(loja_id, atualizado_em desc);
create index if not exists chamado_msg_idx on public.chamado_mensagens(chamado_id, criado_em);

alter table public.chamados enable row level security;
alter table public.chamado_mensagens enable row level security;

create or replace function public.dono_da_loja(l uuid) returns boolean
  language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.lojas where id = l and dono_id = auth.uid());
$$;

drop policy if exists chamados_le on public.chamados;
drop policy if exists chamados_cria on public.chamados;
drop policy if exists chamados_edita on public.chamados;
create policy chamados_le on public.chamados for select using (public.dono_da_loja(loja_id) or public.eh_admin());
create policy chamados_cria on public.chamados for insert with check (public.dono_da_loja(loja_id));
create policy chamados_edita on public.chamados for update using (public.dono_da_loja(loja_id) or public.eh_admin());

drop policy if exists msgs_le on public.chamado_mensagens;
drop policy if exists msgs_cria on public.chamado_mensagens;
create policy msgs_le on public.chamado_mensagens for select using (
  exists (select 1 from public.chamados c where c.id = chamado_id and (public.dono_da_loja(c.loja_id) or public.eh_admin()))
);
create policy msgs_cria on public.chamado_mensagens for insert with check (
  (autor = 'equipe' and public.eh_admin())
  or (autor = 'lojista' and exists (select 1 from public.chamados c where c.id = chamado_id and public.dono_da_loja(c.loja_id)))
);

-- Cada mensagem atualiza o chamado: lojista escreveu → aguarda a equipe; equipe respondeu → aguarda o lojista.
create or replace function public.chamado_nova_msg() returns trigger
  language plpgsql security definer set search_path = public as $$
begin
  update public.chamados
     set atualizado_em = now(),
         status = case when new.autor = 'equipe' then 'aguardando_lojista' else 'aguardando_equipe' end
   where id = new.chamado_id;
  return new;
end $$;
drop trigger if exists chamado_msg_trg on public.chamado_mensagens;
create trigger chamado_msg_trg after insert on public.chamado_mensagens for each row execute function public.chamado_nova_msg();

-- Permissões da API (sem isso dá "permission denied for table chamados")
grant select, insert, update on public.chamados to authenticated;
grant select, insert on public.chamado_mensagens to authenticated;
grant all on public.chamados, public.chamado_mensagens to service_role;

-- Avisos por e-mail: cada pedido/mensagem gera no máximo um e-mail
alter table public.pedidos add column if not exists notificado_em timestamptz;
alter table public.chamado_mensagens add column if not exists notificado_em timestamptz;
