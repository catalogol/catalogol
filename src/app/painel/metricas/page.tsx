"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { brl } from "@/lib/format";
import { valorPedido } from "@/lib/faturamento";
import { useLoja } from "../LojaContext";
import { useMsg } from "../Aviso";
import { btnPreto, campo, card, Titulo } from "../ui";

type Item = { nome: string; qtd: number };
type Pedido = { id: string; total: number | null; desconto: number | null; frete_valor: number | null; valor_pago: number | null; status: string; criado_em: string; itens: Item[]; pagamento_status: string | null; pagamento_meio: string | null };
type View = { produto_id: string; views: number };
type Carrinho = { itens: { nome: string; qtd: number }[]; total: number | null; atualizado_em: string };

const PERIODOS = [
  ["hoje", "Hoje"], ["ontem", "Ontem"], ["7", "7 dias"], ["30", "30 dias"], ["90", "90 dias"],
] as const;
type Per = (typeof PERIODOS)[number][0];

const inicioDia = (d = new Date()) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
function faixa(p: Per): [number, number] {
  const hoje = inicioDia().getTime();
  if (p === "hoje") return [hoje, Date.now() + 1];
  if (p === "ontem") return [hoje - 864e5, hoje];
  return [hoje - (Number(p) - 1) * 864e5, Date.now() + 1];
}
const vale = (p: Pedido) => p.status !== "cancelado" && p.status !== "perdido";
const fat = (p: Pedido) => p.valor_pago ?? Math.max(0, (p.total ?? 0) - Number(p.desconto ?? 0) + Number(p.frete_valor ?? 0));

export default function Metricas() {
  const { loja, db } = useLoja();
  const [msg, setMsg] = useMsg();
  const [per, setPer] = useState<Per>("7");
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [views, setViews] = useState<View[]>([]);
  const [nomes, setNomes] = useState<Record<string, string>>({});
  const [carrinhos, setCarrinhos] = useState<Carrinho[]>([]);
  const [online, setOnline] = useState<number | null>(null);
  const [meta, setMeta] = useState<number | null>(null);
  const [metaTxt, setMetaTxt] = useState("");
  const [editaMeta, setEditaMeta] = useState(false);
  const [carregou, setCarregou] = useState(false);

  const carrega = useCallback(async () => {
    const desde = new Date(Date.now() - 95 * 864e5).toISOString();
    const [pe, ca, lj] = await Promise.all([
      db.from("pedidos").select("id,total,desconto,frete_valor,valor_pago,status,criado_em,itens,pagamento_status,pagamento_meio").eq("loja_id", loja.id).gte("criado_em", desde).order("criado_em", { ascending: false }).limit(3000),
      db.from("carrinhos").select("itens,total,atualizado_em").eq("loja_id", loja.id).eq("convertido", false).gte("atualizado_em", desde),
      db.from("lojas").select("meta_mensal").eq("id", loja.id).maybeSingle(),
    ]);
    setPedidos((pe.data as Pedido[]) ?? []);
    setCarrinhos(((ca.data as Carrinho[]) ?? []).filter((c) => Array.isArray(c.itens) && c.itens.length > 0));
    const m = (lj.data as { meta_mensal: number | null } | null)?.meta_mensal ?? null;
    setMeta(m);
    setMetaTxt(m ? String(m).replace(".", ",") : "");
    setCarregou(true);
  }, [db, loja.id]);
  useEffect(() => { carrega(); }, [carrega]);

  // Mais vistos no período.
  useEffect(() => {
    (async () => {
      const [a] = faixa(per);
      const dia = (t: number) => new Date(t).toLocaleDateString("sv-SE");
      const { data } = await db.from("produto_views_dia").select("produto_id,views").eq("loja_id", loja.id).gte("dia", dia(a));
      const soma = new Map<string, number>();
      for (const v of (data as View[]) ?? []) soma.set(v.produto_id, (soma.get(v.produto_id) ?? 0) + v.views);
      const top = [...soma.entries()].sort((x, y) => y[1] - x[1]).slice(0, 5).map(([produto_id, views]) => ({ produto_id, views }));
      setViews(top);
      if (top.length) {
        const { data: ps } = await db.from("produtos").select("id,nome").in("id", top.map((t) => t.produto_id));
        setNomes(Object.fromEntries(((ps as { id: string; nome: string }[]) ?? []).map((p) => [p.id, p.nome])));
      }
    })();
  }, [db, loja.id, per]);

  // Online agora (Presence).
  useEffect(() => {
    const canal = db.channel(`online:${loja.id}`);
    const conta = () => setOnline(Object.keys(canal.presenceState()).length);
    canal.on("presence", { event: "sync" }, conta).subscribe();
    return () => { db.removeChannel(canal); };
  }, [db, loja.id]);

  const [a, b] = faixa(per);
  const noPer = useMemo(() => pedidos.filter((p) => { const t = new Date(p.criado_em).getTime(); return t >= a && t < b; }), [pedidos, a, b]);
  const validos = noPer.filter(vale);
  const faturamento = validos.reduce((s, p) => s + fat(p), 0);
  // Pago = aprovado pelo Mercado Pago (Pix/cartão) ou marcado como Pago/Atendido pelo lojista. Pix e cartão contam só o que passou pelo checkout.
  const pagoOk = (p: Pedido) => p.pagamento_status === "approved" || p.status === "pago" || p.status === "atendido";
  const pagosPer = noPer.filter(pagoOk);
  const valorPagos = pagosPer.reduce((s, p) => s + valorPedido(p), 0);
  const aprovadosPer = noPer.filter((p) => p.pagamento_status === "approved");
  const pixPagos = aprovadosPer.filter((p) => p.pagamento_meio === "bank_transfer");
  const cartaoPagos = aprovadosPer.filter((p) => (p.pagamento_meio ?? "").includes("card"));
  const pendPer = noPer.filter((p) => p.status !== "cancelado" && !!p.pagamento_status && !["approved", "rejected", "cancelled"].includes(p.pagamento_status));
  const valorPend = pendPer.reduce((s, p) => s + Math.max(0, (p.total ?? 0) - Number(p.desconto ?? 0) + Number(p.frete_valor ?? 0)), 0);
  const ticket = validos.length ? faturamento / validos.length : 0;

  const inicioMes = new Date(); inicioMes.setDate(1); inicioMes.setHours(0, 0, 0, 0);
  // A meta do mês conta pedidos pagos (aprovados pelo Mercado Pago ou marcados como Pago/Atendido), pela data do pedido.
  const noMes = pedidos.filter((p) => pagoOk(p) && new Date(p.criado_em) >= inicioMes).reduce((s, p) => s + valorPedido(p), 0);
  const diaDoMes = new Date().getDate();
  const diasNoMes = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();
  const previsao = diaDoMes ? (noMes / diaDoMes) * diasNoMes : 0;
  const pct = meta ? Math.min(100, Math.round((noMes / meta) * 100)) : 0;

  const aguardando = pedidos.filter((p) => p.status === "novo").length;
  const pixNaoPago = pedidos.filter((p) => vale(p) && p.pagamento_meio === "bank_transfer" && p.pagamento_status && p.pagamento_status !== "approved" && p.status !== "pago");
  const abandonados = carrinhos.filter((c) => Date.now() - new Date(c.atualizado_em).getTime() > 3600e3 && Date.now() - new Date(c.atualizado_em).getTime() < 7 * 864e5);
  const valorAband = abandonados.reduce((s, c) => s + (c.total ?? 0), 0);

  const comprados = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of validos) for (const i of p.itens ?? []) m.set(i.nome, (m.get(i.nome) ?? 0) + (i.qtd || 1));
    return [...m.entries()].sort((x, y) => y[1] - x[1]).slice(0, 5);
  }, [validos]);

  async function salvaMeta(e: React.FormEvent) {
    e.preventDefault();
    const v = Number(metaTxt.replace(/\./g, "").replace(",", "."));
    const { error } = await db.from("lojas").update({ meta_mensal: v > 0 ? v : null }).eq("id", loja.id);
    if (error) return setMsg("Não consegui salvar a meta.");
    setMeta(v > 0 ? v : null);
    setEditaMeta(false);
    setMsg("Meta salva!");
  }

  const atencao = [
    { n: aguardando, t: "pedidos esperando resposta no WhatsApp", href: "/painel/pedidos?status=novo", cor: "text-sky-700 bg-sky-50" },
    { n: pixNaoPago.length, t: "Pix gerados e ainda não pagos", href: "/painel/pedidos?pagamento=pendente", cor: "text-amber-700 bg-amber-50" },
    { n: abandonados.length, t: `carrinhos abandonados${valorAband ? ` (${brl(valorAband)} parados)` : ""}`, href: "/painel/carrinhos", cor: "text-rose-700 bg-rose-50" },
  ];

  return (
    <div className="space-y-5">
      <Titulo sub="Como a sua loja está indo.">Métricas</Titulo>

      <div className="flex flex-wrap items-center gap-2">
        {PERIODOS.map(([k, r]) => (
          <button key={k} onClick={() => setPer(k)} className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold ${per === k ? "border-transparent p-btn-primario" : "border-zinc-300 bg-white"}`}>{r}</button>
        ))}
        <span className="ml-auto inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3.5 py-1.5 text-sm font-semibold text-emerald-700">
          <span className="relative flex h-2.5 w-2.5"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" /><span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" /></span>
          {online ?? 0} {online === 1 ? "pessoa online agora" : "pessoas online agora"}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Caixa r="Faturamento" v={carregou ? brl(faturamento) : "…"} destaque />
        <Caixa r="Pedidos" v={carregou ? String(validos.length) : "…"} />
        <Caixa r="Ticket médio" v={carregou ? brl(ticket) : "…"} />
        <Caixa r="Pedidos cancelados/perdidos" v={carregou ? String(noPer.length - validos.length) : "…"} />
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Caixa r={`Pedidos pagos (${carregou ? pagosPer.length : "…"})`} v={carregou ? brl(valorPagos) : "…"} />
        <Caixa r={`Pedidos pendentes (${carregou ? pendPer.length : "…"})`} v={carregou ? brl(valorPend) : "…"} />
        <Caixa r={`Pagos no Pix (${carregou ? pixPagos.length : "…"})`} v={carregou ? brl(pixPagos.reduce((s, p) => s + valorPedido(p), 0)) : "…"} />
        <Caixa r={`Pagos no cartão (${carregou ? cartaoPagos.length : "…"})`} v={carregou ? brl(cartaoPagos.reduce((s, p) => s + valorPedido(p), 0)) : "…"} />
      </div>

      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold">Meta do mês</h2>
          <button onClick={() => setEditaMeta((x) => !x)} className="text-sm font-semibold text-[#0A5CFF] hover:underline">{meta ? "Alterar meta" : "Definir meta"}</button>
        </div>
        {editaMeta && (
          <form onSubmit={salvaMeta} className="mt-3 flex gap-2">
            <input className={campo} inputMode="decimal" placeholder="Quanto você quer faturar neste mês? (R$)" value={metaTxt} onChange={(e) => setMetaTxt(e.target.value)} autoFocus />
            <button className={btnPreto}>Salvar</button>
          </form>
        )}
        {meta ? (
          <div className="mt-3">
            <div className="flex items-end justify-between text-sm"><span><b className="text-2xl font-extrabold">{brl(noMes)}</b> <span className="text-zinc-500">de {brl(meta)}</span></span><span className="text-2xl font-extrabold p-texto-marca">{pct}%</span></div>
            <div className="mt-2 h-3 overflow-hidden rounded-full bg-zinc-100"><div className="h-full rounded-full bg-gradient-to-r from-[#0A5CFF] to-[#00D4FF] transition-all" style={{ width: `${pct}%` }} /></div>
            <p className="mt-2 text-sm text-zinc-500">
              {noMes >= meta ? "🎉 Meta batida! Parabéns." : `Faltam ${brl(meta - noMes)}. No ritmo atual você fecha o mês em ${brl(previsao)} (${previsao >= meta ? "acima" : "abaixo"} da meta).`}
            </p>
          </div>
        ) : !editaMeta && <p className="mt-2 text-sm text-zinc-500">Defina quanto quer faturar no mês e acompanhe o progresso aqui.</p>}
      </section>

      <section className={card}>
        <h2 className="mb-3 text-lg font-bold">Coisas que precisam da sua atenção</h2>
        <ul className="grid gap-2 sm:grid-cols-3">
          {atencao.map((x) => {
            const conteudo = (<><span className="text-3xl font-extrabold">{x.n}</span><span className="mt-1 block text-sm font-semibold leading-snug">{x.t}</span></>);
            const cls = `block rounded-xl p-4 ${x.n > 0 ? x.cor : "bg-zinc-50 text-zinc-400"}`;
            return <li key={x.t}>{x.href && x.n > 0 ? <Link href={x.href} className={`${cls} transition hover:brightness-95`}>{conteudo}</Link> : <div className={cls}>{conteudo}</div>}</li>;
          })}
        </ul>
        {x_vazio(atencao) && <p className="mt-3 text-sm text-zinc-500">Tudo em dia por aqui ✅</p>}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Ranking titulo="Produtos mais vistos" vazio="Ainda sem visitas registradas neste período." linhas={views.map((v) => [nomes[v.produto_id] ?? "Produto", `${v.views} ${v.views === 1 ? "visita" : "visitas"}`])} />
        <Ranking titulo="Produtos mais comprados" vazio="Nenhum pedido neste período." linhas={comprados.map(([n, q]) => [n, `${q} ${q === 1 ? "unidade" : "unidades"}`])} />
      </div>
      {msg && <span className="sr-only">{msg}</span>}
    </div>
  );
}

const x_vazio = (l: { n: number }[]) => l.every((x) => x.n === 0);

function Caixa({ r, v, destaque }: { r: string; v: string; destaque?: boolean }) {
  return (
    <div className={`${card} ${destaque ? "!border-transparent bg-gradient-to-br from-[#0A5CFF] to-[#00B8FF] !text-white" : ""}`}>
      <p className={`text-xs font-semibold ${destaque ? "text-white/80" : "text-zinc-500"}`}>{r}</p>
      <p className="mt-1 text-2xl font-extrabold tracking-tight">{v}</p>
    </div>
  );
}

function Ranking({ titulo, linhas, vazio }: { titulo: string; linhas: string[][]; vazio: string }) {
  return (
    <section className={card}>
      <h2 className="mb-3 text-lg font-bold">{titulo}</h2>
      {linhas.length === 0 ? <p className="text-sm text-zinc-500">{vazio}</p> : (
        <ol className="space-y-2 text-sm">
          {linhas.map(([n, q], i) => (
            <li key={i} className="flex items-center gap-3"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-zinc-100 text-xs font-bold">{i + 1}</span><span className="min-w-0 flex-1 truncate font-medium">{n}</span><span className="shrink-0 text-zinc-500">{q}</span></li>
          ))}
        </ol>
      )}
    </section>
  );
}
