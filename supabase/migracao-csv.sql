-- Importação por CSV (Shopify / Nuvemshop): id externo para não duplicar ao reimportar.
-- Fica separado de yupoo_album_id para a atualização automática do Yupoo nunca mexer nesses produtos.
alter table public.produtos add column if not exists csv_id text;
create unique index if not exists produtos_csv_id_uq on public.produtos(loja_id, csv_id) where csv_id is not null;
