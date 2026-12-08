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
};

const hoje = () => new Date().toISOString().slice(0, 10);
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
  const [emails, setEmails] = useState<Record<string, string>>({});
  const [msg, setMsg] = useMsg();

  const carrega = useCallback(async () => {
    const { data: sessao } = await db.auth.getSession();
    if (!sessao.session) return router.replace("/entrar");
    const { data: admin } = await db.rpc("eh_admin");
    if (!admin) return setEstado("negado");
    const { data, error } = await db
      .from("lojas")
      .select("id,slug,nome,whatsapp,ativa,plano,pago_ate,criado_em,produtos!loja_id(count)")
      .order("criado_em", { ascending: false });
    if (error) setMsg(error.message);
    setLojas((data as unknown as Loja[]) ?? []);
    const { data: em } = await db.rpc("admin_emails");
    setEmails(Object.fromEntries(((em as { loja_id: string; email: string }[] | null) ?? []).map((x) => [x.loja_id, x.email])));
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
    return q ? lojas.filter((l) => l.nome.toLowerCase().includes(q) || l.slug.includes(q) || (emails[l.id] ?? "").toLowerCase().includes(q) || (l.whatsapp ?? "").includes(q.replace(/\D/g, "") || "\u0000")) : lojas;
  }, [lojas, busca, emails]);

  const resumo = useMemo(() => {
    const ativas = lojas.filter((l) => l.ativa).length;
    const vencidas = lojas.filter((l) => l.pago_ate && l.pago_ate < hoje()).length;
    return { total: lojas.length, ativas, vencidas };
  }, [lojas]);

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
        {[
          ["Lojas", resumo.total],
          ["Ativas", resumo.ativas],
          ["Vencidas", resumo.vencidas],
        ].map(([rotulo, valor], i) => (
          <div key={rotulo} className={`${card} !p-4`}>
            <div className="text-xs font-semibold text-zinc-500">{rotulo}</div>
            <div className={`mt-1 text-2xl font-extrabold ${i === 2 && resumo.vencidas > 0 ? "text-red-600" : ""}`}>{valor}</div>
          </div>
        ))}
      </div>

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
                    {l.produtos?.[0]?.count ?? 0} produtos · WhatsApp {l.whatsapp || "—"} · criada em {dataBr(l.criado_em)}
                  </div>
                </div>
                <div className="flex gap-1.5">
                  {vencida && <Selo cor="vermelho">Vencida</Selo>}
                  <Selo cor={l.ativa ? "verde" : "cinza"}>{l.ativa ? "Ativa" : "Desligada"}</Selo>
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
                  {l.ativa ? "Desligar" : "Ligar"}
                </button>
              </div>
            </li>
          );
        })}
        {filtradas.length === 0 && <li className="rounded-2xl bg-white p-6 text-center text-sm text-zinc-500">Nenhuma loja encontrada.</li>}
      </ul>
    </>,
  );
}
