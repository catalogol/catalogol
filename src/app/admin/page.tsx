"use client";
import Link from "next/link";
import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { AvisoProvider, useMsg } from "../painel/Aviso";
import { btn, btnPreto, card, Selo } from "../painel/ui";
import { PRECO_ANUAL, PRECO_MENSAL } from "../_landing/config";
import { FilaComprovantes } from "./FilaComprovantes";

type Loja = {
  id: string;
  slug: string;
  nome: string;
  whatsapp: string | null;
  ativa: boolean;
  plano: "mensal" | "anual";
  pago_ate: string | null;
  criado_em: string;
  produtos: { count: number }[];
  indique_modo: "dias" | "comissao";
  indique_pct: number;
  valor_plano: number | null;
  conta_teste: boolean;
  em_desenvolvimento: boolean;
  fornecedor_id: string | null;
  indicado_por: string | null;
};

type Acesso = { ultimo_acesso: string | null; ultimo_login: string | null };
type SaqueAdm = { id: string; valor: number; chave_pix: string; status: "pendente" | "pago"; criado_em: string; pago_em: string | null; lojas: { nome: string; slug: string } | null };

type Parceiro = { tipo: "fornecedor" | "vendedor"; id: string; nome: string; codigo: string; loja_id: string | null; link_ativas: number; link_total: number; forn_ativas: number; forn_total: number };
type Aba = "pagantes" | "ativas" | "aguardando" | "inativas" | "desenvolvimento";
type Ordem = "nome" | "plano" | "venc" | "criada" | "produtos";
type Filtro = "todas" | "vencendo" | "atraso";
type Origem = { chave: string; rotulo: string; tipo: "normal" | "fornecedor" | "parceiro" | "indicacao" };
const COR_ORIGEM: Record<Origem["tipo"], string> = { normal: "bg-zinc-100 text-zinc-600", fornecedor: "bg-blue-50 text-blue-700", parceiro: "bg-violet-50 text-violet-700", indicacao: "bg-amber-50 text-amber-700" };
const POR_PAGINA = 20;
const slugAuto = (nome: string, atual: { nome: string; slug: string }) => (atual.slug === "" || atual.slug === slugSimples(atual.nome) ? slugSimples(nome) : atual.slug);
const slugSimples = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const brl0 = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const hoje = () => new Date().toISOString().slice(0, 10);
const grupoDe = (l: Loja): Aba => (l.em_desenvolvimento ? "desenvolvimento" : l.ativa ? (!l.conta_teste && valorDe(l) > 0 ? "pagantes" : "ativas") : l.pago_ate ? "inativas" : "aguardando");
const motivoInativa = (l: Loja) => (l.pago_ate && l.pago_ate < hoje() ? "Falta de pagamento" : "Cancelada");
const diasEntre = (a: string, b: string) => Math.round((new Date(a.slice(0, 10)).getTime() - new Date(b.slice(0, 10)).getTime()) / 864e5);
const haDias = (iso: string) => { const d = diasEntre(hoje(), iso); return d <= 0 ? "hoje" : d === 1 ? "há 1 dia" : `há ${d} dias`; };
const prazoLoja = (l: Loja): { txt: string; cor: "vermelho" | "amarelo" | "verde" | "cinza" } | null => {
  if (!l.pago_ate) return l.ativa ? null : { txt: `Aguardando pagamento ${haDias(l.criado_em)}`, cor: "amarelo" };
  const d = diasEntre(l.pago_ate, hoje());
  if (d < 0) return { txt: `Venceu ${d === -1 ? "há 1 dia" : `há ${-d} dias`}`, cor: "vermelho" };
  if (d === 0) return { txt: "Vence hoje", cor: "amarelo" };
  return { txt: `Vence em ${d} ${d === 1 ? "dia" : "dias"}`, cor: d <= 5 ? "amarelo" : "verde" };
};
/** Valor que a loja paga pelo plano (período do plano). Null no banco = preço padrão. */
const valorDe = (l: Loja) => l.valor_plano ?? (l.plano === "anual" ? PRECO_ANUAL : PRECO_MENSAL);
const mensalDe = (l: Loja) => (l.conta_teste ? 0 : l.plano === "anual" ? valorDe(l) / 12 : valorDe(l));
const rotuloValor = (l: Loja) => (l.conta_teste ? "Teste" : valorDe(l) === 0 ? "Gratuita" : `${brl2(valorDe(l))} / ${l.plano === "anual" ? "ano" : "mês"}`);
const brl2 = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const ONLINE_MS = 5 * 60_000;
const visto = (a: Acesso | undefined, agora: number) => {
  const t = a?.ultimo_acesso ?? a?.ultimo_login ?? null;
  if (!t) return { online: false, txt: "Nunca entrou" };
  const ms = agora - new Date(t).getTime();
  if (a?.ultimo_acesso && ms < ONLINE_MS) return { online: true, txt: "Online agora" };
  const min = Math.floor(ms / 60_000);
  const txt = min < 60 ? `há ${Math.max(1, min)} min` : min < 1440 ? `há ${Math.floor(min / 60)} h` : `há ${Math.floor(min / 1440)} d`;
  return { online: false, txt: `Visto ${txt}` };
};
const dataBr = (iso: string | null) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "—");

export default function Admin() {
  return (
    <AvisoProvider>
      <AdminInterno />
    </AvisoProvider>
  );
}

function AdminInterno() {
  const router = useRouter();
  const db = supabaseBrowser();
  const [estado, setEstado] = useState<"carregando" | "negado" | "ok">("carregando");
  const [lojas, setLojas] = useState<Loja[]>([]);
  const [busca, setBusca] = useState("");
  const [aba, setAba] = useState<Aba>("pagantes");
  const [saques, setSaques] = useState<SaqueAdm[]>([]);
  const [parceiros, setParceiros] = useState<Parceiro[]>([]);
  const [emails, setEmails] = useState<Record<string, string>>({});
  const [acessos, setAcessos] = useState<Record<string, Acesso>>({});
  const [agora, setAgora] = useState(() => Date.now());
  const [soOnline, setSoOnline] = useState(false);
  const [msg, setMsg] = useMsg();
  const [ordem, setOrdem] = useState<Ordem>("criada");
  const [asc, setAsc] = useState(false);
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [origemSel, setOrigemSel] = useState("todas");
  const [pagina, setPagina] = useState(0);
  const [aberta, setAberta] = useState<string | null>(null);
  const [parceiroAberto, setParceiroAberto] = useState<string | null>(null);
  const [novoForm, setNovoForm] = useState(false);
  const [novo, setNovo] = useState({ nome: "", slug: "", email: "", whatsapp: "", fornecedor: "" });
  const [acesso, setAcesso] = useState<{ nome: string; slug: string; email: string; senha: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const carrega = useCallback(async () => {
    const { data: sessao } = await db.auth.getSession();
    if (!sessao.session) return router.replace("/entrar");
    const { data: admin } = await db.rpc("eh_admin");
    if (!admin) return setEstado("negado");
    const { data, error } = await db
      .from("lojas")
      .select("id,slug,nome,whatsapp,ativa,plano,pago_ate,criado_em,indique_modo,indique_pct,valor_plano,conta_teste,em_desenvolvimento,fornecedor_id,indicado_por,produtos!loja_id(count)")
      .order("criado_em", { ascending: false });
    if (error) setMsg(error.message);
    setLojas((data as unknown as Loja[]) ?? []);
    const { data: sq } = await db.from("saques").select("id,valor,chave_pix,status,criado_em,pago_em,lojas(nome,slug)").order("criado_em", { ascending: false }).limit(50);
    setSaques((sq as unknown as SaqueAdm[]) ?? []);
    const { data: em } = await db.rpc("admin_emails");
    setEmails(Object.fromEntries(((em as { loja_id: string; email: string }[] | null) ?? []).map((x) => [x.loja_id, x.email])));
    const { data: ac } = await db.rpc("admin_acessos");
    setAcessos(Object.fromEntries(((ac as (Acesso & { loja_id: string })[] | null) ?? []).map((x) => [x.loja_id, x])));
    setAgora(Date.now());
    const { data: pa } = await db.rpc("admin_parceiros");
    setParceiros((pa as Parceiro[] | null) ?? []);
    setEstado("ok");
  }, [db, router]);

  useEffect(() => {
    carrega();
    const t = setInterval(carrega, 60_000); // presença (online) atualiza sozinha
    return () => clearInterval(t);
  }, [carrega]);

  async function pagaSaque(id: string) {
    const { error } = await db.from("saques").update({ status: "pago", pago_em: new Date().toISOString() }).eq("id", id);
    setMsg(error ? error.message : "Saque marcado como pago.");
    carrega();
  }

  async function atualiza(id: string, campos: Partial<Pick<Loja, "ativa" | "plano" | "pago_ate" | "indique_modo" | "indique_pct" | "valor_plano" | "conta_teste" | "em_desenvolvimento">>) {
    const { error } = await db.from("lojas").update(campos).eq("id", id);
    setMsg(error ? error.message : "Salvo.");
    carrega();
  }

  const chama = useCallback(async (corpo: Record<string, unknown>) => {
    const tk = (await db.auth.getSession()).data.session?.access_token ?? "";
    const r = await fetch("/api/admin/desenvolvimento", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${tk}` }, body: JSON.stringify(corpo) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.erro ?? "Não consegui concluir.");
    return d;
  }, [db]);

  async function excluiLoja(l: Loja) {
    const prods = l.produtos?.[0]?.count ?? 0;
    const digitado = prompt(`EXCLUIR "${l.nome}" para sempre?\n\nIsso apaga a loja, os ${prods} produtos, os pedidos, a conta de acesso e tudo mais. Não tem como desfazer.\n\nPara confirmar, digite: excluir`);
    if (digitado === null) return;
    if (digitado.trim().toLowerCase() !== "excluir") return setMsg("Você não digitou \"excluir\". Nada foi excluído.");
    setOcupado(true);
    try {
      await chama({ acao: "excluir", loja_id: l.id, confirmacao: digitado });
      setAberta(null);
      setMsg(`Loja "${l.nome}" excluída.`);
      await carrega();
    } catch (er) { setMsg(er instanceof Error ? er.message : "Falha ao excluir."); }
    setOcupado(false);
  }

  async function ligaGuigol(l: Loja) {
    if (!confirm(`Ligar "${l.nome}" à Guigol? O catálogo e o estoque dela serão importados agora e atualizados automaticamente.`)) return;
    setOcupado(true);
    try {
      const d = await chama({ acao: "fornecedor", loja_id: l.id, codigo: "guigol" });
      setMsg(`Guigol ligada em ${l.nome}. ${d.resumo ?? ""}`);
      await carrega();
    } catch (er) { setMsg(er instanceof Error ? er.message : "Falha ao ligar o fornecedor."); }
    setOcupado(false);
  }

  async function criaSite(e: React.FormEvent) {
    e.preventDefault();
    setOcupado(true);
    try {
      const d = await chama({ acao: "criar", ...novo });
      setAcesso({ nome: novo.nome, slug: d.slug, email: d.email, senha: d.senha });
      setNovo({ nome: "", slug: "", email: "", whatsapp: "", fornecedor: "" });
      setNovoForm(false);
      await carrega();
    } catch (er) { setMsg(er instanceof Error ? er.message : "Falha ao criar."); }
    setOcupado(false);
  }

  // Entra no painel do cliente (sem precisar da senha). A sessão do admin fica guardada para o botão "Voltar ao admin".
  async function abrePainel(l: Loja) {
    setOcupado(true);
    try {
      const { data: sessao } = await db.auth.getSession();
      const d = await chama({ acao: "entrar", loja_id: l.id });
      localStorage.setItem("catalogol:admin-sessao", JSON.stringify({ access_token: sessao.session?.access_token, refresh_token: sessao.session?.refresh_token }));
      const { error } = await db.auth.verifyOtp({ type: "magiclink", token_hash: d.token_hash });
      if (error) { localStorage.removeItem("catalogol:admin-sessao"); throw new Error("Não consegui entrar no painel do cliente."); }
      window.location.assign("/painel");
    } catch (er) { setMsg(er instanceof Error ? er.message : "Falha ao entrar."); setOcupado(false); }
  }

  async function novaSenha(l: Loja) {
    try {
      const d = await chama({ acao: "senha", loja_id: l.id });
      setAcesso({ nome: l.nome, slug: l.slug, email: d.email, senha: d.senha });
    } catch (er) { setMsg(er instanceof Error ? er.message : "Falha ao gerar a senha."); }
  }

  const mensagemAcesso = (email: string, senha: string) => `Seu catálogo está pronto!\n\nLink para entrar: https://catalogol.com/entrar\nE-mail: ${email}\nSenha: ${senha}`;

  /** Gera uma senha nova e já copia a mensagem (só o link e os dados de acesso) para mandar ao cliente. */
  async function copiaMensagem(l: Loja) {
    if (!confirm(`Copiar a mensagem de acesso de "${l.nome}"? Isso gera uma NOVA senha (a anterior deixa de valer).`)) return;
    try {
      const d = await chama({ acao: "senha", loja_id: l.id });
      setAcesso({ nome: l.nome, slug: l.slug, email: d.email, senha: d.senha });
      await navigator.clipboard.writeText(mensagemAcesso(d.email, d.senha));
      setMsg(`Mensagem de ${l.nome} copiada! É só colar e enviar.`);
    } catch (er) { setMsg(er instanceof Error ? er.message : "Falha ao copiar a mensagem."); }
  }

  function entrega(l: Loja) {
    if (!confirm(`Entregar "${l.nome}" ao cliente? Depois disso, o primeiro acesso dele pede o pagamento da hospedagem e o painel fica bloqueado até pagar.`)) return;
    atualiza(l.id, { em_desenvolvimento: false, ativa: false });
  }

  // Renova o plano a partir da data de vencimento (ou de hoje, se já venceu).
  function renova(l: Loja) {
    const base = l.pago_ate && l.pago_ate > hoje() ? new Date(l.pago_ate) : new Date();
    base.setMonth(base.getMonth() + (l.plano === "anual" ? 12 : 1));
    atualiza(l.id, { pago_ate: base.toISOString().slice(0, 10), ativa: true });
  }

  /** De onde a loja veio: link normal, um fornecedor/parceiro (link de divulgação) ou indicação de outro lojista. */
  const origemDe = useCallback((l: Loja): Origem => {
    if (l.indicado_por) {
      const p = parceiros.find((x) => x.loja_id === l.indicado_por);
      if (p) return { chave: `p:${p.id}`, rotulo: p.nome, tipo: p.tipo === "fornecedor" ? "fornecedor" : "parceiro" };
      const ind = lojas.find((x) => x.id === l.indicado_por);
      return { chave: "ind", rotulo: ind ? `Indicação de ${ind.nome}` : "Indicação de lojista", tipo: "indicacao" };
    }
    if (l.fornecedor_id) {
      const p = parceiros.find((x) => x.id === l.fornecedor_id);
      return { chave: `p:${l.fornecedor_id}`, rotulo: p?.nome ?? "Fornecedor", tipo: "fornecedor" };
    }
    return { chave: "normal", rotulo: "Link normal", tipo: "normal" };
  }, [lojas, parceiros]);

  const resumoOrigens = useMemo(() => {
    const m = new Map<string, { chave: string; rotulo: string; tipo: Origem["tipo"]; total: number; pagantes: number }>();
    for (const l of lojas) {
      if (l.conta_teste || l.em_desenvolvimento) continue;
      const o = origemDe(l);
      const r = m.get(o.chave) ?? { chave: o.chave, rotulo: o.chave === "ind" ? "Indicação de lojista" : o.rotulo, tipo: o.tipo, total: 0, pagantes: 0 };
      r.total++;
      if (grupoDe(l) === "pagantes") r.pagantes++;
      m.set(o.chave, r);
    }
    return [...m.values()].sort((a, b) => (a.chave === "normal" ? -1 : b.chave === "normal" ? 1 : b.total - a.total));
  }, [lojas, origemDe]);

  const buscadas = useMemo(() => {
    const q = busca.trim().toLowerCase();
    const base = origemSel === "todas" ? lojas : lojas.filter((l) => origemDe(l).chave === origemSel);
    return q ? base.filter((l) => l.nome.toLowerCase().includes(q) || l.slug.includes(q) || (emails[l.id] ?? "").toLowerCase().includes(q) || (!/[a-z@]/.test(q) && (l.whatsapp ?? "").includes(q.replace(/\D/g, "") || "\u0000"))) : base;
  }, [lojas, busca, emails, origemSel, origemDe]);

  const contagem = useMemo(() => {
    const c = { pagantes: 0, ativas: 0, aguardando: 0, inativas: 0, desenvolvimento: 0 };
    for (const l of buscadas) c[grupoDe(l)]++;
    return c;
  }, [buscadas]);

  const kpis = useMemo(() => {
    const h = hoje();
    const ativas = lojas.filter((l) => l.ativa && !l.conta_teste);
    const mrr = ativas.reduce((t, l) => t + mensalDe(l), 0);
    return {
      ativas: ativas.length,
      gratis: ativas.filter((l) => valorDe(l) === 0).length,
      mrr,
      vencendo: ativas.filter((l) => valorDe(l) > 0 && l.pago_ate && l.pago_ate >= h && diasEntre(l.pago_ate, h) <= 7).length,
      atraso: ativas.filter((l) => valorDe(l) > 0 && l.pago_ate && l.pago_ate < h).length,
      novas: lojas.filter((l) => !l.conta_teste && !l.em_desenvolvimento && diasEntre(h, l.criado_em) <= 30).length,
    };
  }, [lojas]);

  const filtradas = useMemo(() => {
    const h = hoje();
    let r = buscadas.filter((l) => grupoDe(l) === aba);
    if (soOnline) r = r.filter((l) => visto(acessos[l.id], agora).online);
    if (aba === "pagantes" && filtro === "vencendo") r = r.filter((l) => l.pago_ate && l.pago_ate >= h && diasEntre(l.pago_ate, h) <= 7);
    if (aba === "pagantes" && filtro === "atraso") r = r.filter((l) => l.pago_ate && l.pago_ate < h);
    const chave = (l: Loja): string | number => ordem === "nome" ? l.nome.toLowerCase() : ordem === "plano" ? l.plano : ordem === "venc" ? (l.pago_ate ?? "9999") : ordem === "produtos" ? (l.produtos?.[0]?.count ?? 0) : l.criado_em;
    return [...r].sort((x, y) => { const a = chave(x), b = chave(y); return (a < b ? -1 : a > b ? 1 : 0) * (asc ? 1 : -1); });
  }, [buscadas, aba, filtro, ordem, asc, soOnline, acessos, agora]);

  const paginas = Math.max(1, Math.ceil(filtradas.length / POR_PAGINA));
  const visiveis = filtradas.slice(pagina * POR_PAGINA, (pagina + 1) * POR_PAGINA);
  const ordena = (o: Ordem) => { if (o === ordem) setAsc(!asc); else { setOrdem(o); setAsc(o === "nome" || o === "venc"); } setPagina(0); };
  const seta = (o: Ordem) => (o === ordem ? (asc ? " ↑" : " ↓") : "");

  function exporta() {
    const linhas = [["Loja", "Endereço", "E-mail", "WhatsApp", "Plano", "Pago até", "Situação", "Produtos", "Criada em"], ...filtradas.map((l) => [l.nome, l.slug, emails[l.id] ?? "", l.whatsapp ?? "", l.plano, l.pago_ate ?? "", grupoDe(l) === "inativas" ? motivoInativa(l) : grupoDe(l), String(l.produtos?.[0]?.count ?? 0), l.criado_em.slice(0, 10)])];
    const csv = linhas.map((c) => c.map((v) => `"${v.replace(/"/g, '""')}"`).join(";")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
    a.download = `lojas-${aba}-${hoje()}.csv`;
    a.click();
  }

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
            <Link href="/admin/parceiros" className={btn}>Parceiros</Link>
            <Link href="/admin/numeros" className={btn}>Números</Link>
            <Link href="/admin/pix-automatico" className={btn}>Pix Automático</Link>
            <Link href="/admin/suporte" className={btn}>Suporte</Link>
            <Link href="/admin/escudos" className={btn}>Escudos</Link>
            <Link href="/painel" className={btn}>Meu painel</Link>
          </nav>
        </div>
      </header>
      <main className="p-entra mx-auto max-w-6xl p-4 sm:p-8">{children}</main>
    </div>
  );

  if (estado === "carregando")
    return (
      <div className="painel grid place-items-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo/cubo.svg" alt="" className="h-14 w-auto animate-pulse" />
      </div>
    );
  if (estado === "negado")
    return casca(
      <div className={card}>
        <h1 className="text-xl font-extrabold">Acesso restrito</h1>
        <p className="mt-2 text-sm text-zinc-500">Esta área é só para o administrador do Catalogol.</p>
        <Link href="/painel" className={`${btnPreto} mt-4 inline-block`}>Ir para o meu painel</Link>
      </div>,
    );

  return casca(
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Lojas da plataforma</h1>
          <p className="mt-1 text-sm text-zinc-500">Receita, vencimentos e status de cada cliente.</p>
        </div>
        <button onClick={exporta} className={btn}>Exportar lista (CSV)</button>
      </div>
      <FilaComprovantes onMudou={carrega} />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        {([
          ["Lojas ativas", String(kpis.ativas), "text-zinc-900", kpis.gratis ? `${kpis.gratis} gratuita${kpis.gratis > 1 ? "s" : ""} · sem contas de teste` : "sem contas de teste"],
          ["Receita mensal (MRR)", brl0(kpis.mrr), "text-emerald-700", "só lojas que pagam · anual ÷ 12"],
          ["Vencendo em 7 dias", String(kpis.vencendo), kpis.vencendo ? "text-amber-600" : "text-zinc-900", null],
          ["Pagamento em atraso", String(kpis.atraso), kpis.atraso ? "text-red-600" : "text-zinc-900", null],
          ["Novas em 30 dias", String(kpis.novas), "text-zinc-900", null],
        ] as [string, string, string, string | null][]).map(([t, v, cor, nota]) => (
          <div key={t} className={`${card} !p-4`}>
            <div className="text-xs font-semibold text-zinc-500">{t}</div>
            <div className={`mt-1 text-2xl font-extrabold tracking-tight ${cor}`}>{v}</div>
            {nota && <div className="mt-0.5 text-[11px] text-zinc-400">{nota}</div>}
          </div>
        ))}
      </div>

      {parceiros.length > 0 && (
        <section className={`${card} mt-5`}>
          <h2 className="font-bold">Lojas por parceiro</h2>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-zinc-500">
                <tr><th className="py-1 pr-3 font-semibold">Parceiro</th><th className="px-2 font-semibold">Pelo link de indicação (ativas)</th><th className="px-2 font-semibold">Usam como fornecedor (ativas)</th></tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {parceiros.map((p) => {
                  const chave = p.tipo + p.id;
                  const doLink = lojas.filter((l) => (p.loja_id && l.indicado_por === p.loja_id) || (p.tipo === "vendedor" && l.fornecedor_id === p.id));
                  const doForn = p.tipo === "fornecedor" ? lojas.filter((l) => l.fornecedor_id === p.id) : [];
                  const aberto = parceiroAberto === chave;
                  const lista = (titulo: string, ls: Loja[]) => (
                    <div>
                      <div className="mb-1 text-xs font-bold text-zinc-600">{titulo} ({ls.length})</div>
                      {ls.length === 0 ? <div className="text-xs text-zinc-400">Nenhuma loja.</div> : (
                        <ul className="space-y-1">
                          {[...ls].sort((x, y) => Number(y.ativa) - Number(x.ativa)).map((l) => {
                            const g = grupoDe(l);
                            const rot = g === "pagantes" ? "Ativa · paga" : g === "ativas" ? (l.conta_teste ? "Ativa · teste" : "Ativa · gratuita") : g === "aguardando" ? "Aguardando pagamento" : g === "inativas" ? "Inativa" : "Em desenvolvimento";
                            return <li key={l.id} className="flex items-center justify-between gap-2 text-xs"><span><b>{l.nome}</b> <span className="text-zinc-400">{l.slug}</span></span><span className={`rounded-full px-2 py-0.5 font-semibold ${l.ativa ? "bg-emerald-50 text-emerald-700" : "bg-zinc-100 text-zinc-500"}`}>{rot}</span></li>;
                          })}
                        </ul>
                      )}
                    </div>
                  );
                  return (
                    <Fragment key={chave}>
                      <tr onClick={() => setParceiroAberto(aberto ? null : chave)} className="cursor-pointer hover:bg-zinc-50">
                        <td className="py-2 pr-3"><span className="mr-1 text-zinc-400">{aberto ? "▾" : "▸"}</span><b>{p.nome}</b> <span className="text-xs text-zinc-500">{p.tipo === "fornecedor" ? "fornecedor" : "vendedor"} · /f/{p.codigo}</span></td>
                        <td className="px-2"><b className="font-extrabold text-emerald-700">{p.link_ativas}</b> <span className="text-xs text-zinc-500">de {p.link_total}</span></td>
                        <td className="px-2">{p.tipo === "fornecedor" ? <><b className="font-extrabold text-emerald-700">{p.forn_ativas}</b> <span className="text-xs text-zinc-500">de {p.forn_total}</span></> : <span className="text-zinc-400">—</span>}</td>
                      </tr>
                      {aberto && (
                        <tr><td colSpan={3} className="bg-zinc-50 px-3 py-3">
                          <div className={`grid gap-4 ${p.tipo === "fornecedor" ? "sm:grid-cols-2" : ""}`}>
                            {lista("Vieram pelo link de indicação", doLink)}
                            {p.tipo === "fornecedor" && lista("Usam como fornecedor", doForn)}
                          </div>
                        </td></tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {saques.some((q) => q.status === "pendente") && (
        <section className={`${card} mt-5 border-amber-300 bg-amber-50/60`}>
          <h2 className="font-bold">Saques pedidos (pagar por Pix)</h2>
          <ul className="mt-2 divide-y divide-amber-200/60 text-sm">
            {saques.filter((q) => q.status === "pendente").map((q) => (
              <li key={q.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="min-w-0"><b>{q.lojas?.nome ?? "—"}</b> · {dataBr(q.criado_em)}<br /><span className="break-all text-zinc-600">Pix: <b>{q.chave_pix}</b></span></span>
                <span className="flex items-center gap-2"><b>R$ {Number(q.valor).toFixed(2).replace(".", ",")}</b><button onClick={() => pagaSaque(q.id)} className={btnPreto}>Marcar como pago</button></span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-6">
        <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-zinc-400">De onde vieram (sem testes) · total e pagantes</p>
        <div className="flex flex-wrap gap-2 text-xs font-semibold">
          <button onClick={() => { setOrigemSel("todas"); setPagina(0); }} className={`rounded-full border px-3 py-1.5 ${origemSel === "todas" ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-300 bg-white text-zinc-600 hover:border-zinc-400"}`}>Todas {resumoOrigens.reduce((t, r) => t + r.total, 0)}</button>
          {resumoOrigens.map((r) => (
            <button key={r.chave} onClick={() => { setOrigemSel(origemSel === r.chave ? "todas" : r.chave); setPagina(0); }} className={`rounded-full border px-3 py-1.5 ${origemSel === r.chave ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-300 bg-white text-zinc-600 hover:border-zinc-400"}`}>
              {r.rotulo} <span className="ml-1 opacity-70">{r.total} · {r.pagantes} pagantes</span>
            </button>
          ))}
        </div>
      </section>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <div className="flex rounded-xl bg-zinc-100 p-1 text-sm font-semibold">
          {([["pagantes", "Pagantes"], ["ativas", "Ativas (teste e gratuitas)"], ["aguardando", "Aguardando pagamento"], ["inativas", "Inativas"], ["desenvolvimento", "Em desenvolvimento"]] as [Aba, string][]).map(([k, r]) => (
            <button key={k} onClick={() => { setAba(k); setFiltro("todas"); setPagina(0); }} className={`rounded-lg px-3.5 py-1.5 transition ${aba === k ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500 hover:text-zinc-800"}`}>
              {r} <span className="ml-1 text-xs text-zinc-400">{contagem[k]}</span>
            </button>
          ))}
        </div>
        {aba === "pagantes" && (
          <div className="flex gap-1.5 text-xs font-semibold">
            {([["todas", "Todas"], ["vencendo", "Vencendo em 7 dias"], ["atraso", "Em atraso"]] as [Filtro, string][]).map(([k, r]) => (
              <button key={k} onClick={() => { setFiltro(k); setPagina(0); }} className={`rounded-full border px-3 py-1.5 ${filtro === k ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-300 bg-white text-zinc-600 hover:border-zinc-400"}`}>{r}</button>
            ))}
          </div>
        )}
        <button onClick={() => { setSoOnline(!soOnline); setPagina(0); }} className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${soOnline ? "border-emerald-600 bg-emerald-600 text-white" : "border-zinc-300 bg-white text-zinc-600 hover:border-zinc-400"}`}>● Online agora ({lojas.filter((l) => visto(acessos[l.id], agora).online).length})</button>
        <input
          value={busca}
          onChange={(e) => { setBusca(e.target.value); setPagina(0); }}
          placeholder="Buscar por nome, endereço, e-mail ou WhatsApp"
          className="min-w-[220px] flex-1 rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm"
        />
      </div>
      {aba === "desenvolvimento" && (
        <section className={`${card} mt-4`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-zinc-600">Sites que você monta para clientes. O painel fica liberado sem pagar até você <b>entregar</b>; depois, o cliente paga a hospedagem no primeiro acesso.</p>
            <button onClick={() => setNovoForm(!novoForm)} className={btnPreto}>{novoForm ? "Cancelar" : "+ Novo site para cliente"}</button>
          </div>
          {novoForm && (
            <form onSubmit={criaSite} className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-semibold text-zinc-600">Nome da loja
                <input required value={novo.nome} onChange={(e) => setNovo({ ...novo, nome: e.target.value, slug: slugAuto(e.target.value, novo) })} className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2.5 text-sm font-normal" placeholder="Ex.: Mantos do Rio" />
              </label>
              <label className="text-sm font-semibold text-zinc-600">Endereço do catálogo
                <input required value={novo.slug} onChange={(e) => setNovo({ ...novo, slug: e.target.value })} className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2.5 text-sm font-normal" placeholder="mantos-do-rio" />
              </label>
              <label className="text-sm font-semibold text-zinc-600">E-mail do cliente (login dele)
                <input required type="email" value={novo.email} onChange={(e) => setNovo({ ...novo, email: e.target.value })} className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2.5 text-sm font-normal" placeholder="cliente@gmail.com" />
              </label>
              <label className="text-sm font-semibold text-zinc-600">WhatsApp do cliente (opcional)
                <input value={novo.whatsapp} onChange={(e) => setNovo({ ...novo, whatsapp: e.target.value })} className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2.5 text-sm font-normal" placeholder="(21) 99999-9999" />
              </label>
              <label className="text-sm font-semibold text-zinc-600 sm:col-span-2">Fornecedor
                <select value={novo.fornecedor} onChange={(e) => setNovo({ ...novo, fornecedor: e.target.value })} className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2.5 text-sm font-normal">
                  <option value="">Nenhum (o cliente importa sozinho)</option>
                  <option value="guigol">Guigol Sports (catálogo e estoque automáticos)</option>
                </select>
              </label>
              <div className="sm:col-span-2"><button disabled={ocupado} className={btnPreto}>{ocupado ? "Criando…" : "Criar site"}</button></div>
            </form>
          )}
        </section>
      )}
      {acesso && (
        <section className={`${card} mt-4 border-violet-300 bg-violet-50/60`}>
          <h2 className="font-bold">Acesso de {acesso.nome}</h2>
          <p className="mt-1 text-sm text-zinc-600">Guarde agora: a senha não fica visível depois (se perder, é só gerar outra).</p>
          <div className="mt-2 rounded-xl bg-white p-3 text-sm ring-1 ring-zinc-200">
            <div>Endereço de login: <b>catalogol.com/entrar</b></div>
            <div>E-mail: <b>{acesso.email}</b></div>
            <div>Senha provisória: <b className="font-mono">{acesso.senha}</b></div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button className={btn} onClick={() => navigator.clipboard?.writeText(mensagemAcesso(acesso.email, acesso.senha)).then(() => setMsg("Mensagem de acesso copiada!"))}>Copiar mensagem para o cliente</button>
            <button className={btn} onClick={() => setAcesso(null)}>Fechar</button>
          </div>
        </section>
      )}
      {msg && <p className="mt-2 text-sm text-zinc-500">{msg}</p>}

      <div className={`${card} mt-4 overflow-hidden !p-0`}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1080px] text-left text-sm">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-xs text-zinc-500">
              <tr>
                <th className="cursor-pointer px-4 py-3 font-semibold" onClick={() => ordena("nome")}>Loja{seta("nome")}</th>
                <th className="px-3 py-3 font-semibold">Contato</th>
                <th className="px-3 py-3 font-semibold">Origem</th>
                <th className="px-3 py-3 font-semibold">Último acesso</th>
                <th className="cursor-pointer px-3 py-3 font-semibold" onClick={() => ordena("plano")}>Plano e valor{seta("plano")}</th>
                <th className="cursor-pointer px-3 py-3 font-semibold" onClick={() => ordena("venc")}>Vencimento{seta("venc")}</th>
                <th className="cursor-pointer px-3 py-3 font-semibold" onClick={() => ordena("produtos")}>Produtos{seta("produtos")}</th>
                <th className="cursor-pointer px-3 py-3 font-semibold" onClick={() => ordena("criada")}>Criada em{seta("criada")}</th>
                <th className="px-4 py-3 text-right font-semibold">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {visiveis.map((l) => {
                const g = grupoDe(l);
                const pz = prazoLoja(l);
                const vencida = !!l.pago_ate && l.pago_ate < hoje();
                const zap = (l.whatsapp ?? "").replace(/\D/g, "");
                return (
                  <Fragment key={l.id}>
                    <tr className="align-top transition hover:bg-zinc-50/70">
                      <td className="px-4 py-3">
                        <div className="font-bold text-zinc-900">{l.nome} {l.conta_teste && <span className="ml-1 rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-zinc-500">teste</span>}</div>
                        <Link href={`/catalogo/${l.slug}`} target="_blank" className="text-xs font-semibold text-[#0A5CFF] hover:underline">/catalogo/{l.slug}</Link>
                      </td>
                      <td className="px-3 py-3">
                        <div className="break-all text-xs font-semibold text-zinc-700">{emails[l.id] ?? "—"}</div>
                        {zap ? <a href={`https://wa.me/55${zap.replace(/^55/, "")}`} target="_blank" className="text-xs text-zinc-500 hover:underline">{l.whatsapp}</a> : <span className="text-xs text-zinc-400">—</span>}
                      </td>
                      <td className="px-3 py-3">{(() => { const o = origemDe(l); return <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-bold ${COR_ORIGEM[o.tipo]}`}>{o.rotulo}</span>; })()}</td>
                      <td className="px-3 py-3 text-xs">
                        {(() => { const v = visto(acessos[l.id], agora); return <><div className={`flex items-center gap-1.5 font-semibold ${v.online ? "text-emerald-700" : "text-zinc-600"}`}><span className={`h-2 w-2 rounded-full ${v.online ? "bg-emerald-500" : "bg-zinc-300"}`} />{v.txt}</div>{acessos[l.id]?.ultimo_login && <div className="mt-0.5 text-zinc-400">login {dataBr(acessos[l.id].ultimo_login)}</div>}</>; })()}
                      </td>
                      <td className="px-3 py-3"><div className="capitalize">{l.plano}</div><div className={`text-xs font-semibold ${l.conta_teste ? "text-zinc-400" : valorDe(l) === 0 ? "text-violet-600" : "text-zinc-600"}`}>{rotuloValor(l)}</div></td>
                      <td className="px-3 py-3">
                        {g === "inativas" && <div className="mb-1"><Selo cor="vermelho">{motivoInativa(l)}</Selo></div>}
                        {g === "desenvolvimento" ? <Selo cor="azul">Em desenvolvimento</Selo> : pz ? <Selo cor={pz.cor}>{pz.txt}</Selo> : <Selo cor="verde">Ativa</Selo>}
                        {l.pago_ate && <div className="mt-1 text-xs text-zinc-500">até {dataBr(l.pago_ate)}</div>}
                      </td>
                      <td className="px-3 py-3 tabular-nums">{l.produtos?.[0]?.count ?? 0}</td>
                      <td className="px-3 py-3 text-xs text-zinc-600">{dataBr(l.criado_em)}<div className="text-zinc-400">{haDias(l.criado_em)}</div></td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          {g === "desenvolvimento" ? (
                            <>
                              <button disabled={ocupado} onClick={() => abrePainel(l)} className={btnPreto + " !px-3 !py-1.5 !text-xs"}>Abrir painel dele</button>
                              <button onClick={() => entrega(l)} className={btn + " !px-3 !py-1.5 !text-xs"}>Entregar ao cliente</button>
                              <button onClick={() => novaSenha(l)} className={btn + " !px-3 !py-1.5 !text-xs"}>Nova senha</button>
                              <button disabled={ocupado} onClick={() => ligaGuigol(l)} className={btn + " !px-3 !py-1.5 !text-xs"}>Ligar à Guigol</button>
                              <button onClick={() => copiaMensagem(l)} className={btn + " !px-3 !py-1.5 !text-xs"}>Copiar mensagem</button>
                            </>
                          ) : (
                            <>
                              <button disabled={ocupado} onClick={() => abrePainel(l)} className={btnPreto + " !px-3 !py-1.5 !text-xs"}>Abrir painel</button>
                              {l.fornecedor_id && (l.produtos?.[0]?.count ?? 0) === 0 && <button disabled={ocupado} onClick={() => ligaGuigol(l)} className={btn + " !px-3 !py-1.5 !text-xs"}>Puxar catálogo</button>}
                              <button onClick={() => renova(l)} className={btn + " !px-3 !py-1.5 !text-xs"}>Renovar {l.plano === "anual" ? "+12m" : "+1m"}</button>
                              <button onClick={() => atualiza(l.id, { ativa: !l.ativa })} className={btn + " !px-3 !py-1.5 !text-xs"}>{l.ativa ? "Desligar" : g === "aguardando" ? "Liberar" : "Religar"}</button>
                              <button onClick={() => novaSenha(l)} className={btn + " !px-3 !py-1.5 !text-xs"}>Nova senha</button>
                              {g === "aguardando" && <button onClick={() => copiaMensagem(l)} className={btn + " !px-3 !py-1.5 !text-xs"}>Copiar mensagem</button>}
                            </>
                          )}
                          <button onClick={() => setAberta(aberta === l.id ? null : l.id)} className={btn + " !px-3 !py-1.5 !text-xs"}>{aberta === l.id ? "Fechar" : "Editar"}</button>
                        </div>
                      </td>
                    </tr>
                    {aberta === l.id && (
                      <tr className="bg-zinc-50/80">
                        <td colSpan={9} className="px-4 py-4">
                          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
                            <label className="flex items-center gap-2 font-semibold text-zinc-600">
                              Plano
                              <select value={l.plano} onChange={(e) => atualiza(l.id, { plano: e.target.value as Loja["plano"] })} className="rounded-xl border border-zinc-300 bg-white px-3 py-2 font-semibold">
                                <option value="mensal">Mensal</option>
                                <option value="anual">Anual</option>
                              </select>
                            </label>
                            <label className="flex items-center gap-2 font-semibold text-zinc-600">
                              Pago até
                              <input type="date" defaultValue={l.pago_ate ?? ""} onBlur={(e) => e.target.value !== (l.pago_ate ?? "") && atualiza(l.id, { pago_ate: e.target.value || null })} className={`rounded-xl border bg-white px-3 py-2 ${vencida ? "!border-red-400" : "border-zinc-300"}`} />
                            </label>
                            <label className="flex items-center gap-2 font-semibold text-zinc-600">
                              Valor que paga (R$)
                              <input type="number" min={0} step="0.01" placeholder={String(valorDe({ ...l, valor_plano: null }))} defaultValue={l.valor_plano ?? ""} onBlur={(e) => { const v = e.target.value === "" ? null : Math.max(0, Number(e.target.value)); if (v !== l.valor_plano) atualiza(l.id, { valor_plano: v }); }} className="w-28 rounded-xl border border-zinc-300 bg-white px-3 py-2" />
                            </label>
                            <button onClick={() => atualiza(l.id, { valor_plano: 0 })} className={btn + " !px-3 !py-1.5 !text-xs"}>Gratuita (parceria)</button>
                            {l.valor_plano !== null && <button onClick={() => atualiza(l.id, { valor_plano: null })} className={btn + " !px-3 !py-1.5 !text-xs"}>Voltar ao preço padrão</button>}
                            <button disabled={ocupado} onClick={() => excluiLoja(l)} className="ml-auto rounded-xl border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 shadow-sm transition hover:bg-red-50 disabled:opacity-50">Excluir loja…</button>
                            <label className="flex items-center gap-2 font-semibold text-zinc-600">
                              <input type="checkbox" checked={l.conta_teste} onChange={(e) => atualiza(l.id, { conta_teste: e.target.checked })} className="h-4 w-4" />
                              Conta de teste (fora dos números)
                            </label>
                            <label className="flex items-center gap-2 font-semibold text-zinc-600">
                              Indique e Ganhe
                              <select value={l.indique_modo} onChange={(e) => atualiza(l.id, { indique_modo: e.target.value as Loja["indique_modo"] })} className="rounded-xl border border-zinc-300 bg-white px-3 py-2 font-semibold">
                                <option value="dias">Bônus R$ 100 a cada 5 lojas</option>
                                <option value="comissao">% das mensalidades</option>
                              </select>
                            </label>
                            {l.indique_modo === "comissao" && (
                              <label className="flex items-center gap-1 font-semibold text-zinc-600">
                                <input type="number" min={0} max={100} step="0.5" defaultValue={l.indique_pct} onBlur={(e) => Number(e.target.value) !== Number(l.indique_pct) && atualiza(l.id, { indique_pct: Number(e.target.value) || 0 })} className="w-20 rounded-xl border border-zinc-300 bg-white px-3 py-2" />
                                %
                              </label>
                            )}
                            {zap && (vencida || (l.pago_ate && diasEntre(l.pago_ate, hoje()) <= 5)) && (
                              <a target="_blank" href={`https://wa.me/55${zap.replace(/^55/, "")}?text=${encodeURIComponent(`Oi! Aqui é do Catalogol. A mensalidade da loja ${l.nome} ${vencida ? "venceu" : "está para vencer"} em ${dataBr(l.pago_ate)}. Para renovar é só pagar em Minha assinatura no painel (Pix ou cartão). Qualquer dúvida, estou por aqui!`)}`} className={btn}>Cobrar pelo WhatsApp</a>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
              {visiveis.length === 0 && <tr><td colSpan={9} className="px-4 py-10 text-center text-sm text-zinc-500">Nenhuma loja nesta lista.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-zinc-200 px-4 py-3 text-xs text-zinc-500">
          <span>{filtradas.length} {filtradas.length === 1 ? "loja" : "lojas"}</span>
          {paginas > 1 && (
            <span className="flex items-center gap-2">
              <button disabled={pagina === 0} onClick={() => setPagina(pagina - 1)} className={btn + " !px-3 !py-1 !text-xs"}>Anterior</button>
              Página {pagina + 1} de {paginas}
              <button disabled={pagina >= paginas - 1} onClick={() => setPagina(pagina + 1)} className={btn + " !px-3 !py-1 !text-xs"}>Próxima</button>
            </span>
          )}
        </div>
      </div>
    </>,
  );
}
