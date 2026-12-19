"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { btn, card } from "../../painel/ui";
import { PRECO_ANUAL, PRECO_MENSAL } from "../../_landing/config";

type L = { id: string; nome: string; ativa: boolean; plano: "mensal" | "anual"; pago_ate: string | null; criado_em: string; valor_plano: number | null; conta_teste: boolean; em_desenvolvimento: boolean };
type Pg = { loja_id: string; valor: number; status: string; aplicado: boolean; pago_em: string | null; plano: string };
type Cm = { valor: number; criado_em: string; liberado_em: string; saque_id: string | null };
type Cp = { loja_id: string; status: string; analisado_em: string | null };
type Pd = { loja_id: string; total: number | null; status: string | null; pagamento_status: string | null; criado_em: string };
type Sq = { valor: number; status: "pendente" | "pago" };

const hoje = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(new Date());
const dias = (a: string, b: string) => Math.round((new Date(a.slice(0, 10)).getTime() - new Date(b.slice(0, 10)).getTime()) / 864e5);
const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const brl2 = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const pct = (n: number) => `${(n * 100).toFixed(n < 0.1 ? 1 : 0).replace(".", ",")}%`;
const mesKey = (iso: string) => iso.slice(0, 7);
const mesNome = (k: string) => new Date(`${k}-15T12:00:00Z`).toLocaleDateString("pt-BR", { month: "short", year: "2-digit", timeZone: "UTC" }).replace(".", "");
const somaMes = (k: string, n: number) => { const d = new Date(`${k}-15T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 7); };
const valorDe = (l: L) => l.valor_plano ?? (l.plano === "anual" ? PRECO_ANUAL : PRECO_MENSAL);
const mensalDe = (l: L) => (l.plano === "anual" ? valorDe(l) / 12 : valorDe(l));

function Kpi({ t, v, nota, cor = "text-zinc-900" }: { t: string; v: string; nota?: string; cor?: string }) {
  return (
    <div className={`${card} !p-4`}>
      <div className="text-xs font-semibold text-zinc-500">{t}</div>
      <div className={`mt-1 text-2xl font-extrabold tracking-tight ${cor}`}>{v}</div>
      {nota && <div className="mt-0.5 text-[11px] leading-snug text-zinc-400">{nota}</div>}
    </div>
  );
}

function Barras({ dados, cor = "#0A5CFF", fmt = (n: number) => String(n) }: { dados: { k: string; v: number }[]; cor?: string; fmt?: (n: number) => string }) {
  const max = Math.max(1, ...dados.map((d) => d.v));
  return (
    <div className="flex h-40 items-end gap-2">
      {dados.map((d) => (
        <div key={d.k} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1">
          <span className="text-[11px] font-bold text-zinc-700">{fmt(d.v)}</span>
          <div className="w-full rounded-t-md" style={{ height: `${Math.max(3, (d.v / max) * 100)}px`, background: cor }} />
          <span className="text-[11px] text-zinc-500">{mesNome(d.k)}</span>
        </div>
      ))}
    </div>
  );
}

function BarrasDia({ dados, cor = "#16a34a" }: { dados: { k: string; v: number }[]; cor?: string }) {
  const max = Math.max(1, ...dados.map((d) => d.v));
  const passo = dados.length > 45 ? 10 : dados.length > 20 ? 5 : 2;
  return (
    <div className="flex h-44 items-end gap-[3px]">
      {dados.map((d, i) => (
        <div key={d.k} title={`${d.k.slice(8)}/${d.k.slice(5, 7)}: ${d.v} novo(s) pagante(s)`} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1">
          {d.v > 0 && <span className="text-[10px] font-bold text-zinc-700">{d.v}</span>}
          <div className="w-full rounded-t-sm" style={{ height: `${d.v ? Math.max(6, (d.v / max) * 110) : 2}px`, background: d.v ? cor : "#e4e4e7" }} />
          <span className="h-3 text-[9px] leading-3 text-zinc-500">{(dados.length - 1 - i) % passo === 0 ? `${d.k.slice(8)}/${d.k.slice(5, 7)}` : ""}</span>
        </div>
      ))}
    </div>
  );
}

export default function Numeros() {
  const router = useRouter();
  const db = supabaseBrowser();
  const [estado, setEstado] = useState<"carregando" | "negado" | "ok">("carregando");
  const [lojas, setLojas] = useState<L[]>([]);
  const [pags, setPags] = useState<Pg[]>([]);
  const [coms, setComs] = useState<Cm[]>([]);
  const [saques, setSaques] = useState<Sq[]>([]);
  const [comps, setComps] = useState<Cp[]>([]);
  const [peds, setPeds] = useState<Pd[]>([]);
  const [diasGrafico, setDiasGrafico] = useState(30);
  const [periodoVendas, setPeriodoVendas] = useState<"todas" | "30" | "mes">("todas");
  const [novasMes, setNovasMes] = useState<number | null>(null);
  const [churn, setChurn] = useState<number | null>(null);

  useEffect(() => {
    (async () => {
      const { data: sessao } = await db.auth.getSession();
      if (!sessao.session) return router.replace("/entrar");
      const { data: admin } = await db.rpc("eh_admin");
      if (!admin) return setEstado("negado");
      const [a, b, c, d, e] = await Promise.all([
        db.from("lojas").select("id,nome,ativa,plano,pago_ate,criado_em,valor_plano,conta_teste,em_desenvolvimento"),
        db.from("assinatura_pagamentos").select("loja_id,valor,status,aplicado,pago_em,plano"),
        db.from("comissoes").select("valor,criado_em,liberado_em,saque_id"),
        db.from("saques").select("valor,status"),
        db.from("comprovantes_pagamento").select("loja_id,status,analisado_em"),
      ]);
      setLojas((a.data as L[] | null) ?? []);
      setPags((b.data as Pg[] | null) ?? []);
      setComs((c.data as Cm[] | null) ?? []);
      setSaques((d.data as Sq[] | null) ?? []);
      setComps((e.data as Cp[] | null) ?? []);
      // Pedidos das lojas, em páginas de 1000 (limite do PostgREST).
      const todos: Pd[] = [];
      for (let ini = 0; ini < 20000; ini += 1000) {
        const { data: pg } = await db.from("pedidos").select("loja_id,total,status,pagamento_status,criado_em").order("criado_em", { ascending: false }).range(ini, ini + 999);
        const r = (pg as Pd[] | null) ?? [];
        todos.push(...r);
        if (r.length < 1000) break;
      }
      setPeds(todos);
      setEstado("ok");
    })();
  }, [db, router]);

  const m = useMemo(() => {
    const h = hoje();
    const mesAtual = mesKey(h);
    // Contas de teste ficam fora de tudo; lojas gratuitas (parceria) contam como ativas, mas não como receita nem como conversão.
    const reais = lojas.filter((l) => !l.conta_teste && !l.em_desenvolvimento);
    const pagas = reais.filter((l) => valorDe(l) > 0);
    const gratis = reais.filter((l) => l.ativa && valorDe(l) === 0).length;
    const ativas = pagas.filter((l) => l.ativa);
    const mrr = ativas.reduce((t, l) => t + mensalDe(l), 0);
    const anuais = ativas.filter((l) => l.plano === "anual").length;
    const pagantes = pagas.filter((l) => l.pago_ate); // já pagaram alguma vez
    const inativas = pagas.filter((l) => !l.ativa && l.pago_ate);
    const aguardando = pagas.filter((l) => !l.ativa && !l.pago_ate);
    const conversao = pagas.length ? pagantes.length / pagas.length : 0;
    const churnTotal = pagantes.length ? inativas.length / pagantes.length : 0;

    // Cadastros e novas pagantes por mês (últimos 6 meses).
    const meses = Array.from({ length: 6 }, (_, i) => somaMes(mesAtual, i - 5));
    const cadastros = meses.map((k) => ({ k, v: reais.filter((l) => mesKey(l.criado_em) === k).length }));
    // Dia em que cada loja pagante pagou pela 1ª vez: menor data entre pagamento automático aprovado e comprovante aprovado; sem registro (liberada à mão), vale o dia do cadastro.
    const primeiro = new Map<string, string>();
    const marca = (id: string, iso: string | null) => { if (!iso) return; const d = new Date(iso); if (Number.isNaN(d.getTime())) return; const dia = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(d); const a = primeiro.get(id); if (!a || dia < a) primeiro.set(id, dia); };
    pags.filter((x) => x.aplicado || x.status === "approved").forEach((x) => marca(x.loja_id, x.pago_em));
    comps.filter((x) => x.status === "aprovado").forEach((x) => marca(x.loja_id, x.analisado_em));
    const diaPagou = (l: L) => primeiro.get(l.id) ?? new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(new Date(l.criado_em));
    const diaDe = (n: number) => { const d = new Date(`${h}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
    const pagantesDia = Array.from({ length: diasGrafico }, (_, i) => diaDe(i - diasGrafico + 1)).map((k) => ({ k, v: pagantes.filter((l) => diaPagou(l) === k).length }));
    const pagantesMes = meses.map((k) => ({ k, v: pagas.filter((l) => l.pago_ate && mesKey(l.criado_em) === k).length }));
    const novasPagantes3m = pagantesMes.slice(-3).reduce((t, x) => t + x.v, 0) / 3;

    // Caixa registrado pelo checkout automático (pagamentos aprovados).
    const aprov = pags.filter((p) => p.aplicado && p.pago_em);
    const caixaMes = (k: string) => aprov.filter((p) => mesKey(p.pago_em!) === k).reduce((t, p) => t + Number(p.valor), 0);
    const caixa = meses.map((k) => ({ k, v: caixaMes(k) }));
    const caixaTotal = aprov.reduce((t, p) => t + Number(p.valor), 0);

    // Renovações previstas: lojas ativas que vencem na janela e quanto entra se renovarem.
    const janela = (n: number) => {
      const r = ativas.filter((l) => l.pago_ate && dias(l.pago_ate, h) <= n);
      return { qtd: r.length, valor: r.reduce((t, l) => t + valorDe(l), 0) };
    };
    const atraso = ativas.filter((l) => l.pago_ate && l.pago_ate < h);

    // Indique e Ganhe.
    const comDevida = coms.filter((c) => !c.saque_id).reduce((t, c) => t + Number(c.valor), 0);
    const comTotal = coms.reduce((t, c) => t + Number(c.valor), 0);
    const saquePend = saques.filter((s) => s.status === "pendente").reduce((t, s) => t + Number(s.valor), 0);
    const saquePago = saques.filter((s) => s.status === "pago").reduce((t, s) => t + Number(s.valor), 0);

    // Total movimentado nas lojas dos clientes: todos os pedidos (sem cancelados e sem contas de teste).
    const nomeLoja = new Map(lojas.map((l) => [l.id, l]));
    const vendas = peds.filter((p) => {
      const l = nomeLoja.get(p.loja_id);
      return l && !l.conta_teste && p.status !== "cancelado" && !["cancelled", "rejected", "refunded"].includes(p.pagamento_status ?? "");
    });
    const movTotal = vendas.reduce((t, p) => t + Number(p.total ?? 0), 0);
    const mov30 = vendas.filter((p) => dias(h, p.criado_em) <= 30).reduce((t, p) => t + Number(p.total ?? 0), 0);
    const porLoja = new Map<string, { nome: string; qtd: number; valor: number }>();
    vendas.forEach((p) => {
      const l = nomeLoja.get(p.loja_id)!;
      const x = porLoja.get(p.loja_id) ?? { nome: l.nome, qtd: 0, valor: 0 };
      x.qtd += 1; x.valor += Number(p.total ?? 0); porLoja.set(p.loja_id, x);
    });
    const ranking = [...porLoja.values()].sort((a, b) => b.valor - a.valor);
    const movPagosSistema = vendas.filter((p) => p.pagamento_status === "approved").reduce((t, p) => t + Number(p.total ?? 0), 0);

    return { movTotal, mov30, ranking, movPedidos: vendas.length, movPagosSistema, mesAtual, gratis, totalCad: pagas.length, ativas, mrr, anuais, pagantes, inativas, aguardando, conversao, churnTotal, cadastros, pagantesMes, pagantesDia, novasPagantes3m, caixa, caixaTotal, j7: janela(7), j30: janela(30), j90: janela(90), atraso, comDevida, comTotal, saquePend, saquePago };
  }, [lojas, pags, coms, saques, comps, peds, diasGrafico]);

  // Projeção de 12 meses (cenário ajustável): base atual com perda mensal + novas lojas pagantes por mês.
  const novas = novasMes ?? Math.round(m.novasPagantes3m * 10) / 10;
  const perda = churn ?? 5;
  const proj = useMemo(() => {
    const arpu = m.ativas.length ? m.mrr / m.ativas.length : PRECO_MENSAL;
    const r: { k: string; lojas: number; receita: number; acum: number }[] = [];
    for (let i = 0; i < 12; i++) {
      const lojasN = (i ? r[i - 1].lojas : m.ativas.length) * (1 - perda / 100) + novas;
      const receita = lojasN * arpu;
      r.push({ k: somaMes(m.mesAtual, i + 1), lojas: lojasN, receita, acum: (i ? r[i - 1].acum : 0) + receita });
    }
    return r;
  }, [m, novas, perda]);

  if (estado === "carregando") return <div className="painel grid min-h-screen place-items-center text-sm text-zinc-500">Carregando números…</div>;
  if (estado === "negado") return <div className="painel p-8"><div className={card}>Acesso restrito ao administrador. <Link href="/painel" className="font-bold underline">Ir ao meu painel</Link></div></div>;

  const arpu = m.ativas.length ? m.mrr / m.ativas.length : 0;
  const liquido = m.mrr - (m.comTotal && m.pagantes.length ? (m.comTotal / Math.max(1, m.caixaTotal || m.mrr)) * m.mrr : 0);

  return (
    <div className="painel">
      <header className="sticky top-0 z-30 border-b border-zinc-200/70 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:px-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo/cubo.svg" alt="" className="h-8 w-auto" />
          <span className="rounded-full bg-zinc-900 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">Admin</span>
          <nav className="sem-barra -mx-4 flex w-[calc(100%+2rem)] gap-2 overflow-x-auto px-4 text-sm font-semibold [&_a]:shrink-0 [&_a]:whitespace-nowrap sm:mx-0 sm:ml-auto sm:w-auto sm:flex-wrap sm:justify-end sm:overflow-visible sm:px-0">
            <Link href="/admin" className={btn}>Lojas</Link>
            <Link href="/admin/parceiros" className={btn}>Parceiros</Link>
            <Link href="/admin/suporte" className={btn}>Suporte</Link>
            <Link href="/painel" className={btn}>Meu painel</Link>
          </nav>
        </div>
      </header>
      <main className="p-entra mx-auto max-w-6xl space-y-6 p-4 sm:p-8">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Números da Catalogol</h1>
          <p className="mt-1 text-sm text-zinc-500">Receita, base de clientes, funil e projeções. Tudo calculado das lojas e pagamentos cadastrados.</p>
        </div>

        <section>
          <h2 className="mb-2 text-sm font-bold text-zinc-700">Receita recorrente</h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <Kpi t="MRR (receita mensal)" v={brl(m.mrr)} cor="text-emerald-700" nota="Valor real de cada loja · anual ÷ 12 · sem testes e gratuitas" />
            <Kpi t="ARR (anualizado)" v={brl(m.mrr * 12)} nota="MRR × 12" />
            <Kpi t="Ticket médio por loja" v={brl2(arpu)} nota="MRR ÷ lojas ativas" />
            <Kpi t="Resultado após comissões" v={brl(liquido)} nota="MRR menos o peso das comissões do Indique e Ganhe (estimado)" />
          </div>
        </section>

        <section>
          <h2 className="mb-2 text-sm font-bold text-zinc-700">Total movimentado nas lojas</h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <Kpi t="Faturamento somado das lojas" v={brl2(m.movTotal)} cor="text-emerald-700" nota="Todos os pedidos das lojas dos clientes, sem cancelados e sem contas de teste" />
            <Kpi t="Últimos 30 dias" v={brl2(m.mov30)} nota="Pedidos feitos nos últimos 30 dias" />
            <Kpi t="Pedidos" v={String(m.movPedidos)} nota={`${m.ranking.length} loja${m.ranking.length === 1 ? "" : "s"} com pedido`} />
            <Kpi t="Com pagamento confirmado" v={brl2(m.movPagosSistema)} nota="Só o que o checkout automático confirmou; o resto o lojista recebe por fora" />
          </div>
          {m.ranking.length > 0 && (
            <div className={`${card} mt-3 !p-4`}>
              <div className="mb-2 text-xs font-semibold text-zinc-500">Faturamento por loja</div>
              <div className="divide-y divide-zinc-100 text-sm">
                {m.ranking.map((r) => (
                  <div key={r.nome} className="flex items-center justify-between gap-3 py-1.5">
                    <span className="truncate font-semibold text-zinc-800">{r.nome}</span>
                    <span className="shrink-0 text-xs text-zinc-500">{r.qtd} pedido{r.qtd === 1 ? "" : "s"}</span>
                    <span className="w-28 shrink-0 text-right font-bold text-zinc-900">{brl2(r.valor)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        <section>
          <h2 className="mb-2 text-sm font-bold text-zinc-700">Vendas pagas dos lojistas</h2>
          {(() => {
            const h = new Date().toISOString().slice(0, 10);
            const mes = h.slice(0, 7);
            const nomes = new Map(lojas.map((l) => [l.id, l]));
            const pagos = peds.filter((p) => {
              const l = nomes.get(p.loja_id);
              if (!l || l.conta_teste) return false;
              if (!(p.pagamento_status === "approved" || p.status === "pago" || p.status === "atendido")) return false;
              if (periodoVendas === "30") return dias(h, p.criado_em) <= 30;
              if (periodoVendas === "mes") return p.criado_em.slice(0, 7) === mes;
              return true;
            });
            const por = new Map<string, { nome: string; qtd: number; valor: number; ultima: string }>();
            pagos.forEach((p) => {
              const x = por.get(p.loja_id) ?? { nome: nomes.get(p.loja_id)!.nome, qtd: 0, valor: 0, ultima: p.criado_em };
              x.qtd += 1; x.valor += Number(p.total ?? 0); if (p.criado_em > x.ultima) x.ultima = p.criado_em; por.set(p.loja_id, x);
            });
            const lista = [...por.values()].sort((a, b) => b.valor - a.valor);
            const total = lista.reduce((t, x) => t + x.valor, 0);
            const qtdTotal = lista.reduce((t, x) => t + x.qtd, 0);
            return (
              <div className={`${card} !p-4`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-zinc-500"><b className="text-zinc-800">{lista.length}</b> {lista.length === 1 ? "loja vendeu" : "lojas venderam"} · {qtdTotal} {qtdTotal === 1 ? "pedido pago" : "pedidos pagos"} · <b className="text-zinc-800">{brl2(total)}</b>. Conta pedidos com pagamento aprovado ou marcados como Pago/Atendido pelo lojista. Do maior para o menor valor.</p>
                  <div className="flex gap-1.5 text-xs font-semibold">
                    {([["todas", "Tudo"], ["30", "30 dias"], ["mes", "Este mês"]] as const).map(([k, r]) => (
                      <button key={k} onClick={() => setPeriodoVendas(k)} className={`rounded-full border px-3 py-1.5 ${periodoVendas === k ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-300 bg-white text-zinc-600"}`}>{r}</button>
                    ))}
                  </div>
                </div>
                <div className="mt-3 divide-y divide-zinc-100 text-sm">
                  {lista.map((r, i) => (
                    <div key={r.nome + i} className="flex items-center gap-3 py-2">
                      <span className="w-6 shrink-0 text-right text-xs tabular-nums text-zinc-400">{i + 1}</span>
                      <span className="min-w-0 flex-1 truncate font-semibold text-zinc-900">{r.nome}</span>
                      <span className="hidden shrink-0 text-xs text-zinc-500 sm:block">última {new Date(r.ultima).toLocaleDateString("pt-BR")}</span>
                      <span className="w-24 shrink-0 text-right text-xs text-zinc-500">{r.qtd} pedido{r.qtd === 1 ? "" : "s"}</span>
                      <b className="w-28 shrink-0 text-right tabular-nums">{brl2(r.valor)}</b>
                    </div>
                  ))}
                  {lista.length === 0 && <p className="py-4 text-center text-zinc-500">Nenhuma venda paga neste período.</p>}
                </div>
              </div>
            );
          })()}
        </section>

        <section>
          <h2 className="mb-2 text-sm font-bold text-zinc-700">Base de clientes</h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
            <Kpi t="Lojas ativas" v={String(m.ativas.length)} cor="text-emerald-700" nota={`${m.ativas.length - m.anuais} mensal · ${m.anuais} anual${m.gratis ? ` · +${m.gratis} gratuita${m.gratis > 1 ? "s" : ""} (parceria)` : ""}`} />
            <Kpi t="Aguardando pagamento" v={String(m.aguardando.length)} cor={m.aguardando.length ? "text-amber-600" : undefined} nota="Criaram a conta e não pagaram" />
            <Kpi t="Inativas" v={String(m.inativas.length)} nota="Já pagaram e saíram ou venceram" />
            <Kpi t="Conversão cadastro → pago" v={pct(m.conversao)} nota={`${m.pagantes.length} de ${m.totalCad} cadastros (sem teste e gratuitas)`} />
            <Kpi t="Perda de clientes (churn)" v={pct(m.churnTotal)} cor={m.churnTotal > 0.15 ? "text-red-600" : undefined} nota="Inativas ÷ quem já pagou" />
          </div>
        </section>

        <section className={card}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-bold">Novos pagantes por dia</h2>
              <p className="text-xs text-zinc-500">Total no período: <b>{m.pagantesDia.reduce((t, d) => t + d.v, 0)}</b>. Conta no dia do 1º pagamento aprovado.</p>
            </div>
            <div className="flex gap-1">
              {[15, 30, 60, 90].map((n) => (
                <button key={n} type="button" onClick={() => setDiasGrafico(n)} className={`rounded-lg border px-3 py-1 text-xs font-semibold ${diasGrafico === n ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-300 bg-white text-zinc-700"}`}>{n} dias</button>
              ))}
            </div>
          </div>
          <BarrasDia dados={m.pagantesDia} />
        </section>

        <section className="grid gap-4 lg:grid-cols-2">
          <div className={card}>
            <h2 className="font-bold">Novos cadastros por mês</h2>
            <p className="mb-3 text-xs text-zinc-500">Contas criadas nos últimos 6 meses</p>
            <Barras dados={m.cadastros} />
          </div>
          <div className={card}>
            <h2 className="font-bold">Novos clientes pagantes por mês</h2>
            <p className="mb-3 text-xs text-zinc-500">Dos cadastros de cada mês, quantos chegaram a pagar</p>
            <Barras dados={m.pagantesMes} cor="#16a34a" />
          </div>
        </section>

        <section>
          <h2 className="mb-2 text-sm font-bold text-zinc-700">Caixa e renovações</h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <Kpi t="Recebido no mês (checkout)" v={brl2(m.caixa[m.caixa.length - 1].v)} nota="Pagamentos aprovados pelo Mercado Pago" />
            <Kpi t="Renovações em 7 dias" v={brl(m.j7.valor)} nota={`${m.j7.qtd} ${m.j7.qtd === 1 ? "loja" : "lojas"} (inclui atrasadas)`} cor={m.j7.qtd ? "text-amber-600" : undefined} />
            <Kpi t="Renovações em 30 dias" v={brl(m.j30.valor)} nota={`${m.j30.qtd} ${m.j30.qtd === 1 ? "loja" : "lojas"}`} />
            <Kpi t="Renovações em 90 dias" v={brl(m.j90.valor)} nota={`${m.j90.qtd} ${m.j90.qtd === 1 ? "loja" : "lojas"}`} />
          </div>
          <div className={`${card} mt-4`}>
            <h2 className="font-bold">Recebido por mês no checkout automático</h2>
            <p className="mb-3 text-xs text-zinc-500">Só conta pagamentos feitos pelo Pix/cartão do painel (total até agora: {brl2(m.caixaTotal)}). Pagamentos antigos confirmados na mão não aparecem aqui.</p>
            <Barras dados={m.caixa} cor="#0A5CFF" fmt={(n) => (n ? brl(n) : "—")} />
          </div>
          {m.atraso.length > 0 && <p className="mt-3 rounded-xl bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700">{m.atraso.length} {m.atraso.length === 1 ? "loja ativa está" : "lojas ativas estão"} com pagamento vencido: {m.atraso.slice(0, 6).map((l) => l.nome).join(", ")}{m.atraso.length > 6 ? "…" : ""}. <Link href="/admin" className="underline">Ver na lista</Link></p>}
        </section>

        <section>
          <h2 className="mb-2 text-sm font-bold text-zinc-700">Indique e Ganhe</h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <Kpi t="Comissões geradas" v={brl2(m.comTotal)} />
            <Kpi t="Comissões ainda não sacadas" v={brl2(m.comDevida)} nota="Dívida com indicadores (inclui o prazo de 7 dias)" />
            <Kpi t="Saques pendentes" v={brl2(m.saquePend)} cor={m.saquePend ? "text-amber-600" : undefined} nota="Pedidos para pagar por Pix" />
            <Kpi t="Saques já pagos" v={brl2(m.saquePago)} />
          </div>
        </section>

        <section className={card}>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-bold">Projeção dos próximos 12 meses</h2>
              <p className="text-xs text-zinc-500">Simulação a partir do ticket médio atual. Mude os dois números para testar cenários.</p>
            </div>
            <div className="flex flex-wrap gap-3 text-sm">
              <label className="font-semibold text-zinc-600">Novos clientes pagantes por mês
                <input type="number" min={0} step="0.5" value={novas} onChange={(e) => setNovasMes(Math.max(0, Number(e.target.value) || 0))} className="ml-2 w-20 rounded-xl border border-zinc-300 bg-white px-3 py-1.5" />
              </label>
              <label className="font-semibold text-zinc-600">Perda mensal (%)
                <input type="number" min={0} max={100} step="0.5" value={perda} onChange={(e) => setChurn(Math.min(100, Math.max(0, Number(e.target.value) || 0)))} className="ml-2 w-20 rounded-xl border border-zinc-300 bg-white px-3 py-1.5" />
              </label>
            </div>
          </div>
          <div className="mt-4"><Barras dados={proj.map((p) => ({ k: p.k, v: Math.round(p.receita) }))} cor="#7c3aed" fmt={(n) => brl(n)} /></div>
          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi t="Lojas ativas em 12 meses" v={String(Math.round(proj[11].lojas))} />
            <Kpi t="MRR em 12 meses" v={brl(proj[11].receita)} cor="text-emerald-700" />
            <Kpi t="ARR projetado" v={brl(proj[11].receita * 12)} />
            <Kpi t="Receita acumulada em 12 meses" v={brl(proj[11].acum)} />
          </div>
          <p className="mt-3 text-xs text-zinc-400">Valor inicial de “novos por mês”: média dos últimos 3 meses. A perda de 5% ao mês é um ponto de partida; ajuste quando houver histórico de cancelamentos.</p>
        </section>
      </main>
    </div>
  );
}
