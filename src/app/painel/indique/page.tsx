"use client";
import { useCallback, useEffect, useState } from "react";
import { ContadorBonus, useBonus } from "../BonusIndique";
import { useLoja } from "../LojaContext";
import { useMsg } from "../Aviso";
import { brl } from "@/lib/format";
import { btn, btnPreto, campo, card, Selo, Titulo } from "../ui";

type Minha = { loja: string; status: "cadastrado" | "assinou"; criado_em: string; recompensado_em: string | null };

type Saldo = { modo: "dias" | "comissao"; pct: number; disponivel: number; a_liberar: number; em_analise: number; sacado: number; minimo: number; pix: string | null };
type Comissao = { loja: string; valor: number; pct: number; criado_em: string; liberado_em: string; sacada: boolean };
type Saque = { id: string; valor: number; status: "pendente" | "pago"; criado_em: string; pago_em: string | null };
const dia = (iso: string) => new Date(iso).toLocaleDateString("pt-BR");

export default function Indique() {
  const { loja, db } = useLoja();
  const [msg, setMsg] = useMsg();
  const [temCpf, setTemCpf] = useState<boolean | null>(null);
  const [cpf, setCpf] = useState("");
  const [minhas, setMinhas] = useState<Minha[]>([]);
  const [copiado, setCopiado] = useState(false);
  const [origem, setOrigem] = useState("");
  const [saldo, setSaldo] = useState<Saldo | null>(null);
  const [comissoes, setComissoes] = useState<Comissao[]>([]);
  const [saques, setSaques] = useState<Saque[]>([]);
  const [pix, setPix] = useState("");
  const [sacando, setSacando] = useState(false);
  const { bonus, carrega: carregaBonus } = useBonus();

  const carrega = useCallback(async () => {
    setOrigem(window.location.origin);
    const { data: l } = await db.from("lojas").select("cpf_hash").eq("id", loja.id).maybeSingle();
    setTemCpf(Boolean((l as { cpf_hash?: string } | null)?.cpf_hash));
    const { data: m } = await db.rpc("minhas_indicacoes");
    setMinhas((m as Minha[]) ?? []);
    const { data: sd } = await db.rpc("meu_saldo");
    const s0 = (sd as Saldo[] | null)?.[0] ?? null;
    setSaldo(s0);
    if (s0?.pix) setPix((p) => p || s0.pix!);
    if (s0?.modo === "comissao") {
      const { data: c } = await db.rpc("minhas_comissoes");
      setComissoes((c as Comissao[]) ?? []);
      const { data: sq } = await db.from("saques").select("id,valor,status,criado_em,pago_em").eq("loja_id", loja.id).order("criado_em", { ascending: false }).limit(20);
      setSaques((sq as Saque[]) ?? []);
    }
  }, [db, loja.id]);
  useEffect(() => { carrega(); }, [carrega]);
  async function confirmaCpf(e: React.FormEvent) {
    e.preventDefault();
    const { data: s } = await db.auth.getSession();
    const r = await fetch("/api/conta/cpf", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${s.session!.access_token}` }, body: JSON.stringify({ cpf }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) return setMsg(d.erro ?? "Não consegui confirmar o CPF.");
    setMsg("CPF confirmado! Seu link de indicação está liberado.");
    carrega();
  }

  async function sacar(e: React.FormEvent) {
    e.preventDefault();
    setSacando(true);
    const { error } = await db.rpc("solicitar_saque", { p_chave: pix });
    setSacando(false);
    if (error) return setMsg(error.message);
    setMsg("Saque solicitado! O Pix é enviado em até 2 dias úteis.");
    carrega();
  }
  const comissao = saldo?.modo === "comissao";
  const link = `${origem}/entrar?ref=${loja.slug}`;
  const assinaram = minhas.filter((m) => m.status === "assinou").length;
  async function copia() {
    try { await navigator.clipboard.writeText(link); setCopiado(true); setTimeout(() => setCopiado(false), 2500); } catch { setMsg(link); }
  }

  return (
    <div className="max-w-3xl space-y-5">
      <Titulo>Indique e Ganhe</Titulo>
      <div className="p-btn-primario rounded-2xl p-5">
        {comissao ? (
          <>
            <p className="text-lg font-extrabold">Ganhe {Number(saldo?.pct ?? 0).toLocaleString("pt-BR")}% de cada mensalidade dos lojistas que assinarem com o seu link</p>
            <p className="mt-1 text-sm opacity-90">Você recebe todo mês, enquanto o lojista continuar assinante. Saque por Pix a partir de {brl(saldo?.minimo ?? 100)}, 7 dias depois do pagamento dele.</p>
          </>
        ) : (
          <>
            <p className="text-lg font-extrabold">Ganhe R$ 100,00 a cada 5 lojas que você trouxer para a plataforma</p>
            <p className="mt-1 text-sm opacity-90">Vale quando as lojas ativam o plano e continuam ativas por 7 dias. Sem limite de indicações. Vale uma conta por CPF, então cada pessoa conta uma vez.</p>
          </>
        )}
      </div>

      {temCpf === false && (
        <form onSubmit={confirmaCpf} className={`${card} space-y-3 text-sm`}>
          <h2 className="font-semibold">Confirme seu CPF para liberar o seu link</h2>
          <p className="text-zinc-500">É assim que garantimos uma conta por CPF e evitam-se indicações repetidas. Não guardamos o número, só uma assinatura dele.</p>
          <div className="flex gap-2">
            <input className={campo} inputMode="numeric" maxLength={14} placeholder="Seu CPF (só números)" value={cpf} onChange={(e) => setCpf(e.target.value)} />
            <button className={btnPreto}>Confirmar</button>
          </div>
        </form>
      )}

      {temCpf && (
        <section className={`${card} space-y-3 text-sm`}>
          <h2 className="font-semibold">Seu link de indicação</h2>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input readOnly className={`${campo} bg-zinc-50`} value={link} onFocus={(e) => e.currentTarget.select()} />
            <button onClick={copia} className={btnPreto}>{copiado ? "Copiado ✓" : "Copiar link"}</button>
            <a className={`${btn} text-center`} target="_blank" rel="noopener noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`Conheça o Catalogol, o catálogo digital de camisas de time com pedido no WhatsApp e pagamento por Pix e cartão. Crie sua conta pelo meu link: ${link}`)}`}>Enviar no WhatsApp</a>
          </div>
          <div className="grid grid-cols-3 gap-3 pt-1 text-center">
            {[["Cadastraram", minhas.length], ["Assinaram", assinaram], comissao ? ["Total sacado", brl(saldo?.sacado ?? 0)] : ["Bônus ganhos", brl(Math.floor(assinaram / 5) * 100)]].map(([r, v]) => (
              <div key={r} className="rounded-xl bg-zinc-50 p-3"><div className="text-2xl font-extrabold">{v}</div><div className="text-xs text-zinc-500">{r}</div></div>
            ))}
          </div>
        </section>
      )}

      {!comissao && temCpf && (
        <section className={`${card} space-y-3 text-sm`}>
          <h2 className="font-semibold">Ganhe {brl(100)} a cada 5 lojas</h2>
          <p className="text-zinc-500">Quando 5 lojas indicadas ativarem o plano e seguirem ativas por 7 dias, o saque é liberado e o Pix cai em até 7 dias.</p>
          <ContadorBonus bonus={bonus} carrega={carregaBonus} />
        </section>
      )}

      {comissao && temCpf && saldo && (
        <section className={`${card} space-y-4 text-sm`}>
          <h2 className="font-semibold">Sua carteira</h2>
          <div className="grid grid-cols-2 gap-3 text-center sm:grid-cols-3">
            <div className="rounded-xl bg-emerald-50 p-3"><div className="text-2xl font-extrabold text-emerald-700">{brl(saldo.disponivel)}</div><div className="text-xs text-zinc-500">Disponível para saque</div></div>
            <div className="rounded-xl bg-zinc-50 p-3"><div className="text-2xl font-extrabold">{brl(saldo.a_liberar)}</div><div className="text-xs text-zinc-500">A liberar (7 dias após o pagamento)</div></div>
            <div className="rounded-xl bg-zinc-50 p-3"><div className="text-2xl font-extrabold">{brl(saldo.em_analise)}</div><div className="text-xs text-zinc-500">Saque em andamento</div></div>
          </div>
          <form onSubmit={sacar} className="space-y-2">
            <label className="block text-xs font-semibold text-zinc-600">Sua chave Pix para receber</label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input className={campo} placeholder="CPF, e-mail, telefone ou chave aleatória" value={pix} onChange={(e) => setPix(e.target.value)} />
              <button className={btnPreto} disabled={sacando || saldo.disponivel < saldo.minimo}>{sacando ? "Enviando…" : `Sacar ${brl(saldo.disponivel)}`}</button>
            </div>
            <p className="text-xs text-zinc-500">Saque mínimo de {brl(saldo.minimo)}. {saldo.disponivel < saldo.minimo ? `Faltam ${brl(saldo.minimo - saldo.disponivel)} em saldo disponível para sacar.` : "Você já pode sacar."}</p>
          </form>
          {comissoes.length > 0 && (
            <div>
              <h3 className="mb-1 font-semibold">Comissões</h3>
              <ul className="divide-y divide-zinc-100">
                {comissoes.map((c, i) => (
                  <li key={i} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span><b>{c.loja}</b> <span className="text-zinc-500">· {dia(c.criado_em)} · {Number(c.pct).toLocaleString("pt-BR")}%</span></span>
                    <span className="flex items-center gap-2 font-semibold">{brl(c.valor)}
                      {c.sacada ? <Selo cor="cinza">Sacada</Selo> : new Date(c.liberado_em) > new Date() ? <Selo cor="amarelo">Libera em {dia(c.liberado_em)}</Selo> : <Selo cor="verde">Disponível</Selo>}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {saques.length > 0 && (
            <div>
              <h3 className="mb-1 font-semibold">Seus saques</h3>
              <ul className="divide-y divide-zinc-100">
                {saques.map((q) => (
                  <li key={q.id} className="flex items-center justify-between gap-2 py-2">
                    <span>{dia(q.criado_em)}</span>
                    <span className="flex items-center gap-2 font-semibold">{brl(q.valor)} {q.status === "pago" ? <Selo cor="verde">Pago{q.pago_em ? ` em ${dia(q.pago_em)}` : ""}</Selo> : <Selo cor="amarelo">Em análise</Selo>}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {minhas.length > 0 && (
        <section className={`${card} text-sm`}>
          <h2 className="mb-2 font-semibold">Quem você indicou</h2>
          <ul className="divide-y divide-zinc-100">
            {minhas.map((m, i) => (
              <li key={i} className="flex items-center justify-between gap-3 py-2">
                <span className="font-medium">{m.loja}</span>
                {m.status === "assinou" ? <Selo cor="verde">{comissao ? "Assinou" : "Assinou"}</Selo> : <Selo cor="amarelo">Cadastrou, aguardando assinar</Selo>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {msg && <span className="sr-only">{msg}</span>}
    </div>
  );
}
