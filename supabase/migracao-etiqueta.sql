-- Etiqueta de envio: dados do remetente (lojista) e controle da etiqueta de cada pedido.
alter table public.lojas_frete add column if not exists rem_nome text;
alter table public.lojas_frete add column if not exists rem_telefone text;
alter table public.lojas_frete add column if not exists rem_email text;
alter table public.lojas_frete add column if not exists rem_rua text;
alter table public.lojas_frete add column if not exists rem_numero text;
alter table public.lojas_frete add column if not exists rem_complemento text;
alter table public.lojas_frete add column if not exists rem_bairro text;
alter table public.lojas_frete add column if not exists rem_cidade text;
alter table public.lojas_frete add column if not exists rem_uf text;

alter table public.pedidos add column if not exists etiqueta_id text;          -- id da etiqueta na SuperFrete / Melhor Envio
alter table public.pedidos add column if not exists etiqueta_provedor text;
alter table public.pedidos add column if not exists etiqueta_em timestamptz;   -- preenchido só depois de paga
alter table public.pedidos add column if not exists etiqueta_valor numeric(10,2);
