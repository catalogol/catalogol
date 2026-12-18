alter table public.lojas add column if not exists ultimo_acesso timestamptz;
create or replace function public.registrar_acesso() returns void
language sql security definer set search_path = public as $$
  update lojas set ultimo_acesso = now()
  where dono_id = auth.uid() and (ultimo_acesso is null or ultimo_acesso < now() - interval '1 minute');
$$;
revoke all on function public.registrar_acesso() from public;
grant execute on function public.registrar_acesso() to authenticated;
create or replace function public.admin_acessos() returns table (loja_id uuid, ultimo_acesso timestamptz, ultimo_login timestamptz)
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not public.eh_admin() then raise exception 'Sem acesso.'; end if;
  return query select l.id, l.ultimo_acesso, u.last_sign_in_at from public.lojas l left join auth.users u on u.id = l.dono_id;
end $$;
revoke all on function public.admin_acessos() from public;
grant execute on function public.admin_acessos() to authenticated;

-- Visto por último: usa o maior entre o sinal de presença, o último login e a última renovação de sessão
-- (lojista que já estava logado e abre o painel não gera "login" novo; o sinal do navegador pode falhar).
create or replace function public.admin_acessos() returns table (loja_id uuid, ultimo_acesso timestamptz, ultimo_login timestamptz)
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not public.eh_admin() then raise exception 'Sem acesso.'; end if;
  return query select l.id,
    greatest(l.ultimo_acesso, u.last_sign_in_at, (select max(greatest(s.refreshed_at, s.updated_at)) at time zone 'UTC' from auth.sessions s where s.user_id = l.dono_id)),
    u.last_sign_in_at
  from public.lojas l left join auth.users u on u.id = l.dono_id;
end $$;
