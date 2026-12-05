-- Só o servidor (service role / Mercado Pago via webhook) escreve dados de pagamento do pedido.
-- Dono da loja e visitantes não conseguem marcar um pedido como pago nem mexer no valor pago.
create or replace function public.pedidos_protege_pagamento() returns trigger
language plpgsql set search_path = public as $$
begin
  if coalesce(auth.role(), '') = 'service_role' or current_user in ('postgres', 'supabase_admin', 'service_role') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.pagamento_id := null; new.pagamento_status := null; new.pagamento_meio := null;
    new.pagamento_bandeira := null; new.pagamento_parcelas := null; new.pagamento_detalhe := null;
    new.valor_pago := null; new.valor_liquido := null; new.pago_em := null;
  else
    new.pagamento_id := old.pagamento_id; new.pagamento_status := old.pagamento_status; new.pagamento_meio := old.pagamento_meio;
    new.pagamento_bandeira := old.pagamento_bandeira; new.pagamento_parcelas := old.pagamento_parcelas; new.pagamento_detalhe := old.pagamento_detalhe;
    new.valor_pago := old.valor_pago; new.valor_liquido := old.valor_liquido; new.pago_em := old.pago_em;
  end if;
  return new;
end $$;
drop trigger if exists pedidos_protege_pagamento_t on public.pedidos;
create trigger pedidos_protege_pagamento_t before insert or update on public.pedidos for each row execute function public.pedidos_protege_pagamento();
