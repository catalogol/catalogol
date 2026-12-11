"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { brl } from "@/lib/format";
import { btnPreto } from "../ui";

type Item = { id: string; plano: "mensal" | "anual"; valor: number; status: "pendente" | "aprovado" | "recusado"; motivo_recusa: string | null; criado_em: string; analisado_em: string | null };

const TIPOS = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" };
const LIMITE = 5 * 1024 * 1024;
const quando = (iso: string) => new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
const tamanho = (b: number) => (b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

/** Envio do comprovante do Pix direto na página de assinatura, com acompanhamento do status. */
export function Comprovante({ lojaId, plano, valor }: { lojaId: string; plano: "mensal" | "anual"; valor: number }) {
  const db = supabaseBrowser();
  const [itens, setItens] = useState<Item[] | null>(null);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [arrastando, setArrastando] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const [agora] = useState(() => Date.now());

  const carrega = useCallback(async () => {
    const { data } = await db.from("comprovantes_pagamento").select("id,plano,valor,status,motivo_recusa,criado_em,analisado_em").eq("loja_id", lojaId).order("criado_em", { ascending: false }).limit(5);
    setItens((data as Item[] | null) ?? []);
  }, [db, lojaId]);
  useEffect(() => { carrega(); }, [carrega]);

  const ultimo = itens?.[0] ?? null;
  const emAnalise = ultimo?.status === "pendente";

  // Enquanto o comprovante está em análise, confere a cada 15 s; quando for aprovado, vai para o painel.
  useEffect(() => {
    if (!emAnalise) return;
    const t = setInterval(async () => { await carrega(); }, 15000);
    return () => clearInterval(t);
  }, [emAnalise, carrega]);
  const aprovadoAgora = ultimo?.status === "aprovado" && !!ultimo.analisado_em && agora - new Date(ultimo.analisado_em).getTime() < 24 * 3600 * 1000;
  useEffect(() => {
    if (!aprovadoAgora) return;
    const t = setTimeout(() => window.location.assign("/painel"), 2500);
    return () => clearTimeout(t);
  }, [aprovadoAgora]);

  function escolhe(f: File | null | undefined) {
    setErro("");
    if (!f) return;
    if (!TIPOS.includes(f.type)) return setErro("Envie uma foto (JPG, PNG, WebP) ou um PDF do comprovante.");
    if (f.size > LIMITE) return setErro("Arquivo grande demais. O limite é 5 MB.");
    setArquivo(f);
  }

  async function envia() {
    if (!arquivo) return;
    setEnviando(true); setErro("");
    try {
      const caminho = `${lojaId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${EXT[arquivo.type]}`;
      const up = await db.storage.from("comprovantes").upload(caminho, arquivo, { contentType: arquivo.type, upsert: false });
      if (up.error) throw new Error("Não consegui enviar o arquivo. Tente de novo.");
      const { data, error } = await db.from("comprovantes_pagamento").insert({ loja_id: lojaId, plano, valor, arquivo: caminho }).select("id").single();
      if (error || !data) throw new Error("Não consegui registrar o comprovante. Tente de novo.");
      // Avisa a equipe por e-mail (se falhar, o comprovante continua na fila do admin).
      const token = (await db.auth.getSession()).data.session?.access_token;
      fetch("/api/notifica", { method: "POST", headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify({ tipo: "comprovante", id: data.id }) }).catch(() => {});
      setArquivo(null);
      await carrega();
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Falha ao enviar o comprovante.");
    }
    setEnviando(false);
  }

  if (itens === null) return <div className="h-24 animate-pulse rounded-2xl bg-zinc-100" />;

  if (emAnalise && ultimo) {
    return (
      <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-5">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#0A5CFF] text-white">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-base font-extrabold text-zinc-900">Comprovante recebido, em análise</p>
            <p className="mt-0.5 text-sm text-zinc-600">Enviado em {quando(ultimo.criado_em)} · plano {ultimo.plano} · {brl(Number(ultimo.valor))}. Assim que a equipe conferir o pagamento, sua loja é liberada e esta tela atualiza sozinha.</p>
            <ol className="mt-3 flex items-center gap-2 text-xs font-semibold">
              <li className="flex items-center gap-1.5 text-emerald-700"><Bola ok /> Pix feito</li>
              <li className="h-px w-6 bg-emerald-300" />
              <li className="flex items-center gap-1.5 text-emerald-700"><Bola ok /> Comprovante enviado</li>
              <li className="h-px w-6 bg-blue-300" />
              <li className="flex items-center gap-1.5 text-[#0A5CFF]"><Bola atual /> Conferência</li>
              <li className="h-px w-6 bg-zinc-200" />
              <li className="flex items-center gap-1.5 text-zinc-400"><Bola /> Loja liberada</li>
            </ol>
          </div>
        </div>
      </div>
    );
  }

  if (aprovadoAgora) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-900">
        <p className="text-base font-extrabold">Pagamento confirmado!</p>
        <p className="text-sm">Sua loja está liberada. Já vamos te levar para o painel.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {ultimo?.status === "recusado" && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          <p className="font-extrabold">Não conseguimos confirmar o seu último comprovante</p>
          <p className="mt-0.5">{ultimo.motivo_recusa || "Confira se o valor e a chave Pix estão corretos e envie o comprovante novamente."}</p>
        </div>
      )}

      <div
        onDragOver={(e) => { e.preventDefault(); setArrastando(true); }}
        onDragLeave={() => setArrastando(false)}
        onDrop={(e) => { e.preventDefault(); setArrastando(false); escolhe(e.dataTransfer.files?.[0]); }}
        className={`rounded-2xl border-2 border-dashed p-5 text-center transition ${arrastando ? "border-[#0A5CFF] bg-blue-50" : arquivo ? "border-emerald-300 bg-emerald-50/50" : "border-zinc-300 bg-white"}`}
      >
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="hidden" onChange={(e) => { escolhe(e.target.files?.[0]); e.target.value = ""; }} />
        {!arquivo ? (
          <>
            <span className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-zinc-100 text-zinc-600">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 001 1h14a1 1 0 001-1v-3" /></svg>
            </span>
            <p className="mt-2 text-sm font-bold text-zinc-900">Anexe o comprovante do Pix</p>
            <p className="mt-0.5 text-xs text-zinc-500">Arraste o arquivo aqui ou escolha no seu aparelho · foto ou PDF, até 5 MB</p>
            <button type="button" onClick={() => input.current?.click()} className="mt-3 rounded-xl border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold text-zinc-800 shadow-sm hover:bg-zinc-50">Escolher arquivo</button>
          </>
        ) : (
          <div className="flex items-center gap-3 text-left">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-emerald-100 text-emerald-700">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8zM14 3v5h5" /></svg>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-bold text-zinc-900">{arquivo.name}</span>
              <span className="block text-xs text-zinc-500">{tamanho(arquivo.size)}</span>
            </span>
            <button type="button" onClick={() => setArquivo(null)} disabled={enviando} className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800">Trocar</button>
          </div>
        )}
      </div>

      {erro && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{erro}</p>}

      <button type="button" onClick={envia} disabled={!arquivo || enviando} className={`${btnPreto} w-full sm:w-auto`}>{enviando ? "Enviando…" : "Enviar comprovante"}</button>
      <p className="text-xs text-zinc-500">Pagou {brl(valor)} no plano {plano}? Envie o comprovante e a equipe confere e libera a sua loja. Você acompanha o status aqui mesmo.</p>
    </div>
  );
}

function Bola({ ok, atual }: { ok?: boolean; atual?: boolean }) {
  if (ok) return <span className="grid h-4 w-4 place-items-center rounded-full bg-emerald-500 text-[10px] text-white">✓</span>;
  if (atual) return <span className="relative grid h-4 w-4 place-items-center"><span className="absolute h-4 w-4 animate-ping rounded-full bg-[#0A5CFF]/40" /><span className="h-2.5 w-2.5 rounded-full bg-[#0A5CFF]" /></span>;
  return <span className="h-4 w-4 rounded-full border-2 border-zinc-300" />;
}
