"use client";
import { useCallback, useEffect, useState } from "react";
import { useLoja } from "../LojaContext";
import { useMsg } from "../Aviso";
import { btn, btnPreto, campo, card, Selo, Titulo } from "../ui";

type Minha = { loja: string; status: "cadastrado" | "assinou"; criado_em: string; recompensado_em: string | null };

export default function Indique() {
  const { loja, db } = useLoja();
  const [msg, setMsg] = useMsg();
  const [temCpf, setTemCpf] = useState<boolean | null>(null);
  const [cpf, setCpf] = useState("");
  const [minhas, setMinhas] = useState<Minha[]>([]);
  const [copiado, setCopiado] = useState(false);
  const [origem, setOrigem] = useState("");

  const carrega = useCallback(async () => {
    setOrigem(window.location.origin);
    const { data: l } = await db.from("lojas").select("cpf_hash").eq("id", loja.id).maybeSingle();
    setTemCpf(Boolean((l as { cpf_hash?: string } | null)?.cpf_hash));
    const { data: m } = await db.rpc("minhas_indicacoes");
    setMinhas((m as Minha[]) ?? []);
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

  const link = `${origem}/entrar?ref=${loja.slug}`;
  const assinaram = minhas.filter((m) => m.status === "assinou").length;
  async function copia() {
    try { await navigator.clipboard.writeText(link); setCopiado(true); setTimeout(() => setCopiado(false), 2500); } catch { setMsg(link); }
  }

  return (
    <div className="max-w-3xl space-y-5">
      <Titulo>Indique e Ganhe</Titulo>
      <div className="p-btn-primario rounded-2xl p-5">
        <p className="text-lg font-extrabold">Ganhe 30 dias grátis por cada lojista que assinar com o seu link</p>
        <p className="mt-1 text-sm opacity-90">Sem limite de indicações. Vale uma conta por CPF, então cada pessoa conta uma vez.</p>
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
            {[["Cadastraram", minhas.length], ["Assinaram", assinaram], ["Dias grátis ganhos", assinaram * 30]].map(([r, v]) => (
              <div key={r} className="rounded-xl bg-zinc-50 p-3"><div className="text-2xl font-extrabold">{v}</div><div className="text-xs text-zinc-500">{r}</div></div>
            ))}
          </div>
        </section>
      )}

      {minhas.length > 0 && (
        <section className={`${card} text-sm`}>
          <h2 className="mb-2 font-semibold">Quem você indicou</h2>
          <ul className="divide-y divide-zinc-100">
            {minhas.map((m, i) => (
              <li key={i} className="flex items-center justify-between gap-3 py-2">
                <span className="font-medium">{m.loja}</span>
                {m.status === "assinou" ? <Selo cor="verde">Assinou · +30 dias</Selo> : <Selo cor="amarelo">Cadastrou, aguardando assinar</Selo>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={`${card} space-y-2 text-sm`}>
        <div className="flex items-center gap-2"><h2 className="font-semibold">Ranking de indicações</h2><Selo cor="azul">EM BREVE</Selo></div>
        <p className="text-zinc-500">Em breve você vai poder ver quem mais indica e concorrer a premiações. As suas indicações já estão sendo contadas desde agora.</p>
      </section>
      {msg && <span className="sr-only">{msg}</span>}
    </div>
  );
}
