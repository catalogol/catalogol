"use client";
import { useCallback, useEffect, useState } from "react";
import { brl } from "@/lib/format";
import { useLoja } from "../LojaContext";
import { btn, card, Selo, Titulo } from "../ui";

type Item = { nome: string; tamanho: string; qtd: number; preco: number | null };
type Cliente = { nome: string; whatsapp: string; email: string | null; cep: string; rua: string; numero: string; complemento: string | null; bairro: string | null; cidade: string; uf: string; obs: string | null };
type Status = "novo" | "negociacao" | "pago" | "atendido" | "perdido" | "cancelado";
type Pedido = { id: string; numero: number | null; itens: Item[]; total: number | null; status: Status; cliente_nome: string | null; cliente: Cliente | null; criado_em: string; pagamento_status?: string | null; pagamento_meio?: string | null; pago_em?: string | null };

const COR = { novo: "amarelo", negociacao: "azul", pago: "verde", atendido: "verde", perdido: "cinza", cancelado: "cinza" } as const;
const ROTULO: Record<Status, string> = { novo: "Novo", negociacao: "Em negociação", pago: "Pago", atendido: "Concluído", perdido: "Venda perdida", cancelado: "Cancelado" };
const ORDEM: Status[] = ["novo", "negociacao", "pago", "atendido", "perdido", "cancelado"];
const ACAO: Record<Status, string> = { novo: "Voltar para novo", negociacao: "Em negociação", pago: "Marcar como pago", atendido: "Concluir pedido", perdido: "Venda perdida", cancelado: "Cancelar" };

export default function Pedidos() {
  const { loja, db } = useLoja();
  const [lista, setLista] = useState<Pedido[]>([]);
  const [filtro, setFiltro] = useState<"todos" | Pedido["status"]>("todos");
  const [aberto, setAberto] = useState<string | null>(null);
  const [carregou, setCarregou] = useState(false);

  const carrega = useCallback(async () => {
    const base = "id,numero,itens,total,status,cliente_nome,cliente,criado_em";
    let { data } = await db.from("pedidos").select(`${base},pagamento_status,pagamento_meio,pago_em`).eq("loja_id", loja.id).order("criado_em", { ascending: false }).limit(300);
    if (!data) ({ data } = await db.from("pedidos").select(base).eq("loja_id", loja.id).order("criado_em", { ascending: false }).limit(300));
    setLista((data as Pedido[]) ?? []);
    setCarregou(true);
  }, [db, loja.id]);

  useEffect(() => {
    carrega();
  }, [carrega]);

  async function muda(id: string, status: Pedido["status"]) {
    setLista((l) => l.map((p) => (p.id === id ? { ...p, status } : p)));
    await db.from("pedidos").update({ status }).eq("id", id);
  }
  const [linkMsg, setLinkMsg] = useState("");
  async function gerarLink(p: Pedido) {
    const sugestao = (p.total ?? 0).toFixed(2).replace(".", ",");
    const v = prompt("Valor a cobrar em R$ (some o frete, se quiser):", sugestao);
    if (v == null) return;
    const valor = Number(v.replace(/\./g, "").replace(",", "."));
    if (!(valor > 0)) return setLinkMsg("Valor inválido.");
    setLinkMsg("Gerando link...");
    const { data: sessao } = await db.auth.getSession();
    const r = await fetch("/api/mp/pagar", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${sessao.session!.access_token}` }, body: JSON.stringify({ pedido_id: p.id, valor }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !d.url) return setLinkMsg(d.erro ?? "Não consegui gerar o link.");
    try { await navigator.clipboard.writeText(d.url); setLinkMsg("Link de pagamento copiado! Cole na conversa com o cliente."); } catch { setLinkMsg(d.url); }
  }
  async function apaga(id: string) {
    if (!confirm("Apagar este pedido do histórico?")) return;
    setLista((l) => l.filter((p) => p.id !== id));
    await db.from("pedidos").delete().eq("id", id);
  }

  const mostrados = lista.filter((p) => filtro === "todos" || p.status === filtro);

  return (
    <div>
      <Titulo>Pedidos</Titulo>
      <div className="mb-3 flex flex-wrap gap-2">
        {(["todos", ...ORDEM] as const).map((f) => (
          <button key={f} onClick={() => setFiltro(f)} className={`rounded-full border px-3 py-1 text-sm ${filtro === f ? "border-transparent p-btn-primario" : "border-zinc-300 bg-white"}`}>
            {f === "todos" ? "Todos" : ROTULO[f]} ({f === "todos" ? lista.length : lista.filter((p) => p.status === f).length})
          </button>
        ))}
      </div>
      {linkMsg && <p className="mb-3 rounded-xl border border-zinc-200 bg-white p-3 text-sm break-all">{linkMsg}</p>}
      <div className={`${card} !p-0 overflow-hidden`}>
        {carregou && mostrados.length === 0 && (
          <p className="p-6 text-sm text-zinc-500">
            Nenhum pedido por aqui. Cada vez que um cliente toca em “Enviar pedido pelo WhatsApp” no seu catálogo, o pedido é registrado nesta lista.
          </p>
        )}
        <ul className="divide-y divide-zinc-100">
          {mostrados.map((p) => (
            <li key={p.id}>
              <button onClick={() => setAberto(aberto === p.id ? null : p.id)} className="flex w-full items-center gap-3 p-3 text-left text-sm hover:bg-zinc-50">
                <span className="w-14 font-semibold">#{p.numero}</span>
                <span className="flex-1">
                  {p.cliente_nome || "Cliente"}
                  <span className="block text-xs text-zinc-400">{new Date(p.criado_em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })} · {p.itens.reduce((s, i) => s + i.qtd, 0)} item(ns)</span>
                </span>
                <Selo cor={COR[p.status]}>{ROTULO[p.status]}</Selo>
                <span className="w-24 text-right font-semibold">{brl(p.total)}</span>
              </button>
              {aberto === p.id && (
                <div className="space-y-3 bg-zinc-50 p-4 text-sm">
                  <ul className="space-y-1">
                    {p.itens.map((i, k) => (
                      <li key={k} className="flex justify-between">
                        <span>{i.qtd}x {i.nome} <span className="text-zinc-500">({i.tamanho})</span></span>
                        <span>{i.preco != null ? brl(i.preco * i.qtd) : "—"}</span>
                      </li>
                    ))}
                  </ul>
                  {p.cliente && (
                    <div className="rounded-xl border border-zinc-200 bg-white p-3 text-[13px] leading-relaxed">
                      <p className="font-bold">{p.cliente.nome}</p>
                      <p>
                        WhatsApp:{" "}
                        <a className="font-semibold text-[#0a5cff]" href={`https://wa.me/55${p.cliente.whatsapp.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer">{p.cliente.whatsapp}</a>
                        {p.cliente.email && <> · {p.cliente.email}</>}
                      </p>
                      <p>{p.cliente.rua}, {p.cliente.numero}{p.cliente.complemento ? ` - ${p.cliente.complemento}` : ""} · {p.cliente.bairro ? `${p.cliente.bairro} · ` : ""}{p.cliente.cidade}/{p.cliente.uf} · CEP {p.cliente.cep}</p>
                      {p.cliente.obs && <p className="text-zinc-500">Obs.: {p.cliente.obs}</p>}
                    </div>
                  )}
                  {p.pagamento_status && (
                    <p className="text-[13px]">
                      <b>Pagamento:</b> {p.pagamento_status === "approved" ? "aprovado" : p.pagamento_status === "pending" || p.pagamento_status === "in_process" ? "aguardando" : "não concluído"}
                      {p.pagamento_meio ? ` · ${p.pagamento_meio === "credit_card" ? "cartão de crédito" : p.pagamento_meio === "bank_transfer" ? "Pix" : p.pagamento_meio}` : ""}
                      {p.pago_em ? ` · ${new Date(p.pago_em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}` : ""}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    {p.pagamento_status !== "approved" && <button className={btn} onClick={() => gerarLink(p)}>Gerar link de pagamento</button>}
                    {ORDEM.filter((st) => st !== p.status).map((st) => <button key={st} className={btn} onClick={() => muda(p.id, st)}>{ACAO[st]}</button>)}
                    <button className={`${btn} text-red-700`} onClick={() => apaga(p.id)}>Apagar</button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
