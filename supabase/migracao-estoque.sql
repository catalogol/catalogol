-- Controle de estoque por produto e tamanho. Só vale para produtos com "rastrear_estoque" ligado.
alter table public.produtos add column if not exists rastrear_estoque boolean not null default false;
alter table public.produtos add column if not exists estoque jsonb not null default '{}'::jsonb;
alter table public.pedidos add column if not exists estoque_baixado boolean not null default false;

-- Dá baixa (sinal = -1) ou devolve (sinal = +1) o estoque dos itens de um pedido.
-- Na baixa de um pedido novo, falta de estoque cancela o pedido com a mensagem ESTOQUE|produto|tamanho|disponível.
create or replace function public.estoque_aplica(p_loja uuid, p_itens jsonb, p_sinal int, p_estrito boolean) returns void
language plpgsql security definer set search_path = public as $$
declare it jsonb; pid uuid; tam text; q int; r boolean; e jsonb; nm text; cur int;
begin
  if p_itens is null or jsonb_typeof(p_itens) <> 'array' then return; end if;
  for it in select * from jsonb_array_elements(p_itens) loop
    if coalesce(it->>'id','') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then continue; end if;
    pid := (it->>'id')::uuid; tam := coalesce(it->>'tamanho',''); q := greatest(coalesce((it->>'qtd')::int,0),0);
    if q = 0 then continue; end if;
    select rastrear_estoque, estoque, nome into r, e, nm from produtos where id = pid and loja_id = p_loja for update;
    if not found or not r then continue; end if;
    cur := coalesce((e->>tam)::int, 0);
    if p_sinal < 0 and cur < q and p_estrito then
      raise exception 'ESTOQUE|%|%|%', nm, tam, cur using errcode = 'P0001';
    end if;
    update produtos set estoque = jsonb_set(coalesce(estoque,'{}'::jsonb), array[tam], to_jsonb(greatest(cur + p_sinal * q, 0)), true) where id = pid;
  end loop;
end $$;
revoke all on function public.estoque_aplica(uuid, jsonb, int, boolean) from public;

-- Pedido novo: confere e baixa.
create or replace function public.pedidos_estoque_novo() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.estoque_aplica(new.loja_id, new.itens, -1, true);
  new.estoque_baixado := true;
  return new;
end $$;
drop trigger if exists pedidos_estoque_novo_t on public.pedidos;
create trigger pedidos_estoque_novo_t before insert on public.pedidos for each row execute function public.pedidos_estoque_novo();

-- Pedido cancelado ou perdido devolve ao estoque; se voltar a valer, baixa de novo.
create or replace function public.pedidos_estoque_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status is not distinct from old.status then return new; end if;
  if new.status in ('cancelado','perdido') and new.estoque_baixado then
    perform public.estoque_aplica(new.loja_id, new.itens, 1, false);
    new.estoque_baixado := false;
  elsif new.status not in ('cancelado','perdido') and not new.estoque_baixado then
    perform public.estoque_aplica(new.loja_id, new.itens, -1, false);
    new.estoque_baixado := true;
  end if;
  return new;
end $$;
drop trigger if exists pedidos_estoque_status_t on public.pedidos;
create trigger pedidos_estoque_status_t before update of status on public.pedidos for each row execute function public.pedidos_estoque_status();
