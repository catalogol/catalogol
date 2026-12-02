-- Catalogol: esquema multi-tenant. Cole no SQL Editor do Supabase e rode uma vez.
-- Cada lojista (loja) enxerga e edita apenas os próprios dados (RLS).

create extension if not exists "pgcrypto";

-- Lojas (um registro por cliente pagante)
create table if not exists public.lojas (
  id uuid primary key default gen_random_uuid(),
  dono_id uuid not null references auth.users(id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$'),
  nome text not null,
  logo_url text,
  cor_principal text not null default '#0A5CFF',
  whatsapp text,                         -- só dígitos, com DDI (ex.: 5521999999999)
  margem_percentual numeric(6,2) not null default 0,
  ativa boolean not null default true,   -- o admin pode desligar quem não pagou
  plano text not null default 'mensal' check (plano in ('mensal','anual')),
  pago_ate date,
  criado_em timestamptz not null default now()
);
create index if not exists lojas_dono_idx on public.lojas(dono_id);

-- Produtos de cada loja (um álbum do Yupoo = um produto)
create table if not exists public.produtos (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.lojas(id) on delete cascade,
  yupoo_album_id text,                   -- evita importar o mesmo álbum duas vezes
  titulo_original text,
  nome text not null,
  time_nome text,
  temporada text,
  modelo text,                           -- Home, Away, Third, Treino, Retrô...
  categoria text,                        -- Torcedor, Jogador, Feminino, Infantil, Retrô, Treino...
  tamanhos text,                         -- ex.: 'S-4XL'
  preco numeric(10,2),                   -- preço de venda definido pelo lojista
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  unique (loja_id, yupoo_album_id)
);
create index if not exists produtos_loja_idx on public.produtos(loja_id, ativo);

create table if not exists public.produto_fotos (
  id uuid primary key default gen_random_uuid(),
  produto_id uuid not null references public.produtos(id) on delete cascade,
  loja_id uuid not null references public.lojas(id) on delete cascade,
  url text not null,                     -- endereço público no R2
  ordem int not null default 0
);
create index if not exists fotos_produto_idx on public.produto_fotos(produto_id, ordem);

-- Pedidos enviados pelo WhatsApp (registro opcional para métricas)
create table if not exists public.pedidos (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.lojas(id) on delete cascade,
  itens jsonb not null,
  total numeric(10,2),
  criado_em timestamptz not null default now()
);

-- Quem é administrador da plataforma (você)
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create or replace function public.eh_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- RLS
alter table public.lojas enable row level security;
alter table public.produtos enable row level security;
alter table public.produto_fotos enable row level security;
alter table public.pedidos enable row level security;
alter table public.admins enable row level security;

-- Lojas: o dono gerencia a própria; o público lê lojas ativas (catálogo)
create policy lojas_publico_le on public.lojas for select using (ativa = true);
create policy lojas_dono_le on public.lojas for select using (dono_id = auth.uid() or public.eh_admin());
create policy lojas_dono_cria on public.lojas for insert with check (dono_id = auth.uid());
create policy lojas_dono_edita on public.lojas for update using (dono_id = auth.uid() or public.eh_admin());

-- Produtos e fotos: o público lê os ativos de lojas ativas; o dono gerencia os seus
create policy produtos_publico_le on public.produtos for select using (
  ativo = true and exists (select 1 from public.lojas l where l.id = loja_id and l.ativa)
);
create policy produtos_dono_tudo on public.produtos for all using (
  exists (select 1 from public.lojas l where l.id = loja_id and (l.dono_id = auth.uid() or public.eh_admin()))
) with check (
  exists (select 1 from public.lojas l where l.id = loja_id and (l.dono_id = auth.uid() or public.eh_admin()))
);

create policy fotos_publico_le on public.produto_fotos for select using (
  exists (select 1 from public.lojas l where l.id = loja_id and l.ativa)
);
create policy fotos_dono_tudo on public.produto_fotos for all using (
  exists (select 1 from public.lojas l where l.id = loja_id and (l.dono_id = auth.uid() or public.eh_admin()))
) with check (
  exists (select 1 from public.lojas l where l.id = loja_id and (l.dono_id = auth.uid() or public.eh_admin()))
);

-- Pedidos: qualquer visitante registra um pedido; só o dono lê
create policy pedidos_visitante_cria on public.pedidos for insert with check (
  exists (select 1 from public.lojas l where l.id = loja_id and l.ativa)
);
create policy pedidos_dono_le on public.pedidos for select using (
  exists (select 1 from public.lojas l where l.id = loja_id and (l.dono_id = auth.uid() or public.eh_admin()))
);

-- admins: ninguém lê pela API (só a função eh_admin consulta)
-- Para se tornar admin, rode no SQL Editor:
--   insert into public.admins(user_id) select id from auth.users where email = 'SEU_EMAIL';

-- Permissões de acesso pela API (necessárias em projetos novos do Supabase).
-- As regras de RLS acima continuam decidindo quem vê e edita cada linha.
grant usage on schema public to anon, authenticated;
grant select on public.lojas, public.produtos, public.produto_fotos to anon;
grant insert on public.pedidos to anon, authenticated;
grant select, insert, update on public.lojas to authenticated;
grant select, insert, update, delete on public.produtos, public.produto_fotos to authenticated;
grant select on public.pedidos to authenticated;
-- A tabela admins não é liberada para a API de propósito.
