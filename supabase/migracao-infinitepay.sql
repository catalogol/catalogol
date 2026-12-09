-- Pagamento online também pela InfinitePay (Checkout Integrado): o lojista só informa a InfiniteTag (handle).
-- A loja usa um provedor por vez: 'mercadopago' ou 'infinitepay'.
alter table public.lojas add column if not exists infinitepay_handle text;
alter table public.lojas add column if not exists pagamento_provedor text not null default 'mercadopago';
-- Valor (em centavos) do link gerado para o pedido: a confirmação só vale se a InfinitePay confirmar pelo menos esse valor.
alter table public.pedidos add column if not exists infinitepay_valor integer;
