"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/browser";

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
};

const hoje = () => new Date().toISOString().slice(0, 10);
const dataBr = (iso: string | null) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "—");

export default function Admin() {
  const router = useRouter();
  const db = supabaseBrowser();
  const [estado, setEstado] = useState<"carregando" | "negado" | "ok">("carregando");
  const [lojas, setLojas] = useState<Loja[]>([]);
  const [busca, setBusca] = useState("");
  const [msg, setMsg] = useState("");

  const carrega = useCallback(async () => {
    const { data: sessao } = await db.auth.getSession();
    if (!sessao.session) return router.replace("/entrar");
    const { data: admin } = await db.rpc("eh_admin");
    if (!admin) return setEstado("negado");
    const { data, error } = await db
      .from("lojas")
      .select("id,slug,nome,whatsapp,ativa,plano,pago_ate,criado_em,produtos(count)")
      .order("criado_em", { ascending: false });
    if (error) setMsg(error.message);
    setLojas((data as unknown as Loja[]) ?? []);
    setEstado("ok");
  }, [db, router]);

  useEffect(() => {
    carrega();
  }, [carrega]);

  async function atualiza(id: string, campos: Partial<Pick<Loja, "ativa" | "plano" | "pago_ate">>) {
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

  const filtradas = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return q ? lojas.filter((l) => l.nome.toLowerCase().includes(q) || l.slug.includes(q)) : lojas;
  }, [lojas, busca]);

  const resumo = useMemo(() => {
    const ativas = lojas.filter((l) => l.ativa).length;
    const vencidas = lojas.filter((l) => l.pago_ate && l.pago_ate < hoje()).length;
    return { total: lojas.length, ativas, vencidas };
  }, [lojas]);

  if (estado === "carregando") return <main className="p-6">Carregando...</main>;
  if (estado === "negado")
    return (
      <main className="mx-auto max-w-md p-6">
        <h1 className="text-xl font-bold">Acesso restrito</h1>
        <p className="mt-2 text-neutral-400">Esta área é só para o administrador do Catalogol.</p>
        <Link href="/painel" className="mt-4 inline-block underline">
          Ir para o meu painel
        </Link>
      </main>
    );

  return (
    <main className="mx-auto max-w-4xl p-4 sm:p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Admin Catalogol</h1>
        <div className="flex gap-4">
          <Link href="/admin/escudos" className="text-sm underline">
            Escudos
          </Link>
          <Link href="/painel" className="text-sm underline">
            Meu painel
          </Link>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3">
        {[
          ["Lojas", resumo.total],
          ["Ativas", resumo.ativas],
          ["Vencidas", resumo.vencidas],
        ].map(([rotulo, valor]) => (
          <div key={rotulo} className="rounded-lg border border-neutral-700 p-3">
            <div className="text-xs text-neutral-400">{rotulo}</div>
            <div className="text-2xl font-bold">{valor}</div>
          </div>
        ))}
      </div>

      <input
        value={busca}
        onChange={(e) => setBusca(e.target.value)}
        placeholder="Buscar por nome ou endereço"
        className="mt-4 w-full rounded-lg border border-neutral-600 bg-transparent p-3"
      />
      {msg && <p className="mt-2 text-sm text-neutral-400">{msg}</p>}

      <ul className="mt-4 space-y-3">
        {filtradas.map((l) => {
          const vencida = !!l.pago_ate && l.pago_ate < hoje();
          return (
            <li key={l.id} className="rounded-lg border border-neutral-700 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-semibold">{l.nome}</div>
                  <Link href={`/catalogo/${l.slug}`} target="_blank" className="text-sm text-green-500 underline">
                    /catalogo/{l.slug}
                  </Link>
                  <div className="text-xs text-neutral-400">
                    {l.produtos?.[0]?.count ?? 0} produtos · WhatsApp {l.whatsapp || "—"} · criada em {dataBr(l.criado_em)}
                  </div>
                </div>
                <span className={`rounded-full px-3 py-1 text-xs ${l.ativa ? "bg-green-900 text-green-200" : "bg-red-900 text-red-200"}`}>
                  {l.ativa ? "Ativa" : "Desligada"}
                </span>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                <select
                  value={l.plano}
                  onChange={(e) => atualiza(l.id, { plano: e.target.value as Loja["plano"] })}
                  className="rounded border border-neutral-600 bg-neutral-900 p-2"
                >
                  <option value="mensal">Mensal</option>
                  <option value="anual">Anual</option>
                </select>
                <label className="flex items-center gap-2">
                  Pago até
                  <input
                    type="date"
                    defaultValue={l.pago_ate ?? ""}
                    onBlur={(e) => e.target.value !== (l.pago_ate ?? "") && atualiza(l.id, { pago_ate: e.target.value || null })}
                    className={`rounded border bg-neutral-900 p-2 ${vencida ? "border-red-500" : "border-neutral-600"}`}
                  />
                </label>
                <button onClick={() => renova(l)} className="rounded bg-green-700 px-3 py-2 font-medium">
                  Renovar {l.plano === "anual" ? "+12 meses" : "+1 mês"}
                </button>
                <button onClick={() => atualiza(l.id, { ativa: !l.ativa })} className="rounded border border-neutral-600 px-3 py-2">
                  {l.ativa ? "Desligar" : "Ligar"}
                </button>
              </div>
            </li>
          );
        })}
        {filtradas.length === 0 && <li className="text-neutral-400">Nenhuma loja encontrada.</li>}
      </ul>
    </main>
  );
}
