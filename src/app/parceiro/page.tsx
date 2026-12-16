"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import QRCode from "qrcode";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { brl } from "@/lib/format";
import { btn, btnPreto, campo, card, Selo } from "../painel/ui";

type Resumo = { nome: string; slug: string; pct: number; modo: string; cpf_ok: boolean; codigo: string | null; tipo: "fornecedor" | "lojista"; lojas: { nome: string; slug?: string; status: "ativa" | "aguardando" | "inativa"; criado_em: string }[] };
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
  const [aba, setAba] = useState<"lojas" | "dinheiro" | "divulgar">("lojas");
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

  const link = r ? (r.codigo ? `${origem}/entrar?modo=criar&f=${r.codigo}&ref=${r.slug}` : `${origem}/entrar?modo=criar&ref=${r.slug}`) : "";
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
  const mensagens = [
    ["Mensagem curta", `Quer ter sua loja online de camisas de time, com pagamento por Pix e cartão? Crie sua loja no Catalogol por aqui: ${link}`],
    ["Para lojista que já vende", `Fala! Se você já vende camisa de time, dá pra ter um site profissional em minutos, sem pagar mensalidade de plataforma cara. ${r.tipo === "fornecedor" ? "Os produtos já vêm cadastrados e atualizados automaticamente. " : ""}Cria a sua pelo meu link: ${link}`],
  ];

  return (
    <div className="min-h-screen bg-zinc-50">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3">
          <div><div className="text-xs font-semibold uppercase tracking-wide text-zinc-400">Painel do parceiro</div><div className="text-lg font-extrabold">{r.nome}</div></div>
          <div className="flex gap-2"><Link href="/painel" className={btn}>Minha loja</Link><button onClick={sair} className={btn}>Sair</button></div>
        </div>
      </header>
      <main className="mx-auto max-w-4xl space-y-5 p-4">
        <div className="p-btn-primario rounded-2xl p-5">
          <p className="text-lg font-extrabold">Você ganha {Number(r.pct).toLocaleString("pt-BR")}% de cada mensalidade das lojas que trouxer</p>
          <p className="mt-1 text-sm opacity-90">Todo mês, enquanto a loja continuar assinante. Saque por Pix a partir de {brl(saldo?.minimo ?? 100)}, 7 dias depois do pagamento dela.</p>
        </div>

        <div className="grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
          {[["Lojas trazidas", r.lojas.length], ["Ativas", ativas], ["Disponível p/ saque", brl(saldo?.disponivel ?? 0)], ["Estimativa por mês", brl(mensal)]].map(([k, v]) => (
            <div key={k} className={card}><div className="text-2xl font-extrabold">{v}</div><div className="text-xs text-zinc-500">{k}</div></div>
          ))}
        </div>

        <div className="flex gap-2">
          {([["lojas", "Lojas trazidas"], ["dinheiro", "Dinheiro"], ["divulgar", "Link e materiais"]] as const).map(([k, t]) => (
            <button key={k} onClick={() => setAba(k)} className={aba === k ? btnPreto : btn}>{t}</button>
          ))}
        </div>

        {aba === "lojas" && (
          <section className={`${card} text-sm`}>
            {r.lojas.length === 0 ? <p className="text-zinc-500">Nenhuma loja ainda. Divulgue o seu link na aba “Link e materiais”.</p> : (
              <ul className="divide-y divide-zinc-100">
                {r.lojas.map((l, i) => (
                  <li key={i} className="flex items-center justify-between gap-3 py-2.5">
                    <span className="min-w-0">
                      <b>{l.nome}</b> <span className="text-zinc-500">· criada em {dia(l.criado_em)}</span>
                      {l.slug && (
                        <span className="mt-0.5 flex items-center gap-2">
                          <a href={`https://${l.slug}.catalogol.com`} target="_blank" rel="noopener noreferrer" className="truncate text-[#0A5CFF] hover:underline">{l.slug}.catalogol.com</a>
                          <button onClick={() => copia(`https://${l.slug}.catalogol.com`, `loja-${i}`)} className="shrink-0 text-xs text-zinc-500 hover:text-zinc-800">{copiado === `loja-${i}` ? "Copiado ✓" : "Copiar"}</button>
                        </span>
                      )}
                    </span>
                    <span className="flex shrink-0 flex-wrap items-center justify-end gap-2">
                      {l.status === "ativa" ? <Selo cor="verde">Ativa</Selo> : l.status === "aguardando" ? <Selo cor="amarelo">Aguardando pagamento</Selo> : <Selo cor="cinza">Inativa</Selo>}
                      {l.slug && <a href={`https://${l.slug}.catalogol.com`} target="_blank" rel="noopener noreferrer" className={btn}>Ver loja</a>}
                    </span>
                  </li>
                ))}
              </ul>
            )}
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
                  <h2 className="font-semibold">Seu link de divulgação</h2>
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
