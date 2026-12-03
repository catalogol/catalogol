"use client";
import { useCallback, useEffect, useState } from "react";
import { useLoja } from "../LojaContext";
import { useMsg } from "../Aviso";
import { btn, btnPreto, campo, card, Selo, Titulo } from "../ui";

type Rank = { posicao: number; loja: string; indicacoes: number; voce: boolean };
type Minha = { loja: string; status: "cadastrado" | "assinou"; criado_em: string; recompensado_em: string | null };
const MEDALHA = ["🥇", "🥈", "🥉"];
const mesAtual = new Date().toLocaleDateString("pt-BR", { month: "long" });

export default function Indique() {
  const { loja, db } = useLoja();
  const [msg, setMsg] = useMsg();
  const [temCpf, setTemCpf] = useState<boolean | null>(null);
  const [cpf, setCpf] = useState("");
  const [minhas, setMinhas] = useState<Minha[]>([]);
  const [periodo, setPeriodo] = useState<"mes" | "geral">("mes");
  const [rank, setRank] = useState<Rank[]>([]);
  const [premios, setPremios] = useState<Record<number, string>>({});
  const [copiado, setCopiado] = useState(false);
  const [origem, setOrigem] = useState("");

  const carrega = useCallback(async () => {
    setOrigem(window.location.origin);
    const { data: l } = await db.from("lojas").select("cpf_hash").eq("id", loja.id).maybeSingle();
    setTemCpf(Boolean((l as { cpf_hash?: string } | null)?.cpf_hash));
    const { data: m } = await db.rpc("minhas_indicacoes");
    setMinhas((m as Minha[]) ?? []);
    const { data: p } = await db.from("indique_premios").select("posicao,titulo");
    setPremios(Object.fromEntries(((p as { posicao: number; titulo: string }[]) ?? []).map((x) => [x.posicao, x.titulo])));
  }, [db, loja.id]);
  useEffect(() => { carrega(); }, [carrega]);
  useEffect(() => {
    db.rpc("ranking_indicacoes", { p_periodo: periodo }).then(({ data }: { data: Rank[] | null }) => setRank(data ?? []));
  }, [db, periodo]);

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

      <section className={`${card} space-y-4 text-sm`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Ranking de indicações</h2>
          <div className="grid grid-cols-2 rounded-xl bg-zinc-100 p-1 text-xs font-semibold">
            {([["mes", `Mês de ${mesAtual}`], ["geral", "Geral"]] as const).map(([k, r]) => (
              <button key={k} onClick={() => setPeriodo(k)} className={`rounded-lg px-3 py-1.5 capitalize transition ${periodo === k ? "bg-white shadow-sm" : "text-zinc-500"}`}>{r}</button>
            ))}
          </div>
        </div>
        <div className="grid gap-2 sm:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="rounded-xl border border-zinc-200 p-3">
              <div className="text-lg">{MEDALHA[n - 1]} <span className="text-xs font-bold text-zinc-500">{n}º lugar</span></div>
              <div className="mt-1 font-semibold">{premios[n] ?? "Premiação a anunciar"}</div>
            </div>
          ))}
        </div>
        {rank.length === 0 ? (
          <p className="text-zinc-500">Ainda ninguém pontuou {periodo === "mes" ? "neste mês" : "no ranking"}. Seja o primeiro!</p>
        ) : (
          <ol className="divide-y divide-zinc-100">
            {rank.map((r) => (
              <li key={r.posicao} className={`flex items-center gap-3 py-2.5 ${r.voce ? "rounded-lg bg-sky-50 px-2 font-bold" : ""}`}>
                <span className="w-8 text-center text-base">{MEDALHA[r.posicao - 1] ?? `${r.posicao}º`}</span>
                <span className="flex-1">{r.loja}{r.voce && <span className="ml-2 text-xs font-semibold text-[#0a5cff]">(você)</span>}</span>
                <span className="font-semibold">{r.indicacoes} {r.indicacoes === 1 ? "indicação" : "indicações"}</span>
              </li>
            ))}
          </ol>
        )}
        <p className="text-xs text-zinc-400">Conta como indicação o lojista que criou a conta pelo seu link e assinou. O ranking do mês zera todo dia 1.</p>
      </section>
      {msg && <span className="sr-only">{msg}</span>}
    </div>
  );
}
