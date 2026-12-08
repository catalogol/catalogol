-- Só o administrador enxerga o e-mail de cadastro de cada loja (vem de auth.users).
create or replace function public.admin_emails() returns table (loja_id uuid, email text)
language sql security definer set search_path = public, auth as $$
  select l.id, u.email::text from lojas l join auth.users u on u.id = l.dono_id where public.eh_admin();
$$;
revoke all on function public.admin_emails() from public;
grant execute on function public.admin_emails() to authenticated;
