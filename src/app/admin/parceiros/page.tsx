"use client";
import Link from "next/link";
import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { AvisoProvider, useMsg } from "../../painel/Aviso";
import { btn, card, Selo } from "../../painel/ui";
import { PRECO_ANUAL, PRECO_MENSAL } from "../../_landing/config";

type L = {
  id: string; slug: string; nome: string; ativa: boolean; plano: "mensal" | "anual"; pago_ate: string | null; criado_em: string;
  valor_plano: number | null; conta_teste: boolean; em_desenvolvimento: boolean; indicado_por: string | null;
  indique_modo: "dias" | "comissao"; indique_pct: number; pix_saque: string | null; parceiro_tipo: "fornecedor" | "webdesigner" | null;
};
type Forn = { id: string; codigo: string; nome: string; tipo: string; loja_id: string | null };
type Acesso = { nome: string; email: string; senha: string; slug?: string; codigo?: string | null };
const TIPO_ROT = { fornecedor: "Fornecedor", webdesigner: "Web designer" } as const;
type Cm = { id: string; indicador_id: string; indicado_id: string; base: number; pct: number; valor: number; criado_em: string; liberado_em: string; saque_id: string | null };
type Sq = { id: string; loja_id: string; valor: number; chave_pix: string; status: "pendente" | "pago"; criado_em: string; pago_em: string | null };

const hojeIso = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(new Date());
const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBr = (iso: string) => new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "2-digit" }).format(new Date(iso));
const valorDe = (l: L) => l.valor_plano ?? (l.plano === "anual" ? PRECO_ANUAL : PRECO_MENSAL);
const mensalDe = (l: L) => (l.plano === "anual" ? valorDe(l) / 12 : valorDe(l));
const soma = (xs: number[]) => xs.reduce((t, x) => t + Number(x), 0);

function Kpi({ t, v, nota, cor = "text-zinc-900" }: { t: string; v: string; nota?: string; cor?: string }) {
  return (
    <div className={`${card} !p-4`}>
      <div className="text-xs font-semibold text-zinc-500">{t}</div>
      <div className={`mt-1 text-2xl font-extrabold tracking-tight ${cor}`}>{v}</div>
      {nota && <div className="mt-0.5 text-[11px] leading-snug text-zinc-400">{nota}</div>}
    </div>
  );
}

function statusLoja(l: L): { rot: string; cor: "verde" | "amarelo" | "vermelho" | "cinza" } {
  if (l.ativa) return { rot: "Ativa", cor: "verde" };
  if (!l.pago_ate) return { rot: "Aguardando pagamento", cor: "amarelo" };
  return { rot: "Inativa", cor: "vermelho" };
}

function Parceiros() {
  const router = useRouter();
  const db = supabaseBrowser();
  const [, setMsg] = useMsg();
  const [estado, setEstado] = useState<"carregando" | "negado" | "ok">("carregando");
  const [lojas, setLojas] = useState<L[]>([]);
  const [coms, setComs] = useState<Cm[]>([]);
  const [saques, setSaques] = useState<Sq[]>([]);
  const [aberto, setAberto] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [agora] = useState(() => Date.now());
  const [forns, setForns] = useState<Forn[]>([]);
  const [novoForm, setNovoForm] = useState(false);
  const [novo, setNovo] = useState({ tipo: "fornecedor", nome: "", email: "", whatsapp: "", pct: "20", fornecedor: "" });
  const [acesso, setAcesso] = useState<Acesso | null>(null);
  const [origem, setOrigem] = useState("https://catalogol.com");
  useEffect(() => { Promise.resolve().then(() => setOrigem(window.location.origin)); }, []);

  async function chama(corpo: Record<string, unknown>) {
    const { data: s } = await db.auth.getSession();
    const r = await fetch("/api/admin/parceiros", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${s.session?.access_token}` }, body: JSON.stringify(corpo) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.erro ?? "Algo deu errado.");
    return d;
  }
  async function cria(e: React.FormEvent) {
    e.preventDefault();
    setOcupado("novo");
    try {
      const d = await chama({ acao: "criar", ...novo });
      setAcesso({ nome: novo.nome, email: d.email, senha: d.senha, slug: d.slug, codigo: d.codigo });
      setNovo({ tipo: "fornecedor", nome: "", email: "", whatsapp: "", pct: "20", fornecedor: "" });
      setNovoForm(false);
      await carrega();
    } catch (er) { setMsg(er instanceof Error ? er.message : "Falha ao criar."); }
    setOcupado(null);
  }
  async function novaSenha(p: L) {
    if (!confirm(`Gerar uma NOVA senha para ${p.nome}? A senha atual deixa de valer.`)) return;
    try { const d = await chama({ acao: "senha", loja_id: p.id }); setAcesso({ nome: p.nome, email: d.email, senha: d.senha, slug: p.slug }); } catch (er) { setMsg(er instanceof Error ? er.message : "Falha."); }
  }
  async function mudaPct(p: L) {
    const v = prompt(`Nova comissão de ${p.nome} (%):`, String(Number(p.indique_pct)));
    if (!v) return;
    try { await chama({ acao: "pct", loja_id: p.id, pct: v }); setMsg("Comissão atualizada. Vale para as próximas mensalidades."); carrega(); } catch (er) { setMsg(er instanceof Error ? er.message : "Falha."); }
  }
  const codigoDe = (p: L) => forns.find((f) => f.loja_id === p.id && ["guigol_api", "woocommerce"].includes(f.tipo))?.codigo ?? null;
  const linkRef = (p: L) => `${origem}/entrar?modo=criar&ref=${p.slug}`;
  const linkSync = (p: L) => { const c = codigoDe(p); return c ? `${origem}/entrar?modo=criar&f=${c}` : null; };
  const msgAcesso = (a: Acesso) => `Seu acesso ao painel de parceiros do Catalogol está pronto!\n\nLink para entrar: ${origem}/entrar\nE-mail: ${a.email}\nSenha: ${a.senha}\n\nNo primeiro acesso você escolhe uma senha nova.`;

  const carrega = useCallback(async () => {
    const { data: sessao } = await db.auth.getSession();
    if (!sessao.session) return router.replace("/entrar");
    const { data: admin } = await db.rpc("eh_admin");
    if (!admin) return setEstado("negado");
    const [a, f, b, c] = await Promise.all([
      db.from("lojas").select("id,slug,nome,ativa,plano,pago_ate,criado_em,valor_plano,conta_teste,em_desenvolvimento,indicado_por,indique_modo,indique_pct,pix_saque,parceiro_tipo"),
      db.from("fornecedores").select("id,codigo,nome,tipo,loja_id"),
      db.from("comissoes").select("id,indicador_id,indicado_id,base,pct,valor,criado_em,liberado_em,saque_id").order("criado_em", { ascending: false }),
      db.from("saques").select("id,loja_id,valor,chave_pix,status,criado_em,pago_em").order("criado_em", { ascending: false }),
    ]);
    setLojas((a.data as L[] | null) ?? []);
    setForns((f.data as Forn[] | null) ?? []);
    setComs((b.data as Cm[] | null) ?? []);
    setSaques((c.data as Sq[] | null) ?? []);
    setEstado("ok");
  }, [db, router]);
  useEffect(() => { carrega(); }, [carrega]);

  async function pagar(q: Sq, nome: string) {
    if (!confirm(`Confirmar que você já pagou ${brl(Number(q.valor))} para ${nome} (Pix ${q.chave_pix})?\n\nO saque será marcado como pago.`)) return;
    setOcupado(q.id);
    const { error } = await db.from("saques").update({ status: "pago", pago_em: new Date().toISOString() }).eq("id", q.id);
    setOcupado(null);
    setMsg(error ? error.message : `Saque de ${nome} marcado como pago.`);
    carrega();
  }
  const copia = (t: string, m: string) => navigator.clipboard?.writeText(t).then(() => setMsg(m));

  const d = useMemo(() => {
    const porId = new Map(lojas.map((l) => [l.id, l]));
    const ids = new Set<string>();
    lojas.forEach((l) => { if (l.indique_modo === "comissao") ids.add(l.id); });
    coms.forEach((c) => ids.add(c.indicador_id));
    const parceiros = [...ids].map((id) => porId.get(id)).filter((l): l is L => !!l).map((p) => {
      const indicadas = lojas.filter((l) => l.indicado_por === p.id && !l.conta_teste);
      const ativas = indicadas.filter((l) => l.ativa);
      const mrr = soma(ativas.filter((l) => valorDe(l) > 0).map(mensalDe));
      const minhasComs = coms.filter((c) => c.indicador_id === p.id);
      const livres = minhasComs.filter((c) => !c.saque_id);
      const disponivel = soma(livres.filter((c) => new Date(c.liberado_em).getTime() <= agora).map((c) => c.valor));
      const aLiberar = soma(livres.filter((c) => new Date(c.liberado_em).getTime() > agora).map((c) => c.valor));
      const meusSaques = saques.filter((s) => s.loja_id === p.id);
      const pendentes = meusSaques.filter((s) => s.status === "pendente");
      const emSaque = soma(pendentes.map((s) => s.valor));
      const pago = soma(meusSaques.filter((s) => s.status === "pago").map((s) => s.valor));
      return { p, indicadas, ativas, mrr, mensalEst: (mrr * Number(p.indique_pct)) / 100, minhasComs, disponivel, aLiberar, meusSaques, pendentes, emSaque, pago, total: soma(minhasComs.map((c) => c.valor)) };
    }).sort((x, y) => y.emSaque + y.disponivel - (x.emSaque + x.disponivel) || y.ativas.length - x.ativas.length);

    // Saques de lojas que não estão no modo comissão = bônus de R$ 100 por indicação.
    const idsParceiro = new Set(parceiros.map((x) => x.p.id));
    const bonus = saques.filter((s) => !idsParceiro.has(s.loja_id));
    return { parceiros, porId, bonus };
  }, [lojas, coms, saques, agora]);

  const k = useMemo(() => ({
    devoAgora: soma(d.parceiros.map((x) => x.emSaque)) + soma(d.bonus.filter((s) => s.status === "pendente").map((s) => s.valor)),
    disponivel: soma(d.parceiros.map((x) => x.disponivel)),
    aLiberar: soma(d.parceiros.map((x) => x.aLiberar)),
    pago: soma(d.parceiros.map((x) => x.pago)) + soma(d.bonus.filter((s) => s.status === "pago").map((s) => s.valor)),
    lojasAtivas: d.parceiros.reduce((t, x) => t + x.ativas.length, 0),
    mensalEst: soma(d.parceiros.map((x) => x.mensalEst)),
  }), [d]);

  const casca = (children: React.ReactNode) => (
    <div className="painel">
      <header className="sticky top-0 z-30 border-b border-zinc-200/70 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:px-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo/cubo.svg" alt="" className="h-8 w-auto" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo/wordmark-claro.png" alt="Catalogol" className="h-[18px] w-auto" />
          <span className="rounded-full bg-zinc-900 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">Admin</span>
          <nav className="sem-barra -mx-4 flex w-[calc(100%+2rem)] gap-2 overflow-x-auto px-4 text-sm font-semibold [&_a]:shrink-0 [&_a]:whitespace-nowrap sm:mx-0 sm:ml-auto sm:w-auto sm:flex-wrap sm:justify-end sm:overflow-visible sm:px-0">
            <Link href="/admin" className={btn}>Lojas</Link>
            <Link href="/admin/numeros" className={btn}>Números</Link>
            <Link href="/admin/suporte" className={btn}>Suporte</Link>
            <Link href="/painel" className={btn}>Meu painel</Link>
          </nav>
        </div>
      </header>
      <main className="p-entra mx-auto max-w-6xl p-4 sm:p-8">{children}</main>
    </div>
  );

  if (estado === "carregando") return <div className="painel grid place-items-center">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/logo/cubo.svg" alt="" className="h-14 w-auto animate-pulse" /></div>;
  if (estado === "negado") return casca(<div className={card}><h1 className="text-xl font-extrabold">Acesso restrito</h1><p className="mt-2 text-sm text-zinc-500">Esta área é só para o administrador do Catalogol.</p></div>);

  return casca(
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Parceiros</h1>
          <p className="mt-1 text-sm text-zinc-500">Cadastre fornecedores e web designers, defina o acesso e a comissão de cada um.</p>
        </div>
        <button onClick={() => setNovoForm((v) => !v)} className="p-btn-primario rounded-xl px-4 py-2.5 text-sm font-semibold">{novoForm ? "Fechar" : "+ Novo parceiro"}</button>
      </div>

      {acesso && (
        <section className={`${card} mb-6 space-y-3 border-emerald-200 bg-emerald-50`}>
          <h2 className="text-base font-extrabold text-emerald-900">Acesso de {acesso.nome} pronto</h2>
          <p className="whitespace-pre-wrap rounded-xl bg-white p-3 font-mono text-xs text-zinc-700">{msgAcesso(acesso)}</p>
          {acesso.slug && <p className="text-xs text-emerald-900">Link de divulgação: <span className="font-mono">{`${origem}/entrar?modo=criar&ref=${acesso.slug}`}</span>{acesso.codigo ? <> · com catálogo sincronizado: <span className="font-mono">{`${origem}/entrar?modo=criar&f=${acesso.codigo}`}</span></> : null}</p>}
          <div className="flex gap-2"><button onClick={() => copia(msgAcesso(acesso), "Mensagem copiada!")} className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700">Copiar mensagem</button><button onClick={() => setAcesso(null)} className={btn + " !px-3 !py-1.5 !text-xs"}>Fechar</button></div>
          <p className="text-[11px] text-emerald-800">A senha só aparece agora. Se perder, gere outra na linha do parceiro.</p>
        </section>
      )}

      {novoForm && (
        <form onSubmit={cria} className={`${card} mb-6 space-y-4 text-sm`}>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">Tipo de parceiro
              <select className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm" value={novo.tipo} onChange={(e) => setNovo({ ...novo, tipo: e.target.value, fornecedor: "" })}>
                <option value="fornecedor">Fornecedor</option><option value="webdesigner">Web designer</option>
              </select>
            </label>
            <label className="block">Nome do parceiro
              <input required className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm" value={novo.nome} onChange={(e) => setNovo({ ...novo, nome: e.target.value })} />
            </label>
            <label className="block">E-mail de acesso
              <input required type="email" className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm" value={novo.email} onChange={(e) => setNovo({ ...novo, email: e.target.value })} />
            </label>
            <label className="block">WhatsApp (opcional)
              <input className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm" value={novo.whatsapp} onChange={(e) => setNovo({ ...novo, whatsapp: e.target.value })} />
            </label>
            <label className="block">Comissão sobre cada mensalidade (%)
              <input required inputMode="decimal" className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm" value={novo.pct} onChange={(e) => setNovo({ ...novo, pct: e.target.value })} />
            </label>
            {novo.tipo === "fornecedor" && (
              <label className="block">Catálogo integrado (opcional)
                <select className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm" value={novo.fornecedor} onChange={(e) => setNovo({ ...novo, fornecedor: e.target.value })}>
                  <option value="">Sem catálogo sincronizado (só o link comum)</option>
                  {forns.filter((f) => ["guigol_api", "woocommerce"].includes(f.tipo) && !f.loja_id).map((f) => <option key={f.id} value={f.codigo}>{f.nome} ({f.codigo})</option>)}
                </select>
              </label>
            )}
          </div>
          <p className="text-xs text-zinc-500">O sistema gera uma senha provisória (ele troca no primeiro acesso) e o link de divulgação. {novo.tipo === "webdesigner" ? "O web designer monta as lojas dos clientes e ganha a comissão quando o cliente assinar." : "O fornecedor acompanha as lojas trazidas pelo link e o faturamento delas."}</p>
          <button disabled={ocupado === "novo"} className="p-btn-primario rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-50">{ocupado === "novo" ? "Criando…" : "Criar parceiro"}</button>
        </form>
      )}

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Kpi t="Devo pagar agora" v={brl(k.devoAgora)} cor={k.devoAgora > 0 ? "text-amber-600" : "text-zinc-900"} nota="saques que os parceiros já pediram e esperam o seu Pix" />
        <Kpi t="Disponível para saque" v={brl(k.disponivel)} nota="comissão já liberada que ainda não foi pedida (mínimo de R$ 100 por saque)" />
        <Kpi t="A liberar (carência de 7 dias)" v={brl(k.aLiberar)} />
        <Kpi t="Já pago aos parceiros" v={brl(k.pago)} cor="text-emerald-700" />
        <Kpi t="Lojas ativas via parceiros" v={String(k.lojasAtivas)} />
        <Kpi t="Comissão mensal estimada" v={brl(k.mensalEst)} nota="% de cada parceiro sobre a mensalidade das lojas ativas dele" />
      </div>

      <section className={`${card} !p-0 overflow-hidden`}>
        <div className="border-b border-zinc-100 px-5 py-4">
          <h2 className="text-lg font-extrabold">Parceiros com comissão</h2>
          <p className="text-xs text-zinc-500">Clique em uma linha para ver as lojas indicadas, as comissões e os saques.</p>
        </div>
        {!d.parceiros.length ? (
          <p className="px-5 py-8 text-sm text-zinc-500">Nenhum parceiro ainda. Para virar parceiro, abra a loja dele em Lojas e escolha “% das mensalidades” em Indique e Ganhe.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="bg-zinc-50 text-xs text-zinc-500">
                <tr>
                  <th className="px-5 py-2.5 font-semibold">Parceiro</th>
                  <th className="px-2 font-semibold">%</th>
                  <th className="px-2 font-semibold">Lojas (ativas/total)</th>
                  <th className="px-2 font-semibold">Gera por mês</th>
                  <th className="px-2 font-semibold">Disponível</th>
                  <th className="px-2 font-semibold">A liberar</th>
                  <th className="px-2 font-semibold">Pediu saque</th>
                  <th className="px-5 font-semibold">Já pago</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {d.parceiros.map((x) => {
                  const aberta = aberto === x.p.id;
                  return (
                    <Fragment key={x.p.id}>
                      <tr onClick={() => setAberto(aberta ? null : x.p.id)} className="cursor-pointer hover:bg-zinc-50">
                        <td className="px-5 py-3"><b>{x.p.nome}</b> <span className="text-xs text-zinc-400">{x.p.slug}</span>{x.p.parceiro_tipo && <span className="ml-2 align-middle"><Selo cor={x.p.parceiro_tipo === "fornecedor" ? "azul" : "amarelo"}>{TIPO_ROT[x.p.parceiro_tipo]}</Selo></span>}</td>
                        <td className="px-2">{Number(x.p.indique_pct)}%</td>
                        <td className="px-2"><b className="font-extrabold text-emerald-700">{x.ativas.length}</b> <span className="text-xs text-zinc-500">de {x.indicadas.length}</span></td>
                        <td className="px-2">{brl(x.mensalEst)}</td>
                        <td className="px-2">{brl(x.disponivel)}</td>
                        <td className="px-2 text-zinc-500">{brl(x.aLiberar)}</td>
                        <td className="px-2">{x.emSaque > 0 ? <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-extrabold text-amber-800">{brl(x.emSaque)}</span> : <span className="text-zinc-300">—</span>}</td>
                        <td className="px-5 font-semibold text-emerald-700">{brl(x.pago)}</td>
                      </tr>
                      {aberta && (
                        <tr className="bg-zinc-50/60">
                          <td colSpan={8} className="space-y-5 px-5 py-4">
                            <div className="space-y-2 rounded-xl border border-zinc-200 bg-white p-3 text-xs">
                              <div className="flex flex-wrap items-center gap-2"><b className="w-36 shrink-0">Link (sem catálogo sincronizado)</b><span className="min-w-0 flex-1 truncate font-mono text-zinc-600">{linkRef(x.p)}</span><button onClick={() => copia(linkRef(x.p), "Link copiado!")} className={btn + " !px-3 !py-1.5 !text-xs"}>Copiar</button></div>
                              {linkSync(x.p) && <div className="flex flex-wrap items-center gap-2"><b className="w-36 shrink-0">Link (catálogo sincronizado)</b><span className="min-w-0 flex-1 truncate font-mono text-zinc-600">{linkSync(x.p)}</span><button onClick={() => copia(linkSync(x.p)!, "Link copiado!")} className={btn + " !px-3 !py-1.5 !text-xs"}>Copiar</button></div>}
                              <div className="flex flex-wrap gap-2 pt-1"><button onClick={() => mudaPct(x.p)} className={btn + " !px-3 !py-1.5 !text-xs"}>Mudar comissão ({Number(x.p.indique_pct)}%)</button>{x.p.parceiro_tipo && <button onClick={() => novaSenha(x.p)} className={btn + " !px-3 !py-1.5 !text-xs"}>Gerar nova senha de acesso</button>}</div>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-xs text-zinc-600">
                              <span>Chave Pix cadastrada: {x.p.pix_saque ? <b className="font-mono text-zinc-800">{x.p.pix_saque}</b> : <i>ainda não informou</i>}</span>
                              <span>Total já gerado em comissões: <b className="text-zinc-800">{brl(x.total)}</b></span>
                              <span>Mensalidade das lojas ativas: <b className="text-zinc-800">{brl(x.mrr)}</b></span>
                            </div>

                            {x.pendentes.length > 0 && (
                              <div>
                                <h3 className="mb-2 text-sm font-extrabold">Saques para pagar</h3>
                                <ul className="space-y-2">
                                  {x.pendentes.map((q) => (
                                    <li key={q.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm">
                                      <span><b>{brl(Number(q.valor))}</b> · pedido em {dataBr(q.criado_em)} · Pix <span className="font-mono">{q.chave_pix}</span></span>
                                      <span className="flex gap-2">
                                        <button onClick={() => copia(q.chave_pix, "Chave Pix copiada!")} className={btn + " !px-3 !py-1.5 !text-xs"}>Copiar Pix</button>
                                        <button onClick={() => pagar(q, x.p.nome)} disabled={ocupado === q.id} className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">{ocupado === q.id ? "Salvando…" : "Marcar como pago"}</button>
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            <div className="grid gap-5 lg:grid-cols-2">
                              <div>
                                <h3 className="mb-2 text-sm font-extrabold">Lojas indicadas</h3>
                                {!x.indicadas.length ? <p className="text-xs text-zinc-500">Nenhuma loja indicada ainda.</p> : (
                                  <ul className="divide-y divide-zinc-100 rounded-xl border border-zinc-200 bg-white text-sm">
                                    {[...x.indicadas].sort((a, b) => Number(b.ativa) - Number(a.ativa) || b.criado_em.localeCompare(a.criado_em)).map((l) => {
                                      const s = statusLoja(l);
                                      return (
                                        <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                                          <span><b>{l.nome}</b> <span className="text-xs text-zinc-400">{l.slug}</span>{l.ativa && valorDe(l) > 0 && <span className="ml-2 text-xs text-zinc-500">{brl(mensalDe(l))}/mês</span>}</span>
                                          <span className="flex items-center gap-2">{l.pago_ate && <span className="text-xs text-zinc-400">até {l.pago_ate.split("-").reverse().join("/")}</span>}<Selo cor={s.cor}>{s.rot}</Selo></span>
                                        </li>
                                      );
                                    })}
                                  </ul>
                                )}
                              </div>
                              <div>
                                <h3 className="mb-2 text-sm font-extrabold">Últimas comissões</h3>
                                {!x.minhasComs.length ? <p className="text-xs text-zinc-500">Nenhuma comissão gerada ainda.</p> : (
                                  <ul className="divide-y divide-zinc-100 rounded-xl border border-zinc-200 bg-white text-sm">
                                    {x.minhasComs.slice(0, 12).map((c) => {
                                      const liberada = new Date(c.liberado_em).getTime() <= agora;
                                      return (
                                        <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                                          <span>{d.porId.get(c.indicado_id)?.nome ?? "Loja"} <span className="text-xs text-zinc-400">{dataBr(c.criado_em)} · {Number(c.pct)}% de {brl(Number(c.base))}</span></span>
                                          <span className="flex items-center gap-2"><b>{brl(Number(c.valor))}</b><Selo cor={c.saque_id ? "azul" : liberada ? "verde" : "cinza"}>{c.saque_id ? "Em saque" : liberada ? "Disponível" : `Libera ${dataBr(c.liberado_em)}`}</Selo></span>
                                        </li>
                                      );
                                    })}
                                  </ul>
                                )}
                              </div>
                            </div>

                            {x.meusSaques.some((s) => s.status === "pago") && (
                              <div>
                                <h3 className="mb-2 text-sm font-extrabold">Pagamentos já feitos</h3>
                                <ul className="divide-y divide-zinc-100 rounded-xl border border-zinc-200 bg-white text-sm">
                                  {x.meusSaques.filter((s) => s.status === "pago").map((s) => (
                                    <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                                      <span>{s.pago_em ? dataBr(s.pago_em) : dataBr(s.criado_em)} · Pix <span className="font-mono text-xs">{s.chave_pix}</span></span>
                                      <b className="text-emerald-700">{brl(Number(s.valor))}</b>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {d.bonus.length > 0 && (
        <section className={`${card} mt-6 !p-0 overflow-hidden`}>
          <div className="border-b border-zinc-100 px-5 py-4">
            <h2 className="text-lg font-extrabold">Bônus de R$ 100 por indicação</h2>
            <p className="text-xs text-zinc-500">Lojistas que indicaram 5 lojas e pediram o saque do bônus.</p>
          </div>
          <ul className="divide-y divide-zinc-100 text-sm">
            {d.bonus.map((q) => {
              const l = d.porId.get(q.loja_id);
              return (
                <li key={q.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                  <span><b>{l?.nome ?? "Loja"}</b> · {brl(Number(q.valor))} · pedido em {dataBr(q.criado_em)} · Pix <span className="font-mono text-xs">{q.chave_pix}</span></span>
                  {q.status === "pendente" ? (
                    <span className="flex gap-2">
                      <button onClick={() => copia(q.chave_pix, "Chave Pix copiada!")} className={btn + " !px-3 !py-1.5 !text-xs"}>Copiar Pix</button>
                      <button onClick={() => pagar(q, l?.nome ?? "o lojista")} disabled={ocupado === q.id} className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">Marcar como pago</button>
                    </span>
                  ) : <Selo cor="verde">Pago {q.pago_em ? dataBr(q.pago_em) : ""}</Selo>}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>,
  );
}

export default function Page() {
  return <AvisoProvider><Parceiros /></AvisoProvider>;
}
