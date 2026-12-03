-- Checkout transparente (Pix e cartão dentro do catálogo) + detalhes completos do pagamento no pedido.
alter table public.lojas_mp add column if not exists public_key text;

alter table public.pedidos add column if not exists pagamento_bandeira text;   -- visa, master, pix...
alter table public.pedidos add column if not exists pagamento_parcelas int;
alter table public.pedidos add column if not exists pagamento_detalhe text;    -- motivo (ex.: pending_review_manual, cc_rejected_...)
alter table public.pedidos add column if not exists valor_liquido numeric(10,2);

-- Numeração automática dos pedidos precisa poder ser usada por quem registra o pedido.
grant usage, select on all sequences in schema public to anon, authenticated, service_role;
