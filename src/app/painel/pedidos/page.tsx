"use client";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { brl } from "@/lib/format";
import { linkRastreio } from "@/lib/rastreio";
import { useLoja } from "../LojaContext";
import { btn, campo, card, Selo, Titulo } from "../ui";

type Item = { nome: string; tamanho: string; qtd: number; preco: number | null; personalizacao?: string };
type Cliente = { nome: string; whatsapp: string; email: string | null; cep: string; rua: string; numero: string; complemento: string | null; bairro: string | null; cidade: string; uf: string; obs: string | null };
type Status = "novo" | "negociacao" | "pago" | "atendido" | "perdido" | "cancelado";
type Pedido = { id: string; numero: number | null; itens: Item[]; total: number | null; status: Status; cliente_nome: string | null; cliente: Cliente | null; criado_em: string; pagamento_id?: string | null; pagamento_status?: string | null; pagamento_meio?: string | null; pagamento_bandeira?: string | null; pagamento_parcelas?: number | null; pagamento_detalhe?: string | null; rastreio_codigo?: string | null; rastreio_transportadora?: string | null; enviado_em?: string | null; valor_pago?: number | null; valor_liquido?: number | null; pago_em?: string | null; cupom_codigo?: string | null; desconto?: number | null; frete_nome?: string | null; frete_valor?: number | null; frete_prazo?: number | null; frete_servico?: string | null; etiqueta_id?: string | null; etiqueta_em?: string | null; etiqueta_valor?: number | null };

const COR = { novo: "amarelo", negociacao: "azul", pago: "verde", atendido: "verde", perdido: "cinza", cancelado: "cinza" } as const;
const ROTULO: Record<Status, string> = { novo: "Novo", negociacao: "Em negociação", pago: "Pago", atendido: "Concluído", perdido: "Venda perdida", cancelado: "Cancelado" };
const ORDEM: Status[] = ["novo", "negociacao", "pago", "atendido", "perdido", "cancelado"];
const ACAO: Record<Status, string> = { novo: "Voltar para novo", negociacao: "Em negociação", pago: "Marcar como pago", atendido: "Concluir pedido", perdido: "Venda perdida", cancelado: "Cancelar" };

const DETALHE: Record<string, string> = {
  pending_review_manual: "Em análise manual pelo Mercado Pago",
  pending_contingency: "Processando, aguardando confirmação do banco",
  pending_waiting_transfer: "Aguardando o cliente pagar o Pix",
  pending_waiting_payment: "Aguardando o cliente pagar",
  expired: "O tempo para pagar acabou",
  cc_rejected_insufficient_amount: "Saldo ou limite insuficiente",
  cc_rejected_bad_filled_security_code: "Código de segurança incorreto",
  cc_rejected_bad_filled_date: "Data de validade incorreta",
  cc_rejected_bad_filled_other: "Dados do cartão incorretos",
  cc_rejected_call_for_authorize: "O banco pediu autorização",
  cc_rejected_card_disabled: "Cartão desabilitado",
  cc_rejected_high_risk: "Recusado por segurança",
  cc_rejected_other_reason: "Recusado pelo banco emissor",
};

/** Situação do pagamento em palavras simples + cor do selo. */
function situacao(p: Pedido): { rotulo: string; cor: "verde" | "amarelo" | "vermelho" | "cinza" | "azul" } {
  const st = p.pagamento_status;
  const pix = p.pagamento_meio === "bank_transfer" || p.pagamento_bandeira === "pix";
  if (!st) return { rotulo: "Sem pagamento online", cor: "cinza" };
  if (st === "approved") return { rotulo: "Pagamento aprovado", cor: "verde" };
  if (st === "in_process" || st === "authorized" || st === "in_mediation") return { rotulo: "Em análise", cor: "amarelo" };
  if (st === "pending") return { rotulo: pix ? "Aguardando Pix" : "Aguardando pagamento", cor: "amarelo" };
  if (st === "rejected") return { rotulo: "Recusado", cor: "vermelho" };
  if (st === "cancelled" || st === "canceled" || st === "expired") return { rotulo: "Expirado/cancelado", cor: "cinza" };
  if (st === "refunded" || st === "charged_back") return { rotulo: st === "refunded" ? "Reembolsado" : "Estornado", cor: "vermelho" };
  return { rotulo: "Aguardando pagamento", cor: "amarelo" };
}
function forma(p: Pedido) {
  if (p.pagamento_meio === "bank_transfer" || p.pagamento_bandeira === "pix") return "Pix";
  if (p.pagamento_meio === "credit_card") {
    const par = p.pagamento_parcelas && p.pagamento_parcelas > 1 ? `${p.pagamento_parcelas}x` : "à vista";
    return `Cartão de crédito${p.pagamento_bandeira ? ` ${p.pagamento_bandeira.toUpperCase()}` : ""} · ${par}`;
  }
  return p.pagamento_meio ?? null;
}
const totalFinal = (p: Pedido) => (p.total == null ? null : Math.round((p.total - Number(p.desconto ?? 0) + Number(p.frete_valor ?? 0)) * 100) / 100);
const dh = (iso: string) => new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

export default function Pedidos() {
  return <Suspense fallback={null}><PedidosLista /></Suspense>;
}

function PedidosLista() {
  const { loja, db } = useLoja();
  const [lista, setLista] = useState<Pedido[]>([]);
  const params = useSearchParams();
  const st0 = params.get("status");
  const [filtro, setFiltro] = useState<"todos" | Pedido["status"]>(["novo", "negociacao", "pago", "atendido", "perdido", "cancelado"].includes(st0 ?? "") ? (st0 as Pedido["status"]) : "todos");
  const [busca, setBusca] = useState("");
  const [periodo, setPeriodo] = useState("todos");
  const [pgto, setPgto] = useState(params.get("pagamento") ?? "todos");
  const [extra, setExtra] = useState("todos");
  const [aberto, setAberto] = useState<string | null>(null);
  const [carregou, setCarregou] = useState(false);

  const carrega = useCallback(async () => {
    const base = "id,numero,itens,total,status,cliente_nome,cliente,criado_em";
    let { data } = await db.from("pedidos").select(`${base},pagamento_id,pagamento_status,pagamento_meio,pagamento_bandeira,pagamento_parcelas,pagamento_detalhe,rastreio_codigo,rastreio_transportadora,enviado_em,valor_pago,valor_liquido,pago_em,cupom_codigo,desconto,frete_nome,frete_valor,frete_prazo,frete_servico,etiqueta_id,etiqueta_em,etiqueta_valor`).eq("loja_id", loja.id).order("criado_em", { ascending: false }).limit(300);
    if (!data) ({ data } = await db.from("pedidos").select(`${base},pagamento_id,pagamento_status,pagamento_meio,pagamento_bandeira,pagamento_parcelas,pagamento_detalhe,rastreio_codigo,rastreio_transportadora,enviado_em,valor_pago,valor_liquido,pago_em,cupom_codigo,desconto,frete_nome,frete_valor,frete_prazo`).eq("loja_id", loja.id).order("criado_em", { ascending: false }).limit(300));
    if (!data) ({ data } = await db.from("pedidos").select(`${base},pagamento_status,pagamento_meio,pago_em`).eq("loja_id", loja.id).order("criado_em", { ascending: false }).limit(300));
    if (!data) ({ data } = await db.from("pedidos").select(base).eq("loja_id", loja.id).order("criado_em", { ascending: false }).limit(300));
    setLista((data as Pedido[]) ?? []);
    setCarregou(true);
  }, [db, loja.id]);

  useEffect(() => {
    carrega();
  }, [carrega]);

  const [rastreio, setRastreio] = useState<Record<string, { c: string; t: string }>>({});
  async function salvaRastreio(p: Pedido) {
    const r = rastreio[p.id] ?? { c: p.rastreio_codigo ?? "", t: p.rastreio_transportadora ?? "" };
    const codigo = r.c.trim();
    const upd = { rastreio_codigo: codigo || null, rastreio_transportadora: r.t.trim() || null, enviado_em: codigo ? (p.enviado_em ?? new Date().toISOString()) : null };
    const { error } = await db.from("pedidos").update(upd).eq("id", p.id);
    if (error) { alert("Não consegui salvar. Rode a migração de rastreio no banco."); return; }
    setLista((l) => l.map((x) => (x.id === p.id ? { ...x, ...upd } : x)));
  }
  const [etq, setEtq] = useState<{ ocupado?: string; url?: Record<string, string>; erro?: Record<string, string> }>({});
  async function geraEtiqueta(p: Pedido) {
    const jaTem = !!p.etiqueta_em;
    if (!jaTem && !confirm(`Gerar a etiqueta do pedido #${p.numero}?\n\nO valor do frete (${p.frete_nome ?? "serviço escolhido"}) é cobrado do saldo da sua conta na SuperFrete/Melhor Envio.`)) return;
    setEtq((e) => ({ ...e, ocupado: p.id, erro: { ...e.erro, [p.id]: "" } }));
    try {
      const token = (await db.auth.getSession()).data.session?.access_token;
      const r = await fetch("/api/frete/etiqueta", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ pedido_id: p.id }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.url) throw new Error(d.erro ?? "Não consegui gerar a etiqueta.");
      setEtq((e) => ({ ...e, ocupado: undefined, url: { ...e.url, [p.id]: d.url } }));
      window.open(d.url, "_blank", "noopener,noreferrer");
      carrega();
    } catch (err) {
      setEtq((e) => ({ ...e, ocupado: undefined, erro: { ...e.erro, [p.id]: err instanceof Error ? err.message : "Erro ao gerar a etiqueta." } }));
      carrega();
    }
  }
  function avisaRastreio(p: Pedido) {
    if (!p.cliente || !p.rastreio_codigo) return;
    const url = `https://${loja.slug}.catalogol.com/rastreio?n=${p.numero}`;
    const msg = `Olá, ${p.cliente.nome.split(" ")[0]}! Seu pedido #${p.numero} da ${loja.nome} foi enviado. 📦\n\nCódigo de rastreio: ${p.rastreio_codigo}${p.rastreio_transportadora ? ` (${p.rastreio_transportadora})` : ""}\nAcompanhe aqui: ${url}`;
    window.open(`https://wa.me/55${p.cliente.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
  }

  async function muda(id: string, status: Pedido["status"]) {
    setLista((l) => l.map((p) => (p.id === id ? { ...p, status } : p)));
    await db.from("pedidos").update({ status }).eq("id", id);
  }
  const [linkMsg, setLinkMsg] = useState("");
  async function gerarLink(p: Pedido) {
    const sugestao = (totalFinal(p) ?? 0).toFixed(2).replace(".", ",");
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

  const mostrados = lista.filter((p) => {
    if (filtro !== "todos" && p.status !== filtro) return false;
    if (busca.trim()) {
      const q = busca.trim().toLowerCase().replace(/^#/, "");
      const alvo = `${p.numero ?? ""} ${p.cliente_nome ?? ""} ${p.cliente?.whatsapp ?? ""} ${p.cliente?.cidade ?? ""}`.toLowerCase();
      if (!alvo.includes(q)) return false;
    }
    if (periodo !== "todos") {
      const ini = new Date(); ini.setHours(0, 0, 0, 0);
      const t = new Date(p.criado_em).getTime();
      const h = ini.getTime();
      if (periodo === "hoje" && t < h) return false;
      if (periodo === "ontem" && (t < h - 864e5 || t >= h)) return false;
      if (["7", "30", "90"].includes(periodo) && t < h - (Number(periodo) - 1) * 864e5) return false;
    }
    if (pgto === "pago" && p.pagamento_status !== "approved") return false;
    if (pgto === "pendente" && !(p.pagamento_status && p.pagamento_status !== "approved" && p.pagamento_status !== "rejected" && p.pagamento_status !== "cancelled")) return false;
    if (pgto === "sem" && p.pagamento_status) return false;
    if (pgto === "pix" && p.pagamento_meio !== "bank_transfer") return false;
    if (pgto === "cartao" && !(p.pagamento_meio ?? "").includes("card")) return false;
    if (extra === "cupom" && !p.cupom_codigo) return false;
    if (extra === "frete" && !p.frete_nome) return false;
    return true;
  });

  return (
    <div>
      <Titulo>Pedidos</Titulo>
      <div className="mb-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        <input className={`${campo} lg:col-span-2`} placeholder="Buscar por nº, nome, WhatsApp ou cidade" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <select className={campo} value={periodo} onChange={(e) => setPeriodo(e.target.value)} aria-label="Período">
          <option value="todos">Todo o período</option><option value="hoje">Hoje</option><option value="ontem">Ontem</option><option value="7">Últimos 7 dias</option><option value="30">Últimos 30 dias</option><option value="90">Últimos 90 dias</option>
        </select>
        <select className={campo} value={pgto} onChange={(e) => setPgto(e.target.value)} aria-label="Pagamento">
          <option value="todos">Qualquer pagamento</option><option value="pago">Pagos</option><option value="pendente">Aguardando pagamento</option><option value="sem">Sem pagamento online</option><option value="pix">Pix</option><option value="cartao">Cartão</option>
        </select>
        <select className={campo} value={extra} onChange={(e) => setExtra(e.target.value)} aria-label="Outros">
          <option value="todos">Todos os pedidos</option><option value="cupom">Com cupom</option><option value="frete">Com frete calculado</option>
        </select>
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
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
                <span className="hidden flex-wrap justify-end gap-1.5 sm:flex">
                  <Selo cor={situacao(p).cor}>{situacao(p).rotulo}</Selo>
                  {forma(p) && <Selo cor="cinza">{p.pagamento_meio === "credit_card" ? "Cartão" : forma(p)}</Selo>}
                </span>
                <Selo cor={COR[p.status]}>{ROTULO[p.status]}</Selo>
                <span className="w-24 text-right font-semibold">{brl(totalFinal(p))}</span>
              </button>
              {aberto === p.id && (
                <div className="space-y-3 bg-zinc-50 p-4 text-sm">
                  <ul className="space-y-1">
                    {p.itens.map((i, k) => (
                      <li key={k} className="flex justify-between">
                        <span>{i.qtd}x {i.nome} <span className="text-zinc-500">({i.tamanho})</span>{i.personalizacao && <span className="block text-xs text-zinc-500">{i.personalizacao}</span>}</span>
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
                  {(p.frete_nome || p.cupom_codigo) && (
                    <div className="space-y-1 rounded-xl border border-zinc-200 bg-white p-3 text-[13px]">
                      <div className="flex justify-between"><span className="text-zinc-500">Produtos</span><span>{brl(p.total)}</span></div>
                      {p.cupom_codigo && <div className="flex justify-between text-emerald-700"><span>Cupom <b>{p.cupom_codigo}</b></span><span>{p.desconto ? `-${brl(p.desconto)}` : "frete grátis"}</span></div>}
                      {p.frete_nome && <div className="flex justify-between"><span className="text-zinc-500">Frete · {p.frete_nome}{p.frete_prazo ? ` (até ${p.frete_prazo} dias úteis)` : ""}</span><span>{Number(p.frete_valor) > 0 ? brl(p.frete_valor) : "Grátis"}</span></div>}
                      <div className="flex justify-between border-t border-zinc-100 pt-1 font-bold"><span>Total</span><span>{brl(totalFinal(p))}</span></div>
                    </div>
                  )}
                  <div className="rounded-xl border border-zinc-200 bg-white p-3 text-[13px]">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <span className="font-bold">Pagamento</span>
                      <Selo cor={situacao(p).cor}>{situacao(p).rotulo}</Selo>
                    </div>
                    {p.pagamento_status ? (
                      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                        {forma(p) && (<><dt className="text-zinc-500">Forma</dt><dd className="font-semibold">{forma(p)}</dd></>)}
                        <dt className="text-zinc-500">Valor cobrado</dt><dd className="font-semibold">{brl(totalFinal(p))}</dd>
                        {p.valor_pago != null && (<><dt className="text-zinc-500">Valor pago</dt><dd className="font-semibold text-emerald-700">{brl(p.valor_pago)}</dd></>)}
                        {p.valor_liquido != null && (<><dt className="text-zinc-500">Você recebe</dt><dd className="font-semibold">{brl(p.valor_liquido)}{p.valor_pago != null && p.valor_pago > p.valor_liquido ? <span className="font-normal text-zinc-400"> (taxa {brl(p.valor_pago - p.valor_liquido)})</span> : null}</dd></>)}
                        {p.pago_em && (<><dt className="text-zinc-500">Pago em</dt><dd>{dh(p.pago_em)}</dd></>)}
                        {p.pagamento_detalhe && DETALHE[p.pagamento_detalhe] && p.pagamento_status !== "approved" && (<><dt className="text-zinc-500">Motivo</dt><dd>{DETALHE[p.pagamento_detalhe]}</dd></>)}
                        {p.pagamento_id && (<><dt className="text-zinc-500">ID Mercado Pago</dt><dd className="break-all font-mono text-xs text-zinc-500">{p.pagamento_id}</dd></>)}
                      </dl>
                    ) : (
                      <p className="text-zinc-500">O cliente ainda não pagou pelo site. Se combinaram pelo WhatsApp, marque como pago abaixo ou gere um link de pagamento.</p>
                    )}
                  </div>
                  {p.frete_servico && /^\d+$/.test(p.frete_servico) && p.status !== "cancelado" && (
                    <div className="rounded-xl border border-zinc-200 bg-white p-3 text-[13px]">
                      <p className="mb-1 font-bold">Etiqueta de envio</p>
                      <p className="mb-2 text-zinc-500">Gera a etiqueta do frete que o cliente escolheu ({p.frete_nome ?? "frete calculado"}). O valor sai do saldo da sua conta na SuperFrete ou no Melhor Envio.</p>
                      <div className="flex flex-wrap items-center gap-2">
                        <button className={btn} disabled={etq.ocupado === p.id} onClick={() => geraEtiqueta(p)}>{etq.ocupado === p.id ? "Gerando..." : p.etiqueta_em ? "Imprimir etiqueta de novo" : "Gerar etiqueta"}</button>
                        {etq.url?.[p.id] && <a className={btn} href={etq.url[p.id]} target="_blank" rel="noopener noreferrer">Abrir etiqueta (PDF)</a>}
                        {p.etiqueta_em && <span className="text-xs text-emerald-700">Etiqueta gerada em {dh(p.etiqueta_em)}{p.etiqueta_valor ? ` · ${brl(p.etiqueta_valor)}` : ""}</span>}
                      </div>
                      {etq.erro?.[p.id] && <p className="mt-2 text-xs text-red-700">{etq.erro[p.id]}</p>}
                    </div>
                  )}
                  <div className="rounded-xl border border-zinc-200 bg-white p-3 text-[13px]">
                    <p className="mb-2 font-bold">Rastreio</p>
                    <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                      <input className={campo} placeholder="Código de rastreio" value={rastreio[p.id]?.c ?? p.rastreio_codigo ?? ""} onChange={(e) => setRastreio((r) => ({ ...r, [p.id]: { c: e.target.value, t: r[p.id]?.t ?? p.rastreio_transportadora ?? "" } }))} />
                      <input className={campo} placeholder="Transportadora (ex.: Correios)" value={rastreio[p.id]?.t ?? p.rastreio_transportadora ?? ""} onChange={(e) => setRastreio((r) => ({ ...r, [p.id]: { c: r[p.id]?.c ?? p.rastreio_codigo ?? "", t: e.target.value } }))} />
                      <button className={btn} onClick={() => salvaRastreio(p)}>Salvar</button>
                    </div>
                    {p.rastreio_codigo && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button className={btn} onClick={() => avisaRastreio(p)}>Enviar rastreio ao cliente (WhatsApp)</button>
                        <a className={btn} href={linkRastreio(p.rastreio_codigo, p.rastreio_transportadora)} target="_blank" rel="noopener noreferrer">Ver rastreio</a>
                      </div>
                    )}
                  </div>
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
