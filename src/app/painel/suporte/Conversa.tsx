"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { enviaImagem } from "@/lib/imagem";
import { useMsg } from "../Aviso";
import { btnPreto, campo, card } from "../ui";
import type { supabaseBrowser } from "@/lib/supabase/browser";

export type Mensagem = { id: string; autor: "lojista" | "equipe"; texto: string; anexos: string[]; criado_em: string; atendente_nome?: string | null };
type Db = ReturnType<typeof supabaseBrowser>;

/** Pede ao servidor para avisar por e-mail (não atrapalha nada se falhar). */
export async function avisaPorEmail(token: string, id: string) {
  try {
    await fetch("/api/notifica", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ tipo: "mensagem", id }), keepalive: true });
  } catch {}
}

export const hora = (iso: string) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/** Conversa de um chamado: mensagens, anexos e caixa de resposta (usada pelo lojista e pela equipe). */
export default function Conversa({ db, chamadoId, souEquipe, resolvido, aoMudar }: { db: Db; chamadoId: string; souEquipe: boolean; resolvido: boolean; aoMudar?: () => void }) {
  const [msgs, setMsgs] = useState<Mensagem[]>([]);
  const [texto, setTexto] = useState("");
  const [anexos, setAnexos] = useState<string[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [, setMsg] = useMsg();
  const fim = useRef<HTMLDivElement>(null);

  const carrega = useCallback(async () => {
    const { data } = await db.from("chamado_mensagens").select("id,autor,texto,anexos,criado_em,atendente_nome").eq("chamado_id", chamadoId).order("criado_em");
    setMsgs((data as unknown as Mensagem[]) ?? []);
  }, [db, chamadoId]);

  useEffect(() => {
    carrega();
    const t = setInterval(carrega, 8000); // atualiza sozinho para a resposta aparecer sem recarregar
    return () => clearInterval(t);
  }, [carrega]);
  useEffect(() => {
    fim.current?.scrollIntoView({ block: "nearest" });
  }, [msgs.length]);

  async function anexa(files: File[]) {
    if (!files?.length) return;
    try {
      const { data: s } = await db.auth.getSession();
      setMsg("Enviando imagem...");
      const urls = await Promise.all([...files].slice(0, 4).map((f) => enviaImagem("suporte", f, s.session!.access_token, 1600)));
      setAnexos((a) => [...a, ...urls].slice(0, 4));
      setMsg("");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Falha ao enviar a imagem.");
    }
  }

  async function envia(e: React.FormEvent) {
    e.preventDefault();
    if (!texto.trim() && anexos.length === 0) return;
    setEnviando(true);
    const { data: nova, error } = await db.from("chamado_mensagens").insert({ chamado_id: chamadoId, autor: souEquipe ? "equipe" : "lojista", texto: texto.trim(), anexos }).select("id").single();
    setEnviando(false);
    if (error) return setMsg(error.message);
    const { data: s } = await db.auth.getSession();
    if (nova && s.session) avisaPorEmail(s.session.access_token, nova.id);
    setTexto("");
    setAnexos([]);
    await carrega();
    aoMudar?.();
  }

  return (
    <div className="space-y-3">
      <div className="max-h-[55vh] space-y-3 overflow-y-auto rounded-2xl bg-zinc-50 p-3 sm:p-4">
        {msgs.map((m) => {
          const meu = (m.autor === "equipe") === souEquipe;
          return (
            <div key={m.id} className={`flex ${meu ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm ${meu ? "p-btn-primario" : "border border-zinc-200 bg-white text-zinc-800"}`}>
                <p className={`mb-0.5 text-[11px] font-bold uppercase tracking-wide ${meu ? "text-white/70" : "text-zinc-400"}`}>{m.autor === "equipe" ? (m.atendente_nome ? `${m.atendente_nome} · Catalogol` : "Equipe Catalogol") : "Lojista"}</p>
                {m.texto && <p className="whitespace-pre-wrap break-words leading-relaxed">{m.texto}</p>}
                {m.anexos?.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {m.anexos.map((u) => (
                      <a key={u} href={u} target="_blank" rel="noopener noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={u} alt="Anexo" className="h-24 w-24 rounded-lg object-cover" />
                      </a>
                    ))}
                  </div>
                )}
                <p className={`mt-1 text-[11px] ${meu ? "text-white/60" : "text-zinc-400"}`}>{hora(m.criado_em)}</p>
              </div>
            </div>
          );
        })}
        <div ref={fim} />
      </div>
      {resolvido && !souEquipe ? (
        <p className="text-center text-sm text-zinc-500">Chamado resolvido. Escreva abaixo para reabrir a conversa.</p>
      ) : null}
      <form onSubmit={envia} className={`${card} space-y-3 !p-3`}>
        <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={3} placeholder={souEquipe ? "Responder ao lojista..." : "Escreva sua mensagem..."} className={campo} />
        {anexos.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {anexos.map((u) => (
              <button type="button" key={u} onClick={() => setAnexos((a) => a.filter((x) => x !== u))} title="Remover" className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={u} alt="" className="h-14 w-14 rounded-lg object-cover" />
                <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-zinc-900 text-[11px] text-white">×</span>
              </button>
            ))}
          </div>
        )}
        <div className="flex items-center justify-between gap-2">
          <label className="cursor-pointer text-sm font-semibold text-[#0a5cff]">
            + Anexar imagem
            <input type="file" accept="image/png,image/jpeg,image/webp" multiple hidden onChange={(e) => { const escolhidas = Array.from(e.target.files ?? []); e.target.value = ""; anexa(escolhidas); }} />
          </label>
          <button disabled={enviando || (!texto.trim() && anexos.length === 0)} className={btnPreto}>{enviando ? "Enviando..." : "Enviar"}</button>
        </div>
      </form>
    </div>
  );
}
