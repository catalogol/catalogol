"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import QRCode from "qrcode";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { brl } from "@/lib/format";
import { btn, btnPreto, campo, card, Selo } from "../painel/ui";

type LojaP = { id: string; nome: string; slug?: string; status: "ativa" | "aguardando" | "inativa" | "desenvolvimento"; criado_em: string; via?: "designer" | "indicacao" | "sincronizado"; entregue_em?: string | null; em_dev?: boolean; email?: string | null; pedidos?: number; faturamento?: number; ultimo_pedido?: string | null };
type Resumo = { nome: string; slug: string; pct: number; modo: string; cpf_ok: boolean; codigo: string | null; tipo: "fornecedor" | "webdesigner" | "lojista"; lojas: LojaP[] };
type Entrega = { nome: string; email: string; senha: string; entregue: boolean };
type Saldo = { disponivel: number; a_liberar: number; em_analise: number; sacado: number; minimo: number; pix: string | null };
type Comissao = { loja: string; valor: number; pct: number; criado_em: string; liberado_em: string; sacada: boolean };
type Saque = { id: string; valor: number; status: "pendente" | "pago"; criado_em: string; pago_em: string | null };
const dia = (iso: string) => new Date(iso).toLocaleDateString("pt-BR");

export default function Parceiro() {
  const router = useRouter();
  const db = supabaseBrowser();
  const [estado, setEstado] = useState<"carregando" | "nao" | "ok">("carregando");
  const [r, setR] = useState<Resumo | null>(null);
  const [saldo, setSaldo] = useState<Saldo | null>(null);
  const [comissoes, setComissoes] = useState<Comissao[]>([]);
  const [saques, setSaques] = useState<Saque[]>([]);
  const [aba, setAba] = useState<"lojas" | "dev" | "dinheiro" | "divulgar">("lojas");
  const [novaLoja, setNovaLoja] = useState({ nome: "", slug: "", email: "", whatsapp: "" });
  const [entrega, setEntrega] = useState<Entrega | null>(null);
  const [ocupado, setOcupado] = useState("");
  const [pix, setPix] = useState("");
  const [cpf, setCpf] = useState("");
  const [msg, setMsg] = useState("");
  const [qr, setQr] = useState("");
  const [copiado, setCopiado] = useState("");
  const [origem, setOrigem] = useState("");

  const carrega = useCallback(async () => {
    const { data: s } = await db.auth.getSession();
    if (!s.session) return router.replace("/entrar");
    setOrigem(window.location.origin);
    const { data } = await db.rpc("parceiro_resumo");
    if (!data) return setEstado("nao");
    const res = data as Resumo;
    setR(res);
    const { data: sd } = await db.rpc("meu_saldo");
    const s0 = (sd as Saldo[] | null)?.[0] ?? null;
    setSaldo(s0);
    if (s0?.pix) setPix((p) => p || s0.pix!);
    const { data: c } = await db.rpc("minhas_comissoes");
    setComissoes((c as Comissao[]) ?? []);
    const { data: l } = await db.from("lojas").select("id").eq("dono_id", s.session.user.id).maybeSingle();
    if (l) {
      const { data: sq } = await db.from("saques").select("id,valor,status,criado_em,pago_em").eq("loja_id", (l as { id: string }).id).order("criado_em", { ascending: false }).limit(20);
      setSaques((sq as Saque[]) ?? []);
    }
    setEstado("ok");
  }, [db, router]);
  useEffect(() => { carrega(); }, [carrega]);

  const linkRef = r ? `${origem}/entrar?modo=criar&ref=${r.slug}` : "";
  const linkSync = r?.codigo ? `${origem}/entrar?modo=criar&f=${r.codigo}` : null;
  const link = linkSync ?? linkRef;
  useEffect(() => { if (link && r?.cpf_ok) QRCode.toDataURL(link, { width: 360, margin: 1 }).then(setQr).catch(() => {}); }, [link, r?.cpf_ok]);

  async function copia(texto: string, id: string) {
    try { await navigator.clipboard.writeText(texto); setCopiado(id); setTimeout(() => setCopiado(""), 2000); } catch { setMsg(texto); }
  }
  async function confirmaCpf(e: React.FormEvent) {
    e.preventDefault();
    const { data: s } = await db.auth.getSession();
    const x = await fetch("/api/conta/cpf", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${s.session!.access_token}` }, body: JSON.stringify({ cpf }) });
    const d = await x.json().catch(() => ({}));
    if (!x.ok) return setMsg(d.erro ?? "Não consegui confirmar o CPF.");
    setMsg(""); carrega();
  }
  async function sacar(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await db.rpc("solicitar_saque", { p_chave: pix });
    if (error) return setMsg(error.message);
    setMsg("Saque solicitado! O Pix é enviado em até 2 dias úteis.");
    carrega();
  }
  async function api(corpo: Record<string, unknown>) {
    const { data: s } = await db.auth.getSession();
    const x = await fetch("/api/parceiro/designer", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${s.session!.access_token}` }, body: JSON.stringify(corpo) });
    const d = await x.json().catch(() => ({}));
    if (!x.ok) throw new Error(d.erro ?? "Algo deu errado.");
    return d;
  }
  async function criaLoja(e: React.FormEvent) {
    e.preventDefault();
    setOcupado("criar"); setMsg("");
    try {
      const d = await api({ acao: "criar", ...novaLoja });
      setEntrega({ nome: novaLoja.nome, email: d.email, senha: d.senha, entregue: false });
      setNovaLoja({ nome: "", slug: "", email: "", whatsapp: "" });
      carrega();
    } catch (er) { setMsg(er instanceof Error ? er.message : "Falha ao criar a loja."); }
    setOcupado("");
  }
  // Abre o painel da loja do cliente. A sessão do designer fica guardada para o botão "Voltar".
  async function abrePainel(l: LojaP) {
    setOcupado(l.id); setMsg("");
    try {
      const { data: sessao } = await db.auth.getSession();
      const d = await api({ acao: "entrar", loja_id: l.id });
      localStorage.setItem("catalogol:admin-sessao", JSON.stringify({ access_token: sessao.session?.access_token, refresh_token: sessao.session?.refresh_token, voltar: "/parceiro" }));
      const { error } = await db.auth.verifyOtp({ type: "magiclink", token_hash: d.token_hash });
      if (error) { localStorage.removeItem("catalogol:admin-sessao"); throw new Error("Não consegui entrar no painel da loja."); }
      window.location.assign("/painel");
    } catch (er) { setMsg(er instanceof Error ? er.message : "Falha ao entrar."); setOcupado(""); }
  }
  async function entregaLoja(l: LojaP) {
    if (!confirm(`Entregar "${l.nome}" ao cliente?\n\nO cliente recebe o acesso (e-mail + senha nova) e você deixa de entrar no painel dessa loja. Ele precisa assinar para a loja ficar no ar, e a sua comissão começa quando ele assinar.`)) return;
    setOcupado(l.id); setMsg("");
    try {
      const d = await api({ acao: "entregar", loja_id: l.id });
      setEntrega({ nome: l.nome, email: d.email, senha: d.senha, entregue: true });
      carrega();
    } catch (er) { setMsg(er instanceof Error ? er.message : "Falha ao entregar."); }
    setOcupado("");
  }
  const msgCliente = (e: Entrega) => `Sua loja ${e.nome} está pronta! 🎉\n\nLink para entrar: ${origem}/entrar\nE-mail: ${e.email}\nSenha: ${e.senha}\n\nNo primeiro acesso você escolhe uma senha nova${e.entregue ? " e ativa a assinatura para a loja entrar no ar." : "."}`;
  async function sair() { await db.auth.signOut(); router.replace("/entrar"); }

  if (estado === "carregando") return <div className="p-10 text-center text-sm text-zinc-500">Carregando…</div>;
  if (estado === "nao") return (
    <div className="mx-auto max-w-md p-10 text-center">
      <h1 className="text-xl font-extrabold">Esta conta não é de parceiro</h1>
      <p className="mt-2 text-sm text-zinc-500">Se você é fornecedor ou parceiro do Catalogol, fale com a gente para liberar o seu acesso.</p>
      <Link href="/painel" className={`${btnPreto} mt-5 inline-block`}>Ir para o painel da loja</Link>
    </div>
  );
  if (!r) return null;

  const ativas = r.lojas.filter((l) => l.status === "ativa").length;
  const mensal = ativas * 47 * (r.pct / 100);
  const completo = r.tipo !== "lojista";
  const pedidosTot = r.lojas.reduce((t, l) => t + (l.pedidos ?? 0), 0);
  const fatTot = r.lojas.reduce((t, l) => t + Number(l.faturamento ?? 0), 0);
  const emDev = r.lojas.filter((l) => l.em_dev);
  const kpis = completo
    ? [["Lojas", r.lojas.length], ["Ativas", ativas], ["Pedidos das lojas", pedidosTot], ["Faturamento das lojas", brl(fatTot)], ["Disponível p/ saque", brl(saldo?.disponivel ?? 0)], ["Comissão estimada/mês", brl(mensal)]]
    : [["Lojas trazidas", r.lojas.length], ["Ativas", ativas], ["Disponível p/ saque", brl(saldo?.disponivel ?? 0)], ["Estimativa por mês", brl(mensal)]];
  const abas: readonly (readonly ["lojas" | "dev" | "dinheiro" | "divulgar", string])[] = r.tipo === "webdesigner"
    ? [["lojas", "Minhas lojas"], ["dev", `Em desenvolvimento${emDev.length ? ` (${emDev.length})` : ""}`], ["dinheiro", "Dinheiro"], ["divulgar", "Links"]]
    : r.tipo === "fornecedor" ? [["lojas", "Lojas e métricas"], ["divulgar", "Links de divulgação"], ["dinheiro", "Dinheiro"]]
    : [["lojas", "Lojas trazidas"], ["dinheiro", "Dinheiro"], ["divulgar", "Link e materiais"]];
  const mensagens = [
    ["Mensagem curta", `Quer ter sua loja online de camisas de time, com pagamento por Pix e cartão? Crie sua loja no Catalogol por aqui: ${link}`],
    ["Para lojista que já vende", `Fala! Se você já vende camisa de time, dá pra ter um site profissional em minutos, sem pagar mensalidade de plataforma cara. ${r.tipo === "fornecedor" ? "Os produtos já vêm cadastrados e atualizados automaticamente. " : ""}Cria a sua pelo meu link: ${link}`],
  ];

  return (
    <div className="min-h-screen bg-zinc-50">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3">
          <div><div className="text-xs font-semibold uppercase tracking-wide text-zinc-400">Painel do parceiro{r.tipo === "fornecedor" ? " · Fornecedor" : r.tipo === "webdesigner" ? " · Web designer" : ""}</div><div className="text-lg font-extrabold">{r.nome}</div></div>
          <div className="flex gap-2">{r.tipo === "lojista" && <Link href="/painel" className={btn}>Minha loja</Link>}<button onClick={sair} className={btn}>Sair</button></div>
        </div>
      </header>
      <main className="mx-auto max-w-4xl space-y-5 p-4">
        <div className="p-btn-primario rounded-2xl p-5">
          <p className="text-lg font-extrabold">Você ganha {Number(r.pct).toLocaleString("pt-BR")}% de cada mensalidade das lojas que {r.tipo === "webdesigner" ? "montar e entregar (ou indicar)" : "trouxer"}</p>
          <p className="mt-1 text-sm opacity-90">Todo mês, enquanto a loja continuar assinante. Saque por Pix a partir de {brl(saldo?.minimo ?? 100)}, 7 dias depois do pagamento dela.</p>
        </div>

        <div className={`grid grid-cols-2 gap-3 text-center ${completo ? "sm:grid-cols-3 lg:grid-cols-6" : "sm:grid-cols-4"}`}>
          {kpis.map(([k, v]) => (
            <div key={k} className={card}><div className={`${completo ? "text-xl" : "text-2xl"} font-extrabold`}>{v}</div><div className="text-xs text-zinc-500">{k}</div></div>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          {abas.map(([k, t]) => (
            <button key={k} onClick={() => setAba(k)} className={aba === k ? btnPreto : btn}>{t}</button>
          ))}
        </div>

        {aba === "lojas" && (
          <section className={`${card} text-sm`}>
            {r.lojas.length === 0 ? <p className="text-zinc-500">Nenhuma loja ainda. Divulgue o seu link na aba de links{r.tipo === "webdesigner" ? " ou monte a primeira loja em “Em desenvolvimento”" : ""}.</p> : (
              <ul className="divide-y divide-zinc-100">
                {r.lojas.map((l, i) => (
                  <li key={i} className="flex items-center justify-between gap-3 py-2.5">
                    <span className="min-w-0">
                      <b>{l.nome}</b> <span className="text-zinc-500">· criada em {dia(l.criado_em)}{l.entregue_em ? ` · entregue em ${dia(l.entregue_em)}` : ""}</span>
                      {completo && <span className="mt-0.5 block text-xs text-zinc-600">{l.pedidos ?? 0} {(l.pedidos ?? 0) === 1 ? "pedido" : "pedidos"} · <b>{brl(Number(l.faturamento ?? 0))}</b> em vendas{l.ultimo_pedido ? ` · último pedido em ${dia(l.ultimo_pedido)}` : ""}</span>}
                      {l.slug && (
                        <span className="mt-0.5 flex items-center gap-2">
                          <a href={`https://${l.slug}.catalogol.com`} target="_blank" rel="noopener noreferrer" className="truncate text-[#0A5CFF] hover:underline">{l.slug}.catalogol.com</a>
                          <button onClick={() => copia(`https://${l.slug}.catalogol.com`, `loja-${i}`)} className="shrink-0 text-xs text-zinc-500 hover:text-zinc-800">{copiado === `loja-${i}` ? "Copiado ✓" : "Copiar"}</button>
                        </span>
                      )}
                    </span>
                    <span className="flex shrink-0 flex-wrap items-center justify-end gap-2">
                      {l.status === "ativa" ? <Selo cor="verde">Ativa</Selo> : l.status === "desenvolvimento" ? <Selo cor="azul">Em desenvolvimento</Selo> : l.status === "aguardando" ? <Selo cor="amarelo">Aguardando pagamento</Selo> : <Selo cor="cinza">Inativa</Selo>}
                      {l.slug && <a href={`https://${l.slug}.catalogol.com`} target="_blank" rel="noopener noreferrer" className={btn}>Ver loja</a>}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {aba === "dev" && r.tipo === "webdesigner" && (
          <section className="space-y-4">
            {entrega && (
              <div className={`${card} space-y-3 border-emerald-200 bg-emerald-50 text-sm`}>
                <h2 className="font-extrabold text-emerald-900">{entrega.entregue ? `${entrega.nome} entregue!` : `Loja ${entrega.nome} criada!`}</h2>
                <p className="whitespace-pre-wrap rounded-xl bg-white p-3 font-mono text-xs text-zinc-700">{msgCliente(entrega)}</p>
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => copia(msgCliente(entrega), "entrega")} className={btnPreto}>{copiado === "entrega" ? "Copiado ✓" : "Copiar mensagem"}</button>
                  <a className={btn} target="_blank" rel="noopener noreferrer" href={`https://wa.me/?text=${encodeURIComponent(msgCliente(entrega))}`}>Enviar no WhatsApp</a>
                  <button onClick={() => setEntrega(null)} className={btn}>Fechar</button>
                </div>
                <p className="text-xs text-emerald-800">{entrega.entregue ? "A senha só aparece agora. Depois da entrega você não entra mais no painel dessa loja." : "Guarde a senha só se for entregar já. Na hora da entrega o sistema gera uma senha nova para o cliente."}</p>
              </div>
            )}
            <form onSubmit={criaLoja} className={`${card} space-y-3 text-sm`}>
              <h2 className="font-semibold">Nova loja para um cliente</h2>
              <p className="text-zinc-500">Você monta a loja pelo painel dela. Quando terminar, é só entregar: o cliente recebe o acesso e assina para a loja entrar no ar.</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <input required className={campo} placeholder="Nome da loja" value={novaLoja.nome} onChange={(e) => setNovaLoja({ ...novaLoja, nome: e.target.value })} />
                <input className={campo} placeholder="Endereço (opcional, ex.: minha-loja)" value={novaLoja.slug} onChange={(e) => setNovaLoja({ ...novaLoja, slug: e.target.value })} />
                <input required type="email" className={campo} placeholder="E-mail do cliente" value={novaLoja.email} onChange={(e) => setNovaLoja({ ...novaLoja, email: e.target.value })} />
                <input className={campo} placeholder="WhatsApp do cliente (opcional)" value={novaLoja.whatsapp} onChange={(e) => setNovaLoja({ ...novaLoja, whatsapp: e.target.value })} />
              </div>
              <button disabled={ocupado === "criar"} className={btnPreto}>{ocupado === "criar" ? "Criando…" : "Criar loja"}</button>
            </form>
            <div className={`${card} text-sm`}>
              <h2 className="mb-2 font-semibold">Lojas em desenvolvimento</h2>
              {emDev.length === 0 ? <p className="text-zinc-500">Nenhuma loja em desenvolvimento agora.</p> : (
                <ul className="divide-y divide-zinc-100">
                  {emDev.map((l) => (
                    <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <span className="min-w-0"><b>{l.nome}</b> <span className="text-zinc-500">· criada em {dia(l.criado_em)}</span>
                        <span className="block truncate text-xs text-zinc-500">{l.email} · <a href={`https://${l.slug}.catalogol.com`} target="_blank" rel="noopener noreferrer" className="text-[#0A5CFF] hover:underline">{l.slug}.catalogol.com</a></span></span>
                      <span className="flex flex-wrap gap-2">
                        <button className={btnPreto} disabled={ocupado === l.id} onClick={() => abrePainel(l)}>{ocupado === l.id ? "Abrindo…" : "Abrir painel da loja"}</button>
                        <button className={btn} disabled={ocupado === l.id} onClick={() => entregaLoja(l)}>Entregar ao cliente</button>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        )}

        {aba === "dinheiro" && saldo && (
          <section className={`${card} space-y-4 text-sm`}>
            <div className="grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
              <div className="rounded-xl bg-emerald-50 p-3"><div className="text-xl font-extrabold text-emerald-700">{brl(saldo.disponivel)}</div><div className="text-xs text-zinc-500">Disponível</div></div>
              <div className="rounded-xl bg-zinc-50 p-3"><div className="text-xl font-extrabold">{brl(saldo.a_liberar)}</div><div className="text-xs text-zinc-500">A liberar</div></div>
              <div className="rounded-xl bg-zinc-50 p-3"><div className="text-xl font-extrabold">{brl(saldo.em_analise)}</div><div className="text-xs text-zinc-500">Saque em andamento</div></div>
              <div className="rounded-xl bg-zinc-50 p-3"><div className="text-xl font-extrabold">{brl(saldo.sacado)}</div><div className="text-xs text-zinc-500">Já recebido</div></div>
            </div>
            <form onSubmit={sacar} className="space-y-2">
              <label className="block text-xs font-semibold text-zinc-600">Sua chave Pix para receber</label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input className={campo} placeholder="CPF, CNPJ, e-mail, telefone ou chave aleatória" value={pix} onChange={(e) => setPix(e.target.value)} />
                <button className={btnPreto} disabled={saldo.disponivel < saldo.minimo}>Sacar {brl(saldo.disponivel)}</button>
              </div>
              <p className="text-xs text-zinc-500">Saque mínimo de {brl(saldo.minimo)}.</p>
            </form>
            {comissoes.length > 0 && (
              <div><h3 className="mb-1 font-semibold">Comissões</h3>
                <ul className="divide-y divide-zinc-100">{comissoes.map((c, i) => (
                  <li key={i} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span><b>{c.loja}</b> <span className="text-zinc-500">· {dia(c.criado_em)} · {Number(c.pct).toLocaleString("pt-BR")}%</span></span>
                    <span className="flex items-center gap-2 font-semibold">{brl(c.valor)} {c.sacada ? <Selo cor="cinza">Sacada</Selo> : new Date(c.liberado_em) > new Date() ? <Selo cor="amarelo">Libera em {dia(c.liberado_em)}</Selo> : <Selo cor="verde">Disponível</Selo>}</span>
                  </li>))}</ul></div>
            )}
            {saques.length > 0 && (
              <div><h3 className="mb-1 font-semibold">Seus saques</h3>
                <ul className="divide-y divide-zinc-100">{saques.map((q) => (
                  <li key={q.id} className="flex items-center justify-between gap-2 py-2"><span>{dia(q.criado_em)}</span>
                    <span className="flex items-center gap-2 font-semibold">{brl(q.valor)} {q.status === "pago" ? <Selo cor="verde">Pago{q.pago_em ? ` em ${dia(q.pago_em)}` : ""}</Selo> : <Selo cor="amarelo">Em análise</Selo>}</span></li>))}</ul></div>
            )}
          </section>
        )}

        {aba === "divulgar" && (
          <section className="space-y-4">
            {!r.cpf_ok ? (
              <form onSubmit={confirmaCpf} className={`${card} space-y-3 text-sm`}>
                <h2 className="font-semibold">Confirme seu CPF para liberar o seu link</h2>
                <p className="text-zinc-500">Garante uma conta por CPF. Não guardamos o número, só uma assinatura dele.</p>
                <div className="flex gap-2"><input className={campo} inputMode="numeric" maxLength={14} placeholder="CPF (só números)" value={cpf} onChange={(e) => setCpf(e.target.value)} /><button className={btnPreto}>Confirmar</button></div>
              </form>
            ) : (
              <>
                <div className={`${card} space-y-3 text-sm`}>
                  <h2 className="font-semibold">{linkSync ? "Link com catálogo sincronizado" : "Seu link de divulgação"}</h2>
                  {linkSync && <p className="text-zinc-500">A loja já nasce com os seus produtos cadastrados e atualizados automaticamente (preço e estoque). Use com quem vai vender o seu catálogo.</p>}
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input readOnly className={`${campo} bg-zinc-50`} value={link} onFocus={(e) => e.currentTarget.select()} />
                    <button onClick={() => copia(link, "link")} className={btnPreto}>{copiado === "link" ? "Copiado ✓" : "Copiar link"}</button>
                  </div>
                  {qr && (<div className="flex items-center gap-4">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={qr} alt="QR Code do seu link" width={140} height={140} className="rounded-lg border border-zinc-200" />
                    <a href={qr} download="qrcode-parceiro.png" className={btn}>Baixar QR Code</a>
                  </div>)}
                </div>
                {linkSync && (
                  <div className={`${card} space-y-3 text-sm`}>
                    <h2 className="font-semibold">Link sem catálogo sincronizado</h2>
                    <p className="text-zinc-500">A loja começa vazia e o lojista importa de qualquer fornecedor. Use com quem trabalha com outros fornecedores ou quer montar o próprio catálogo.</p>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input readOnly className={`${campo} bg-zinc-50`} value={linkRef} onFocus={(e) => e.currentTarget.select()} />
                      <button onClick={() => copia(linkRef, "linkref")} className={btnPreto}>{copiado === "linkref" ? "Copiado ✓" : "Copiar link"}</button>
                    </div>
                  </div>
                )}
                {mensagens.map(([t, m]) => (
                  <div key={t} className={`${card} space-y-2 text-sm`}>
                    <h3 className="font-semibold">{t}</h3>
                    <p className="whitespace-pre-wrap rounded-xl bg-zinc-50 p-3 text-zinc-700">{m}</p>
                    <div className="flex gap-2">
                      <button onClick={() => copia(m, t)} className={btnPreto}>{copiado === t ? "Copiado ✓" : "Copiar"}</button>
                      <a className={btn} target="_blank" rel="noopener noreferrer" href={`https://wa.me/?text=${encodeURIComponent(m)}`}>Enviar no WhatsApp</a>
                    </div>
                  </div>
                ))}
              </>
            )}
          </section>
        )}
        {msg && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">{msg}</p>}
      </main>
    </div>
  );
}
