"use client";
import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { card, Selo } from "../../painel/ui";
import { lerVitrine } from "@/lib/padroes";

type Dados = {
  email: string;
  loja: Record<string, unknown>;
  produtos: number;
  produtosAtivos: number;
  semFoto: number;
  semPreco: number;
  pedidos: number;
  pedidosPagos: number;
  ultimoPedido: string | null;
  fornecedor: string | null;
  comprovantePendente: boolean;
};

const dt = (iso: unknown) => (typeof iso === "string" && iso ? new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "nunca");
const dia = (iso: unknown) => (typeof iso === "string" && iso ? new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString("pt-BR") : "sem registro");

function Linha({ t, children }: { t: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-zinc-100 py-1.5 text-sm last:border-0">
      <span className="text-zinc-500">{t}</span>
      <span className="text-right font-medium text-zinc-900">{children}</span>
    </div>
  );
}

/** Ficha da loja para a equipe: tudo o que ajuda a entender o chamado sem pedir print ao lojista. */
export default function FichaLoja({ db, lojaId, fechada = false }: { db: SupabaseClient; lojaId: string; fechada?: boolean }) {
  const [d, setD] = useState<Dados | null>(null);
  const [aberta, setAberta] = useState(!fechada);

  useEffect(() => {
    let vivo = true;
    (async () => {
      const { data } = await db.rpc("suporte_ficha", { p_loja: lojaId });
      if (vivo && data) setD(data as Dados);
    })();
    return () => { vivo = false; };
  }, [db, lojaId]);

  if (!d) return <div className={`${card} mb-4 text-sm text-zinc-500`}>Carregando ficha da loja…</div>;
  const L = d.loja;
  const hoje = new Date().toISOString().slice(0, 10);
  const venc = typeof L.pago_ate === "string" ? L.pago_ate : null;
  const vencida = !!venc && venc < hoje;
  const vit = lerVitrine(L.vitrine);
  const prov = L.pagamento_provedor === "infinitepay" && L.infinitepay_handle ? `InfinitePay (${String(L.infinitepay_handle)})` : L.pagamentos_ativo ? "Mercado Pago" : null;
  const site = `https://${String(L.slug)}.catalogol.com`;

  return (
    <section className={`${card} mb-4`}>
      <button type="button" onClick={() => setAberta(!aberta)} className="flex w-full items-center justify-between gap-2 text-left">
        <h2 className="font-bold">Ficha da loja</h2>
        <span className="text-xs font-semibold text-zinc-500">{aberta ? "Esconder" : "Mostrar"}</span>
      </button>
      {aberta && (
        <div className="mt-2 grid gap-x-8 sm:grid-cols-2">
          <div>
            <Linha t="Loja"><a href={site} target="_blank" rel="noopener noreferrer" className="text-[#0a5cff] underline">{String(L.slug)}.catalogol.com</a></Linha>
            <Linha t="Nome do lojista">{L.dono_nome ? String(L.dono_nome) : "não informado"}</Linha>
            <Linha t="E-mail do lojista">{d.email}</Linha>
            <Linha t="WhatsApp">{L.whatsapp ? String(L.whatsapp) : "não informado"}</Linha>
            <Linha t="Criada em">{dia(L.criado_em)}</Linha>
            <Linha t="Status">
              {L.em_desenvolvimento ? <Selo cor="amarelo">Em desenvolvimento</Selo> : L.ativa ? <Selo cor="verde">Ativa</Selo> : <Selo cor="vermelho">Inativa</Selo>}
            </Linha>
            <Linha t="Plano">{String(L.plano ?? "mensal")}{L.valor_plano != null ? ` · R$ ${Number(L.valor_plano).toFixed(2).replace(".", ",")}` : ""}</Linha>
            <Linha t="Assinatura até">{venc ? <span className={vencida ? "font-bold text-red-600" : ""}>{dia(venc)}{vencida ? " (vencida)" : ""}</span> : "nunca pagou"}</Linha>
            {d.comprovantePendente && <Linha t="Comprovante">Pendente de aprovação</Linha>}
            <Linha t="Fornecedor">{d.fornecedor ?? "nenhum"}</Linha>
          </div>
          <div>
            <Linha t="Produtos">{d.produtosAtivos} ativos de {d.produtos}</Linha>
            {d.semFoto > 0 && <Linha t="Ativos sem foto"><span className="text-red-600">{d.semFoto}</span></Linha>}
            {d.semPreco > 0 && <Linha t="Ativos sem preço"><span className="text-red-600">{d.semPreco}</span></Linha>}
            <Linha t="Pedidos">{d.pedidos} ({d.pedidosPagos} pagos) · último: {dt(d.ultimoPedido)}</Linha>
            <Linha t="Modo de venda">{vit.modoVenda === "site" ? "Site (pagamento online)" : vit.modoVenda === "catalogo" ? "Catálogo (WhatsApp)" : "Os dois"}</Linha>
            <Linha t="Pagamento online">{prov ?? <span className="text-red-600">não conectado</span>}</Linha>
            <Linha t="WhatsApp visível no site">{vit.mostrarWhats ? "sim" : "não"}</Linha>
            <Linha t="Frete automático">{L.frete_ativo ? "ligado" : "desligado"}</Linha>
            <Linha t="Domínio próprio">{L.dominio_proprio ? `${String(L.dominio_proprio)} ${L.dominio_ok ? "(ok)" : "(pendente)"}` : "não tem"}</Linha>
            <Linha t="Atualização por Yupoo">{L.sync_ativo ? `ligada · última: ${dt(L.sync_ultimo)}` : "desligada"}</Linha>
            {d.fornecedor && <Linha t="Sync do fornecedor">última: {dt(L.forn_ultimo)}{L.forn_resumo ? ` · ${String(L.forn_resumo)}` : ""}</Linha>}
          </div>
        </div>
      )}
    </section>
  );
}
