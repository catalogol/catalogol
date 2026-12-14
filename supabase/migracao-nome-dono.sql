-- Nome completo do lojista (pedido no cadastro; quem já tinha conta informa uma vez ao abrir o painel).
alter table public.lojas add column if not exists dono_nome text;

-- A Ficha da loja (admin) precisa ler o nome do fornecedor; só o admin enxerga a tabela pelo navegador.
drop policy if exists fornecedores_admin_le on public.fornecedores;
create policy fornecedores_admin_le on public.fornecedores for select using (public.eh_admin());
