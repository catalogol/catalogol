"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { brl } from "@/lib/format";
import { useLoja } from "./LojaContext";
import { btnPreto, campo } from "./ui";

type Bonus = { pendentes: number; validadas: number; blocos: number; sacado: number; em_analise: number };

/** Hook: carrega o contador do bônus e se o lojista já confirmou o CPF (inscrição no programa). */
export function useBonus() {
  const { loja, db } = useLoja();
  const [bonus, setBonus] = useState<Bonus | null>(null);
  const [inscrito, setInscrito] = useState<boolean | null>(null);
  const [comissao, setComissao] = useState(false);
  const carrega = useCallback(async () => {
    const { data: l } = await db.from("lojas").select("cpf_hash,indique_modo").eq("id", loja.id).maybeSingle();
    const row = l as { cpf_hash?: string | null; indique_modo?: string } | null;
    setInscrito(Boolean(row?.cpf_hash));
    setComissao(row?.indique_modo === "comissao");
    const { data: b } = await db.rpc("meu_bonus");
    setBonus((b as Bonus | null) ?? null);
  }, [db, loja.id]);
  useEffect(() => { carrega(); }, [carrega]);
  return { bonus, inscrito, comissao, carrega };
}

/** Contador de 5 lojas, regras e saque do bônus de R$ 100. */
export function ContadorBonus({ bonus, carrega }: { bonus: Bonus | null; carrega: () => void }) {
  const { db } = useLoja();
  const [pix, setPix] = useState("");
  const [msg, setMsg] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const n = Math.min(bonus?.pendentes ?? 0, 5);
  const prontos = bonus?.blocos ?? 0;

  async function saca(e: React.FormEvent) {
    e.preventDefault();
    setOcupado(true); setMsg("");
    const { error } = await db.rpc("solicitar_bonus", { p_chave: pix });
    setOcupado(false);
    if (error) return setMsg(error.message);
    setMsg("Saque solicitado! O Pix cai em até 7 dias.");
    carrega();
  }

  return (
    <div className="space-y-4">
      <div>
        <div className="flex items-end justify-between">
          <p className="text-sm font-bold">Suas lojas ativas</p>
          <p className="text-sm font-extrabold text-[#0A5CFF]">{n} de 5</p>
        </div>
        <div className="mt-2 grid grid-cols-5 gap-2">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className={`grid h-12 place-items-center rounded-xl border-2 text-lg font-black ${i < n ? "border-[#0A5CFF] bg-[#0A5CFF] text-white" : "border-dashed border-zinc-300 text-zinc-300"}`}>{i < n ? "✓" : i + 1}</div>
          ))}
        </div>
        <p className="mt-2 text-xs text-zinc-500">{n >= 5 ? "Meta batida! Falta só cumprir os 7 dias de loja ativa." : `Faltam ${5 - n} ${5 - n === 1 ? "loja" : "lojas"} para ganhar ${brl(100)}.`}</p>
      </div>

      {(bonus?.em_analise ?? 0) > 0 && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Saque de {brl(bonus!.em_analise)} em andamento. O Pix cai em até 7 dias.</p>}
      {(bonus?.sacado ?? 0) > 0 && <p className="text-xs text-zinc-500">Já recebido: {brl(bonus!.sacado)}</p>}

      {prontos > 0 && (
        <form onSubmit={saca} className="space-y-2 rounded-xl bg-emerald-50 p-4">
          <p className="text-sm font-bold text-emerald-800">Você tem {brl(prontos * 100)} liberado para sacar!</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input className={campo} placeholder="Sua chave Pix (CPF, e-mail, telefone ou aleatória)" value={pix} onChange={(e) => setPix(e.target.value)} required />
            <button className={btnPreto} disabled={ocupado}>{ocupado ? "Enviando…" : `Sacar ${brl(prontos * 100)}`}</button>
          </div>
        </form>
      )}
      {msg && <p className={`text-sm ${/solicitado/.test(msg) ? "text-emerald-700" : "text-red-600"}`}>{msg}</p>}
    </div>
  );
}

export function PopupBonus({ aberto, onFechar }: { aberto: boolean; onFechar: () => void }) {
  const { loja, db } = useLoja();
  const { bonus, inscrito, carrega } = useBonus();
  const [cpf, setCpf] = useState("");
  const [msg, setMsg] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const link = typeof window === "undefined" ? "" : `${window.location.origin}/entrar?ref=${loja.slug}`;

  async function inscreve(e: React.FormEvent) {
    e.preventDefault();
    setOcupado(true); setMsg("");
    const { data: s } = await db.auth.getSession();
    const r = await fetch("/api/conta/cpf", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${s.session!.access_token}` }, body: JSON.stringify({ cpf }) });
    const d = await r.json().catch(() => ({}));
    setOcupado(false);
    if (!r.ok) return setMsg(d.erro ?? "Não consegui confirmar o CPF.");
    carrega();
  }
  async function copia() {
    try { await navigator.clipboard.writeText(link); setCopiado(true); setTimeout(() => setCopiado(false), 2500); } catch {}
  }
  if (!aberto) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <div className="absolute inset-0 bg-[#060d22]/60 backdrop-blur-sm" onClick={onFechar} />
      <div role="dialog" aria-modal className="p-entra relative max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
        <button onClick={onFechar} aria-label="Fechar" className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-full text-zinc-400 hover:bg-zinc-100">✕</button>
        <p className="text-sm font-bold text-[#0A5CFF]">Indique e ganhe</p>
        <h2 className="mt-1 text-2xl font-extrabold tracking-tight">Ganhe {brl(100)}</h2>
        <p className="mt-1 text-base font-semibold text-zinc-800">A cada 5 lojas que você trouxer para a plataforma.</p>
        <p className="mt-2 text-sm text-zinc-600">Quando <b>5 pessoas</b> se cadastrarem com o seu código e ativarem o plano, você ganha <b>{brl(100)}</b> no Pix.</p>

        {inscrito === false && (
          <form onSubmit={inscreve} className="mt-5 space-y-3">
            <p className="text-sm font-semibold">Para participar, confirme seu CPF:</p>
            <input className={campo} inputMode="numeric" maxLength={14} placeholder="Seu CPF (só números)" value={cpf} onChange={(e) => setCpf(e.target.value)} required />
            <p className="text-xs text-zinc-500">Vale uma conta por CPF. Não guardamos o número, só uma assinatura dele.</p>
            <button className={`${btnPreto} w-full`} disabled={ocupado}>{ocupado ? "Confirmando…" : "Quero participar"}</button>
            {msg && <p className="text-sm text-red-600">{msg}</p>}
          </form>
        )}

        {inscrito && (
          <div className="mt-5 space-y-5">
            <div className="rounded-2xl bg-gradient-to-br from-[#0A5CFF] to-[#00B8FF] p-4 text-white">
              <p className="text-sm font-bold">🎁 Bônus: 30 dias grátis</p>
              <p className="mt-0.5 text-sm opacity-95">Além dos {brl(100)}, cada loja indicada que ativar o plano também te dá <b>+30 dias grátis</b> de hospedagem.</p>
            </div>

            <div>
              <p className="text-xs font-semibold text-zinc-500">Seu código de indicação</p>
              <div className="mt-1 flex gap-2">
                <input readOnly className={`${campo} bg-zinc-50 font-mono font-bold`} value={loja.slug} onFocus={(e) => e.currentTarget.select()} />
                <button type="button" onClick={copia} className={btnPreto}>{copiado ? "Copiado ✓" : "Copiar link"}</button>
              </div>
              <Link href="/painel/indique" onClick={onFechar} className="mt-2 inline-block text-sm font-semibold text-[#0A5CFF] hover:underline">Ver meu link e minhas indicações →</Link>
            </div>

            <ContadorBonus bonus={bonus} carrega={carrega} />

            <p className="rounded-xl bg-zinc-50 p-3 text-xs leading-relaxed text-zinc-600">Quando você atingir as <b>5 lojas</b>, o saque é liberado e o Pix cai em <b>até 7 dias</b>, desde que as lojas indicadas permaneçam <b>ativas por 7 dias</b>.</p>
          </div>
        )}
        {inscrito === null && <p className="mt-6 text-sm text-zinc-500">Carregando…</p>}
      </div>
    </div>
  );
}
