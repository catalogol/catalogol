-- Aparência da loja + escudos enviados pelo admin. Rode uma vez no SQL Editor do Supabase.
alter table public.lojas
  add column if not exists slogan text,
  add column if not exists aviso text,
  add column if not exists cor_secundaria text not null default '#111111',
  add column if not exists banners jsonb not null default '[]'::jsonb;

create table if not exists public.escudos_extra (
  slug text primary key,
  nome text not null,
  url text not null,
  criado_em timestamptz not null default now()
);
alter table public.escudos_extra enable row level security;
drop policy if exists escudos_publico_le on public.escudos_extra;
drop policy if exists escudos_admin_escreve on public.escudos_extra;
create policy escudos_publico_le on public.escudos_extra for select using (true);
create policy escudos_admin_escreve on public.escudos_extra for all using (public.eh_admin()) with check (public.eh_admin());

grant select on public.escudos_extra to anon, authenticated;
grant insert, update, delete on public.escudos_extra to authenticated;
