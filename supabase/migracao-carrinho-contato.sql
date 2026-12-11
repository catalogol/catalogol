-- Carrinho abandonado com contato: o lojista vê quem deixou o pedido pela metade e consegue chamar a pessoa.
alter table public.carrinhos add column if not exists nome text;
alter table public.carrinhos add column if not exists whatsapp text;
alter table public.carrinhos add column if not exists email text;
alter table public.carrinhos add column if not exists abordado_em timestamptz;

-- Mantém o contato ao atualizar o carrinho; se os itens mudarem, o carrinho volta a precisar de abordagem.
create or replace function public.salva_carrinho(p_loja uuid, p_visitante text, p_itens jsonb, p_total numeric) returns void
language plpgsql security definer set search_path = public as $$
begin
  if length(p_visitante) < 8 or length(p_visitante) > 64 or jsonb_typeof(p_itens) <> 'array' or jsonb_array_length(p_itens) > 60 then return; end if;
  if not exists (select 1 from lojas where id = p_loja and ativa) then return; end if;
  insert into carrinhos (loja_id, visitante, itens, total, convertido, atualizado_em)
  values (p_loja, p_visitante, p_itens, p_total, false, now())
  on conflict (loja_id, visitante) do update set
    convertido = case when carrinhos.convertido and carrinhos.itens = excluded.itens then true else false end,
    abordado_em = case when carrinhos.itens = excluded.itens then carrinhos.abordado_em else null end,
    itens = excluded.itens, total = excluded.total,
    atualizado_em = case when carrinhos.convertido and carrinhos.itens = excluded.itens then carrinhos.atualizado_em else now() end;
end $$;

-- O cliente preenche nome/WhatsApp/e-mail no checkout: guarda no carrinho dele.
create or replace function public.salva_contato_carrinho(p_loja uuid, p_visitante text, p_nome text, p_whatsapp text, p_email text) returns void
language plpgsql security definer set search_path = public as $$
declare tel text := regexp_replace(coalesce(p_whatsapp, ''), '\D', '', 'g');
begin
  if length(p_visitante) < 8 or length(p_visitante) > 64 then return; end if;
  update carrinhos set
    nome = nullif(left(trim(coalesce(p_nome, '')), 80), ''),
    whatsapp = case when length(tel) between 10 and 15 then tel else null end,
    email = case when p_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then left(lower(trim(p_email)), 120) else null end
  where loja_id = p_loja and visitante = p_visitante and not convertido;
end $$;
revoke all on function public.salva_contato_carrinho(uuid, text, text, text, text) from public;
grant execute on function public.salva_contato_carrinho(uuid, text, text, text, text) to anon, authenticated;

-- O lojista marca que já chamou a pessoa.
create or replace function public.marca_carrinho_abordado(p_loja uuid, p_visitante text, p_desfaz boolean default false) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.dono_da_loja(p_loja) then return; end if;
  update carrinhos set abordado_em = case when p_desfaz then null else now() end where loja_id = p_loja and visitante = p_visitante;
end $$;
revoke all on function public.marca_carrinho_abordado(uuid, text, boolean) from public;
grant execute on function public.marca_carrinho_abordado(uuid, text, boolean) to authenticated;
