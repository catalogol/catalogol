-- Loja criada pelo admin para um cliente: o painel fica liberado sem pagamento enquanto em_desenvolvimento = true.
-- Ao entregar (em_desenvolvimento = false) a loja volta a exigir o pagamento da hospedagem no primeiro acesso.
alter table public.lojas add column if not exists em_desenvolvimento boolean not null default false;
-- (lojas_protege_campos também bloqueia o lojista de mexer em em_desenvolvimento)

-- O catálogo público lê lojas em desenvolvimento (para o admin conferir o site pelo link). Pedidos continuam só em lojas ativas.
drop policy if exists lojas_publico_le on public.lojas;
create policy lojas_publico_le on public.lojas for select using (ativa = true or em_desenvolvimento = true);
drop policy if exists produtos_publico_le on public.produtos;
create policy produtos_publico_le on public.produtos for select using (
  ativo = true and exists (select 1 from public.lojas l where l.id = loja_id and (l.ativa or l.em_desenvolvimento))
);
drop policy if exists fotos_publico_le on public.produto_fotos;
create policy fotos_publico_le on public.produto_fotos for select using (
  exists (select 1 from public.lojas l where l.id = loja_id and (l.ativa or l.em_desenvolvimento))
);
