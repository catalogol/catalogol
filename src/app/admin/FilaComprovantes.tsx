"use client";
import { useCallback, useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { useMsg } from "../painel/Aviso";
import { brl } from "@/lib/format";
import { btn, card, Selo } from "../painel/ui";

type Linha = {
  id: string;
  plano: "mensal" | "anual";
  valor: number;
  arquivo: string;
  status: "pendente" | "aprovado" | "recusado";
  motivo_recusa: string | null;
  criado_em: string;
  analisado_em: string | null;
  lojas: { nome: string; slug: string; pago_ate: string | null } | null;
};

const quando = (iso: string) => new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
const dataBr = (d: string) => d.split("-").reverse().join("/");

/** Fila de comprovantes de pagamento: ver o arquivo e aprovar (libera a loja) ou recusar com motivo. */
export function FilaComprovantes({ onMudou }: { onMudou: () => void }) {
  const db = supabaseBrowser();
  const [, setMsg] = useMsg();
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [recusando, setRecusando] = useState<string | null>(null);
  const [motivo, setMotivo] = useState("");
  const [verHist, setVerHist] = useState(false);

  const carrega = useCallback(async () => {
    const { data } = await db
      .from("comprovantes_pagamento")
      .select("id,plano,valor,arquivo,status,motivo_recusa,criado_em,analisado_em,lojas(nome,slug,pago_ate)")
      .order("criado_em", { ascending: false })
      .limit(40);
    setLinhas((data as unknown as Linha[] | null) ?? []);
  }, [db]);
  useEffect(() => {
    carrega();
    const t = setInterval(carrega, 30_000);
    return () => clearInterval(t);
  }, [carrega]);

  const pendentes = linhas.filter((l) => l.status === "pendente");
  const analisados = linhas.filter((l) => l.status !== "pendente").slice(0, 8);

  async function ver(l: Linha) {
    // Abre a aba antes do await para o navegador não bloquear o pop-up.
    const aba = window.open("", "_blank");
    const { data, error } = await db.storage.from("comprovantes").createSignedUrl(l.arquivo, 300);
    if (error || !data) { aba?.close(); return setMsg("Não consegui abrir o comprovante."); }
    if (aba) aba.location.replace(data.signedUrl); else window.open(data.signedUrl, "_blank");
  }

  async function aprova(l: Linha) {
    setOcupado(l.id);
    const { error } = await db.rpc("aprovar_comprovante", { p_id: l.id });
    setOcupado(null);
    if (error) return setMsg(error.message);
    setMsg(`Pagamento aprovado. ${l.lojas?.nome ?? "A loja"} foi liberada.`);
    await carrega();
    onMudou();
  }

  async function recusa(l: Linha) {
    setOcupado(l.id);
    const { error } = await db.rpc("recusar_comprovante", { p_id: l.id, p_motivo: motivo });
    setOcupado(null);
    if (error) return setMsg(error.message);
    setRecusando(null); setMotivo("");
    setMsg("Comprovante recusado. O lojista vê o motivo na página dele.");
    await carrega();
  }

  if (!pendentes.length && !analisados.length) return null;

  return (
    <section className={`${card} mb-6 ${pendentes.length ? "!border-amber-300 !bg-amber-50/40" : ""}`}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-extrabold">Comprovantes para conferir</h2>
          {pendentes.length > 0 && <span className="rounded-full bg-amber-500 px-2.5 py-0.5 text-xs font-extrabold text-white">{pendentes.length}</span>}
        </div>
        {analisados.length > 0 && <button onClick={() => setVerHist((v) => !v)} className="text-xs font-semibold text-[#0A5CFF] hover:underline">{verHist ? "Esconder últimos analisados" : "Ver últimos analisados"}</button>}
      </div>

      {!pendentes.length && <p className="text-sm text-zinc-500">Nenhum comprovante esperando conferência.</p>}

      <ul className="space-y-3">
        {pendentes.map((l) => {
          const base = l.lojas?.pago_ate && l.lojas.pago_ate > new Date().toISOString().slice(0, 10) ? l.lojas.pago_ate : null;
          return (
            <li key={l.id} className="rounded-xl border border-zinc-200 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-extrabold text-zinc-900">{l.lojas?.nome ?? "Loja"} <span className="text-xs font-semibold text-zinc-400">{l.lojas?.slug}</span></p>
                  <p className="text-sm text-zinc-600">Plano <b>{l.plano}</b> · {brl(Number(l.valor))} · enviado em {quando(l.criado_em)}{base ? ` · hoje vence em ${dataBr(base)}` : ""}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => ver(l)} className={btn}>Ver comprovante</button>
                  <button onClick={() => { setRecusando(recusando === l.id ? null : l.id); setMotivo(""); }} disabled={ocupado === l.id} className={btn}>Recusar</button>
                  <button onClick={() => aprova(l)} disabled={ocupado === l.id} className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50">{ocupado === l.id ? "Liberando…" : "Aprovar e liberar"}</button>
                </div>
              </div>
              {recusando === l.id && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Motivo (o lojista vê). Ex.: valor diferente do plano" className="min-w-0 flex-1 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm outline-none" />
                  <button onClick={() => recusa(l)} disabled={ocupado === l.id} className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50">Confirmar recusa</button>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {verHist && (
        <ul className="mt-4 divide-y divide-zinc-100 rounded-xl border border-zinc-200 bg-white text-sm">
          {analisados.map((l) => (
            <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
              <span><b>{l.lojas?.nome ?? "Loja"}</b> · {l.plano} · {brl(Number(l.valor))} <span className="text-xs text-zinc-400">{l.analisado_em ? quando(l.analisado_em) : ""}</span></span>
              <span className="flex items-center gap-2">
                {l.status === "recusado" && l.motivo_recusa && <span className="max-w-[220px] truncate text-xs text-zinc-500" title={l.motivo_recusa}>{l.motivo_recusa}</span>}
                <Selo cor={l.status === "aprovado" ? "verde" : "vermelho"}>{l.status === "aprovado" ? "Aprovado" : "Recusado"}</Selo>
                <button onClick={() => ver(l)} className="text-xs font-semibold text-[#0A5CFF] hover:underline">Ver</button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
