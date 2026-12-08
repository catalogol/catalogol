"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { AvisoProvider, useMsg } from "../painel/Aviso";
import { btn, btnPreto, card, Selo } from "../painel/ui";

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
};

type SaqueAdm = { id: string; valor: number; chave_pix: string; status: "pendente" | "pago"; criado_em: string; pago_em: string | null; lojas: { nome: string; slug: string } | null };

type Parceiro = { tipo: "fornecedor" | "indicacao"; id: string; nome: string; codigo: string; total: number; ativas: number; aguardando: number; inativas: number };
type Aba = "ativas" | "aguardando" | "inativas";
const hoje = () => new Date().toISOString().slice(0, 10);
const grupoDe = (l: Loja): Aba => (l.ativa ? "ativas" : l.pago_ate ? "inativas" : "aguardando");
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
  const [aba, setAba] = useState<Aba>("ativas");
  const [saques, setSaques] = useState<SaqueAdm[]>([]);
  const [parceiros, setParceiros] = useState<Parceiro[]>([]);
  const [emails, setEmails] = useState<Record<string, string>>({});
  const [msg, setMsg] = useMsg();

  const carrega = useCallback(async () => {
    const { data: sessao } = await db.auth.getSession();
    if (!sessao.session) return router.replace("/entrar");
    const { data: admin } = await db.rpc("eh_admin");
    if (!admin) return setEstado("negado");
    const { data, error } = await db
      .from("lojas")
      .select("id,slug,nome,whatsapp,ativa,plano,pago_ate,criado_em,indique_modo,indique_pct,produtos!loja_id(count)")
      .order("criado_em", { ascending: false });
    if (error) setMsg(error.message);
    setLojas((data as unknown as Loja[]) ?? []);
    const { data: sq } = await db.from("saques").select("id,valor,chave_pix,status,criado_em,pago_em,lojas(nome,slug)").order("criado_em", { ascending: false }).limit(50);
    setSaques((sq as unknown as SaqueAdm[]) ?? []);
    const { data: em } = await db.rpc("admin_emails");
    setEmails(Object.fromEntries(((em as { loja_id: string; email: string }[] | null) ?? []).map((x) => [x.loja_id, x.email])));
    const { data: pa } = await db.rpc("admin_parceiros");
    setParceiros((pa as Parceiro[] | null) ?? []);
    setEstado("ok");
  }, [db, router]);

  useEffect(() => {
    carrega();
  }, [carrega]);

  async function pagaSaque(id: string) {
    const { error } = await db.from("saques").update({ status: "pago", pago_em: new Date().toISOString() }).eq("id", id);
    setMsg(error ? error.message : "Saque marcado como pago.");
    carrega();
  }

  async function atualiza(id: string, campos: Partial<Pick<Loja, "ativa" | "plano" | "pago_ate" | "indique_modo" | "indique_pct">>) {
    const { error } = await db.from("lojas").update(campos).eq("id", id);
    setMsg(error ? error.message : "Salvo.");
    carrega();
  }

  // Renova o plano a partir da data de vencimento (ou de hoje, se já venceu).
  function renova(l: Loja) {
    const base = l.pago_ate && l.pago_ate > hoje() ? new Date(l.pago_ate) : new Date();
    base.setMonth(base.getMonth() + (l.plano === "anual" ? 12 : 1));
    atualiza(l.id, { pago_ate: base.toISOString().slice(0, 10), ativa: true });
  }

  const buscadas = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return q ? lojas.filter((l) => l.nome.toLowerCase().includes(q) || l.slug.includes(q) || (emails[l.id] ?? "").toLowerCase().includes(q) || (!/[a-z@]/.test(q) && (l.whatsapp ?? "").includes(q.replace(/\D/g, "") || "\u0000"))) : lojas;
  }, [lojas, busca, emails]);

  const contagem = useMemo(() => {
    const c = { ativas: 0, aguardando: 0, inativas: 0 };
    for (const l of buscadas) c[grupoDe(l)]++;
    return c;
  }, [buscadas]);

  const filtradas = useMemo(() => buscadas.filter((l) => grupoDe(l) === aba), [buscadas, aba]);

  const vencidas = useMemo(() => lojas.filter((l) => l.ativa && l.pago_ate && l.pago_ate < hoje()).length, [lojas]);

  const casca = (children: React.ReactNode) => (
    <div className="painel">
      <header className="sticky top-0 z-30 border-b border-zinc-200/70 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center gap-3 px-4 py-3 sm:px-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo/cubo.svg" alt="" className="h-8 w-auto" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo/wordmark-claro.png" alt="Catalogol" className="h-[18px] w-auto" />
          <span className="rounded-full bg-zinc-900 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">Admin</span>
          <nav className="ml-auto flex gap-2 text-sm font-semibold">
            <Link href="/admin/suporte" className={btn}>Suporte</Link>
            <Link href="/admin/escudos" className={btn}>Escudos</Link>
            <Link href="/painel" className={btn}>Meu painel</Link>
          </nav>
        </div>
      </header>
      <main className="p-entra mx-auto max-w-4xl p-4 sm:p-8">{children}</main>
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
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold tracking-tight">Lojas da plataforma</h1>
        <p className="mt-1 text-sm text-zinc-500">Planos, vencimentos e status de cada cliente.</p>
      </div>

      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        {([
          ["ativas", "Ativas"],
          ["aguardando", "Aguardando pagamento"],
          ["inativas", "Inativas"],
        ] as [Aba, string][]).map(([k, rotulo]) => (
          <button key={k} onClick={() => setAba(k)} className={`${card} !p-4 text-left transition ${aba === k ? "ring-2 ring-[#0A5CFF]" : "opacity-80 hover:opacity-100"}`}>
            <div className="text-xs font-semibold text-zinc-500">{rotulo}</div>
            <div className="mt-1 text-2xl font-extrabold">{contagem[k]}</div>
            {k === "ativas" && vencidas > 0 && <div className="mt-0.5 text-xs font-semibold text-red-600">{vencidas} com pagamento vencido</div>}
          </button>
        ))}
      </div>

      {parceiros.length > 0 && (
        <section className={`${card} mt-5`}>
          <h2 className="font-bold">Lojas por parceiro (link de divulgação)</h2>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-zinc-500">
                <tr><th className="py-1 pr-3 font-semibold">Parceiro</th><th className="px-2 font-semibold">Ativas</th><th className="px-2 font-semibold">Aguardando</th><th className="px-2 font-semibold">Inativas</th><th className="px-2 font-semibold">Total</th></tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {parceiros.map((p) => (
                  <tr key={p.tipo + p.id}>
                    <td className="py-2 pr-3"><b>{p.nome}</b> <span className="text-xs text-zinc-500">{p.tipo === "fornecedor" ? `fornecedor · /f/${p.codigo}` : "indicação de lojista"}</span></td>
                    <td className="px-2 font-extrabold text-emerald-700">{p.ativas}</td>
                    <td className="px-2">{p.aguardando}</td>
                    <td className="px-2">{p.inativas}</td>
                    <td className="px-2 text-zinc-500">{p.total}</td>
                  </tr>
                ))}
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

      <input
        value={busca}
        onChange={(e) => setBusca(e.target.value)}
        placeholder="Buscar por nome, endereço, e-mail ou WhatsApp"
        className="mt-5 w-full rounded-xl border border-zinc-300 bg-white px-4 py-3 text-sm"
      />
      {msg && <p className="mt-2 text-sm text-zinc-500">{msg}</p>}

      <ul className="mt-4 space-y-3">
        {filtradas.map((l) => {
          const vencida = !!l.pago_ate && l.pago_ate < hoje();
          return (
            <li key={l.id} className={card}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-bold">{l.nome}</div>
                  <Link href={`/catalogo/${l.slug}`} target="_blank" className="text-sm font-semibold text-[#0A5CFF] hover:underline">
                    /catalogo/{l.slug}
                  </Link>
                  <div className="mt-0.5 break-all text-xs font-semibold text-zinc-700">{emails[l.id] ?? "—"}</div>
                  <div className="mt-0.5 text-xs text-zinc-500">
                    {l.produtos?.[0]?.count ?? 0} produtos · WhatsApp {l.whatsapp || "—"} · criada em {dataBr(l.criado_em)} ({haDias(l.criado_em)})
                  </div>
                </div>
                <div className="flex gap-1.5">
                  {(() => { const pz = prazoLoja(l); return pz ? <Selo cor={pz.cor}>{pz.txt}</Selo> : null; })()}
                  {grupoDe(l) === "ativas" && <Selo cor="verde">Ativa</Selo>}
                  {grupoDe(l) === "aguardando" && <Selo cor="amarelo">Aguardando pagamento</Selo>}
                  {grupoDe(l) === "inativas" && <Selo cor="vermelho">{motivoInativa(l)}</Selo>}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-4 text-sm">
                <select value={l.plano} onChange={(e) => atualiza(l.id, { plano: e.target.value as Loja["plano"] })} className="rounded-xl border border-zinc-300 bg-white px-3 py-2 font-semibold">
                  <option value="mensal">Mensal</option>
                  <option value="anual">Anual</option>
                </select>
                <label className="flex items-center gap-2 font-semibold text-zinc-600">
                  Pago até
                  <input
                    type="date"
                    defaultValue={l.pago_ate ?? ""}
                    onBlur={(e) => e.target.value !== (l.pago_ate ?? "") && atualiza(l.id, { pago_ate: e.target.value || null })}
                    className={`rounded-xl border bg-white px-3 py-2 ${vencida ? "!border-red-400" : "border-zinc-300"}`}
                  />
                </label>
                <button onClick={() => renova(l)} className={btnPreto}>
                  Renovar {l.plano === "anual" ? "+12 meses" : "+1 mês"}
                </button>
                <button onClick={() => atualiza(l.id, { ativa: !l.ativa })} className={btn}>
                  {l.ativa ? "Desligar" : grupoDe(l) === "aguardando" ? "Liberar sem pagamento" : "Religar"}
                </button>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-3 text-sm">
                <span className="font-semibold text-zinc-600">Indique e Ganhe:</span>
                <select value={l.indique_modo} onChange={(e) => atualiza(l.id, { indique_modo: e.target.value as Loja["indique_modo"] })} className="rounded-xl border border-zinc-300 bg-white px-3 py-2 font-semibold">
                  <option value="dias">30 dias grátis</option>
                  <option value="comissao">% das mensalidades</option>
                </select>
                {l.indique_modo === "comissao" && (
                  <label className="flex items-center gap-1 font-semibold text-zinc-600">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="0.5"
                      defaultValue={l.indique_pct}
                      onBlur={(e) => Number(e.target.value) !== Number(l.indique_pct) && atualiza(l.id, { indique_pct: Number(e.target.value) || 0 })}
                      className="w-20 rounded-xl border border-zinc-300 bg-white px-3 py-2"
                    />
                    %
                  </label>
                )}
              </div>
            </li>
          );
        })}
        {filtradas.length === 0 && <li className="rounded-2xl bg-white p-6 text-center text-sm text-zinc-500">Nenhuma loja nesta lista.</li>}
      </ul>
    </>,
  );
}
