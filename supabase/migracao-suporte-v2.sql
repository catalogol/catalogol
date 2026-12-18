-- Suporte v2: atendentes da equipe, notas internas, atribuição, respostas rápidas e caixa de entrada.
create table if not exists public.atendentes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nome text not null,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);
alter table public.atendentes enable row level security;
grant select on public.atendentes to authenticated;
grant all on public.atendentes to service_role;

create or replace function public.eh_atendente() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.atendentes where user_id = auth.uid() and ativo);
$$;
create or replace function public.eh_equipe() returns boolean language sql stable security definer set search_path = public as $$
  select public.eh_admin() or public.eh_atendente();
$$;
revoke all on function public.eh_atendente() from public, anon;
revoke all on function public.eh_equipe() from public, anon;
grant execute on function public.eh_atendente() to authenticated;
grant execute on function public.eh_equipe() to authenticated;

drop policy if exists atendentes_le on public.atendentes;
create policy atendentes_le on public.atendentes for select using (user_id = auth.uid() or public.eh_admin());

alter table public.chamados add column if not exists atendente_id uuid references auth.users(id) on delete set null;
alter table public.chamados add column if not exists atendente_nome text;
alter table public.chamado_mensagens add column if not exists atendente_nome text;
alter table public.chamado_mensagens drop constraint if exists chamado_mensagens_autor_check;
alter table public.chamado_mensagens add constraint chamado_mensagens_autor_check check (autor in ('lojista','equipe','nota'));

drop policy if exists chamados_le on public.chamados;
drop policy if exists chamados_edita on public.chamados;
create policy chamados_le on public.chamados for select using (public.dono_da_loja(loja_id) or public.eh_equipe());
create policy chamados_edita on public.chamados for update using (public.dono_da_loja(loja_id) or public.eh_equipe());

drop policy if exists msgs_le on public.chamado_mensagens;
drop policy if exists msgs_cria on public.chamado_mensagens;
create policy msgs_le on public.chamado_mensagens for select using (
  public.eh_equipe()
  or (autor <> 'nota' and exists (select 1 from public.chamados c where c.id = chamado_id and public.dono_da_loja(c.loja_id)))
);
create policy msgs_cria on public.chamado_mensagens for insert with check (
  (autor in ('equipe','nota') and public.eh_equipe())
  or (autor = 'lojista' and exists (select 1 from public.chamados c where c.id = chamado_id and public.dono_da_loja(c.loja_id)))
);

-- Nota interna não muda o status; a primeira resposta da equipe atribui o chamado a quem respondeu.
create or replace function public.chamado_nova_msg() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.autor = 'nota' then return new; end if;
  update public.chamados
     set atualizado_em = now(),
         status = case when new.autor = 'equipe' then 'aguardando_lojista' else 'aguardando_equipe' end,
         atendente_id = case when new.autor = 'equipe' then coalesce(atendente_id, auth.uid()) else atendente_id end,
         atendente_nome = case when new.autor = 'equipe' then coalesce(atendente_nome, new.atendente_nome) else atendente_nome end
   where id = new.chamado_id;
  return new;
end $$;

create table if not exists public.respostas_rapidas (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  texto text not null,
  criado_em timestamptz not null default now()
);
alter table public.respostas_rapidas enable row level security;
drop policy if exists rr_equipe on public.respostas_rapidas;
create policy rr_equipe on public.respostas_rapidas for all using (public.eh_equipe()) with check (public.eh_equipe());
grant select, insert, update, delete on public.respostas_rapidas to authenticated;
grant all on public.respostas_rapidas to service_role;

-- Quem sou eu na equipe (nome que aparece nas respostas).
create or replace function public.minha_equipe() returns json language sql stable security definer set search_path = public as $$
  select case when public.eh_admin() then json_build_object('papel','admin','nome', 'Felippe')
              when public.eh_atendente() then json_build_object('papel','atendente','nome', (select nome from atendentes where user_id = auth.uid()))
              else null end;
$$;
revoke all on function public.minha_equipe() from public, anon;
grant execute on function public.minha_equipe() to authenticated;

-- Caixa de entrada: uma linha por conversa, com loja e última mensagem.
create or replace function public.suporte_inbox() returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(t order by t.atualizado_em desc), '[]'::json) from (
    select c.id, c.numero, c.motivo, c.status, c.atualizado_em, c.loja_id, l.nome as loja_nome, l.slug as loja_slug, l.logo_url, c.atendente_nome,
      m.texto as ultima_texto, m.autor as ultima_autor, jsonb_array_length(coalesce(m.anexos, '[]'::jsonb)) as ultima_anexos
    from chamados c join lojas l on l.id = c.loja_id
    left join lateral (select x.texto, x.autor, x.anexos from chamado_mensagens x where x.chamado_id = c.id order by x.criado_em desc limit 1) m on true
    where public.eh_equipe()
  ) t;
$$;
revoke all on function public.suporte_inbox() from public, anon;
grant execute on function public.suporte_inbox() to authenticated;

-- Ficha da loja para a equipe (sem expor dados sensíveis como Pix e CPF).
create or replace function public.suporte_ficha(p_loja uuid) returns json language plpgsql stable security definer set search_path = public as $$
declare r json;
begin
  if not public.eh_equipe() then return null; end if;
  select json_build_object(
    'email', (select u.email from auth.users u where u.id = l.dono_id),
    'loja', to_jsonb(l) - array['chave_env','cpf_hash','pix_saque','public_key','pix_chave','chave_pix','pix_nome','pix_cidade','mp_access_token','mp_token','infinitepay_token','dono_id'],
    'produtos', (select count(*) from produtos p where p.loja_id = l.id),
    'produtosAtivos', (select count(*) from produtos p where p.loja_id = l.id and p.ativo),
    'semFoto', (select count(*) from produtos p where p.loja_id = l.id and p.ativo and not exists (select 1 from produto_fotos f where f.produto_id = p.id)),
    'semPreco', (select count(*) from produtos p where p.loja_id = l.id and p.ativo and (p.preco is null or p.preco = 0)),
    'pedidos', (select count(*) from pedidos x where x.loja_id = l.id),
    'pedidosPagos', (select count(*) from pedidos x where x.loja_id = l.id and x.pagamento_status = 'approved'),
    'ultimoPedido', (select max(x.criado_em) from pedidos x where x.loja_id = l.id),
    'fornecedor', (select f.nome from fornecedores f where f.id = l.fornecedor_id),
    'comprovantePendente', exists (select 1 from comprovantes_pagamento c where c.loja_id = l.id and c.status = 'pendente')
  ) into r from lojas l where l.id = p_loja;
  return r;
end $$;
revoke all on function public.suporte_ficha(uuid) from public, anon;
grant execute on function public.suporte_ficha(uuid) to authenticated;
