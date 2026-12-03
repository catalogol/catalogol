-- Faturamento total de pedidos pagos pelo Catalogol (Pix/cartão aprovados) da loja do usuário.
create or replace function public.faturamento_catalogol() returns numeric
language sql stable security definer set search_path = public as $$
  select coalesce(sum(p.valor_pago), 0)
  from pedidos p join lojas l on l.id = p.loja_id
  where l.dono_id = auth.uid() and p.pagamento_status = 'approved';
$$;
revoke all on function public.faturamento_catalogol() from public;
grant execute on function public.faturamento_catalogol() to authenticated;
