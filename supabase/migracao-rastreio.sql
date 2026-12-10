alter table pedidos add column if not exists rastreio_codigo text;
alter table pedidos add column if not exists rastreio_transportadora text;
alter table pedidos add column if not exists enviado_em timestamptz;
