alter table public.lojas_frete add column if not exists provedor text not null default 'superfrete';
alter table public.lojas_frete drop constraint if exists lojas_frete_provedor_ok;
alter table public.lojas_frete add constraint lojas_frete_provedor_ok check (provedor in ('superfrete','melhorenvio'));
